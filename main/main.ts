import { app, BrowserWindow, ipcMain, dialog, shell, session, net } from 'electron'
import path from 'node:path'
import fs from 'node:fs'

let mainWindow: BrowserWindow | null = null

const isDev = process.env.NODE_ENV !== 'production'

function getUserDataPath() {
  return app.getPath('userData')
}

function getVaultPath() {
  const p = path.join(getUserDataPath(), 'vault')
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true })
  const files = path.join(p, 'files')
  if (!fs.existsSync(files)) fs.mkdirSync(files, { recursive: true })
  const chats = path.join(p, 'chats')
  if (!fs.existsSync(chats)) fs.mkdirSync(chats, { recursive: true })
  const settings = path.join(p, 'settings.json')
  if (!fs.existsSync(settings)) fs.writeFileSync(settings, JSON.stringify({
    language: 'nb-NO',
    comparePanels: 3,
    providers: {},
    offlineMode: false
  }, null, 2))
  return p
}

async function createWindow() {
  const preload = path.join(__dirname, '../preload/preload.js')
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload
    }
  })

  const vault = getVaultPath()

  if (isDev) {
    await mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    await mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  // Minimal sikkerhets-CSP
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https: http:; object-src 'none'; frame-ancestors 'none'"
        ]
      }
    })
  })

  // Åpne eksterne lenker i standard nettleser
  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // IPC: Vault
  ipcMain.handle('vault:path', () => getVaultPath())
  ipcMain.handle('vault:listFiles', async () => {
    const filesDir = path.join(getVaultPath(), 'files')
    const items = fs.readdirSync(filesDir).map(name => ({
      name,
      path: path.join(filesDir, name)
    }))
    return items
  })
  ipcMain.handle('vault:importFiles', async (_e, filePaths: string[]) => {
    const filesDir = path.join(getVaultPath(), 'files')
    for (const src of filePaths) {
      const base = path.basename(src)
      const dst = path.join(filesDir, base)
      fs.copyFileSync(src, dst)
    }
    return true
  })
  ipcMain.handle('vault:exportZip', async () => {
    const vault = getVaultPath()
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: 'Eksporter Vault',
      defaultPath: 'vault.zip'
    })
    if (canceled || !filePath) return false
    // enkel zip -> bruker OS zip via powershell på Windows, ellers faller tilbake
    const archiver = require('child_process')
    try {
      if (process.platform === 'win32') {
        const ps = `Compress-Archive -Path "${vault}/*" -DestinationPath "${filePath}" -Force`
        archiver.execSync(`powershell -NoProfile -Command ${ps}`)
      } else {
        archiver.execSync(`cd "${vault}" && zip -r "${filePath}" .`)
      }
      return true
    } catch (e) {
      return false
    }
  })
  ipcMain.handle('vault:deleteAll', async () => {
    const vault = getVaultPath()
    fs.rmSync(vault, { recursive: true, force: true })
    getVaultPath()
    return true
  })

  // IPC: Settings
  function settingsPath() {
    return path.join(getVaultPath(), 'settings.json')
  }
  ipcMain.handle('settings:get', async () => {
    return JSON.parse(fs.readFileSync(settingsPath(), 'utf8'))
  })
  ipcMain.handle('settings:set', async (_e, data) => {
    fs.writeFileSync(settingsPath(), JSON.stringify(data, null, 2))
    return true
  })

  // IPC: Chat lagring (enkle JSON-filer)
  ipcMain.handle('chats:list', async () => {
    const dir = path.join(getVaultPath(), 'chats')
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.json'))
    return files.map(f => ({ id: f.replace('.json',''), file: path.join(dir, f) }))
  })
  ipcMain.handle('chats:load', async (_e, id: string) => {
    const p = path.join(getVaultPath(), 'chats', id + '.json')
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf8'))
    return { id, messages: [] }
  })
  ipcMain.handle('chats:save', async (_e, chat) => {
    const p = path.join(getVaultPath(), 'chats', chat.id + '.json')
    fs.writeFileSync(p, JSON.stringify(chat, null, 2))
    return true
  })

  // IPC: Provider kall (enkelt, ikke-streaming MVP)
  type ProviderReq = {
    provider: string
    payload: any
  }

  ipcMain.handle('provider:call', async (_e, req: ProviderReq) => {
    const settings = JSON.parse(fs.readFileSync(settingsPath(), 'utf8'))
    if (settings.offlineMode) throw new Error('Offline-modus er aktivert. Deaktiver for å bruke eksterne modeller.')

    const { provider, payload } = req
    const res = await callProvider(provider, payload, settings)
    return res
  })
}

