import { contextBridge, ipcRenderer } from 'electron'

type ChatMessage = { role: 'system'|'user'|'assistant', content: string }

contextBridge.exposeInMainWorld('api', {
  vault: {
    path: () => ipcRenderer.invoke('vault:path'),
    listFiles: () => ipcRenderer.invoke('vault:listFiles'),
    importFiles: (paths: string[]) => ipcRenderer.invoke('vault:importFiles', paths),
    exportZip: () => ipcRenderer.invoke('vault:exportZip'),
    deleteAll: () => ipcRenderer.invoke('vault:deleteAll')
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    set: (data: any) => ipcRenderer.invoke('settings:set', data)
  },
  chats: {
    list: () => ipcRenderer.invoke('chats:list'),
    load: (id: string) => ipcRenderer.invoke('chats:load', id),
    save: (chat: any) => ipcRenderer.invoke('chats:save', chat)
  },
  provider: {
    call: (provider: string, payload: any) => ipcRenderer.invoke('provider:call', { provider, payload })
  }
})

export {}
