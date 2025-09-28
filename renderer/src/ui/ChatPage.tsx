import React, { useEffect, useState } from 'react'

type Message = { role: 'system'|'user'|'assistant', content: string }

type Props = { settings: any }

export const ChatPage: React.FC<Props> = ({ settings }) => {
  const [chatId] = useState(() => Date.now().toString(36))
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [provider, setProvider] = useState('openai')
  const [model, setModel] = useState('gpt-4o-mini')

  useEffect(() => {
    // init chat i lagring
    window.api.chats.save({ id: chatId, messages })
  }, [])

  const send = async () => {
    if (!input.trim()) return
    const newMsgs: Message[] = [...messages, { role: 'user' as const, content: input }]
    setMessages(newMsgs)
    setInput('')
    await window.api.chats.save({ id: chatId, messages: newMsgs })

    const prov = settings.providers?.[provider] || {}
    const res = await window.api.provider.call(provider, {
      apiKey: prov.apiKey,
      baseUrl: prov.baseUrl,
      model,
      messages: newMsgs
    })
    const content = extractText(provider, res)
    const final: Message[] = [...newMsgs, { role: 'assistant', content } as Message]
    setMessages(final)
    await window.api.chats.save({ id: chatId, messages: final })
  }

  return (
    <div>
      <h3>Ny chat</h3>
      <div style={{ display: 'flex', gap: 8 }}>
        <select value={provider} onChange={e=>setProvider(e.target.value)}>
          <option value="openai">OpenAI</option>
          <option value="anthropic">Anthropic</option>
          <option value="gemini">Google Gemini</option>
          <option value="mistral">Mistral</option>
          <option value="openrouter">OpenRouter</option>
          <option value="openai-compatible">OpenAI-kompatibel (LM Studio/Ollama)</option>
        </select>
        <input value={model} onChange={e=>setModel(e.target.value)} placeholder="modellnavn" />
      </div>

      <div style={{ border: '1px solid #ddd', padding: 8, marginTop: 12, height: 400, overflow: 'auto' }}>
        {messages.map((m, i) => (
          <div key={i} style={{ whiteSpace: 'pre-wrap', margin: '8px 0' }}>
            <strong>{m.role}:</strong> {m.content}
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <textarea value={input} onChange={e=>setInput(e.target.value)} rows={3} style={{ flex: 1 }} placeholder="Skriv meldingen her..." />
        <button onClick={send}>Send</button>
      </div>
    </div>
  )
}

function extractText(provider: string, res: any) {
  try {
    if (provider === 'openai' || provider === 'mistral' || provider === 'openrouter' || provider === 'openai-compatible') {
      return res?.choices?.[0]?.message?.content || JSON.stringify(res).slice(0, 2000)
    }
    if (provider === 'anthropic') {
      return res?.content?.[0]?.text || JSON.stringify(res).slice(0, 2000)
    }
    if (provider === 'gemini') {
      return res?.candidates?.[0]?.content?.parts?.[0]?.text || JSON.stringify(res).slice(0, 2000)
    }
  } catch (e) {}
  return typeof res === 'string' ? res : JSON.stringify(res)
}