async function callProvider(provider: string, payload: any, settings: any) {
  // Enkle HTTP-kall med net.request for å unngå node-fetch i renderer
  const doJsonPost = (url: string, body: any, headers: Record<string,string>) => {
    return new Promise((resolve, reject) => {
      const request = net.request({ method: 'POST', url })
      Object.entries(headers).forEach(([k,v]) => request.setHeader(k, v))
      let data = ''
      request.on('response', (response) => {
        response.on('data', (chunk) => { data += chunk.toString('utf8') })
        response.on('end', () => {
          try { resolve(JSON.parse(data)) } catch (e) { resolve({ raw: data }) }
        })
      })
      request.on('error', reject)
      request.write(JSON.stringify(body))
      request.end()
    })
  }

  // Normaliser meldinger til OpenAI-format
  const toOpenAIMessages = (messages: any[]) => messages.map(m => ({ role: m.role, content: m.content }))

  switch (provider) {
    case 'openai': {
      const { apiKey, model, messages, baseUrl } = payload
      const url = (baseUrl || 'https://api.openai.com/v1') + '/chat/completions'
      return await doJsonPost(url, {
        model,
        messages: toOpenAIMessages(messages)
      }, {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      })
    }
    case 'anthropic': {
      const { apiKey, model, messages, baseUrl } = payload
      const url = (baseUrl || 'https://api.anthropic.com') + '/v1/messages'
      const system = payload.system || settings.system || ''
      const content = messages.filter((m:any)=>m.role!=='system')
      return await doJsonPost(url, {
        model,
        system,
        messages: content
      }, {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      })
    }
    case 'gemini': {
      const { apiKey, model, messages, baseUrl } = payload
      const urlBase = baseUrl || 'https://generativelanguage.googleapis.com'
      const url = `${urlBase}/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`
      const contents = [{
        role: 'user',
        parts: [{ text: messages.map((m:any)=>`${m.role}: ${m.content}`).join('\n') }]
      }]
      return await doJsonPost(url, { contents }, { 'Content-Type': 'application/json' })
    }
    case 'mistral': {
      const { apiKey, model, messages, baseUrl } = payload
      const url = (baseUrl || 'https://api.mistral.ai') + '/v1/chat/completions'
      return await doJsonPost(url, {
        model,
        messages: toOpenAIMessages(messages)
      }, {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      })
    }
    case 'openrouter': {
      const { apiKey, model, messages, baseUrl } = payload
      const url = (baseUrl || 'https://openrouter.ai/api') + '/v1/chat/completions'
      return await doJsonPost(url, {
        model,
        messages: toOpenAIMessages(messages)
      }, {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      })
    }
    case 'openai-compatible': {
      const { apiKey, model, messages, baseUrl } = payload
      const url = (baseUrl || 'http://localhost:1234/v1') + '/chat/completions'
      return await doJsonPost(url, {
        model,
        messages: toOpenAIMessages(messages)
      }, {
        'Content-Type': 'application/json',
        ...(apiKey ? { 'Authorization': `Bearer ${apiKey}` } : {})
      })
    }
    default:
      throw new Error('Ukjent provider: ' + provider)
  }
}

app.whenReady().then(createWindow)

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})
