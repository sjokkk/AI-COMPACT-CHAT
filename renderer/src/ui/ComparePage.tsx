import React, { useState } from 'react'

type Props = { settings: any }

type Message = { role: 'system'|'user'|'assistant', content: string }

export const ComparePage: React.FC<Props> = ({ settings }) => {
  const [prompt, setPrompt] = useState('')
  const [results, setResults] = useState<Record<string,string>>({})
  const [models, setModels] = useState([
    { provider: 'openai', model: 'gpt-4o-mini' },
    { provider: 'anthropic', model: 'claude-3-5-sonnet-latest' },
    { provider: 'openai-compatible', model: 'gpt-3.5-turbo' }
  ])

  const run = async () => {
    const messages: Message[] = [{ role: 'user', content: prompt }]
    const calls = models.map(async (m) => {
      const prov = settings.providers?.[m.provider] || {}
      try {
        const res = await window.api.provider.call(m.provider, {
          apiKey: prov.apiKey,
          baseUrl: prov.baseUrl,
          model: m.model,
          messages
        })
        const text = extractText(m.provider, res)
        setResults(r => ({ ...r, [`${m.provider}:${m.model}`]: text }))
      } catch (e:any) {
        setResults(r => ({ ...r, [`${m.provider}:${m.model}`]: 'Feil: ' + (e?.message||String(e)) }))
      }
    })
    await Promise.allSettled(calls)
  }

  const cols = Math.min(Math.max(settings.comparePanels||3, 2), 3)

  return (
    <div>
      <h3>Sammenlign modeller</h3>
      <div style={{ display: 'flex', gap: 8 }}>
        <textarea value={prompt} onChange={e=>setPrompt(e.target.value)} rows={3} style={{ flex: 1 }} placeholder="Skriv prompten her..." />
        <button onClick={run}>Kjør</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 12, marginTop: 12 }}>
        {models.slice(0, cols).map((m, i) => (
          <div key={i} style={{ border: '1px solid #ddd', padding: 8 }}>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <select value={m.provider} onChange={e=>{
                const v = e.target.value
                setModels(arr=>arr.map((x,idx)=> idx===i?{...x, provider: v}:x))
              }}>
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic</option>
                <option value="gemini">Google Gemini</option>
                <option value="mistral">Mistral</option>
                <option value="openrouter">OpenRouter</option>
                <option value="openai-compatible">OpenAI-kompatibel</option>
              </select>
              <input value={m.model} onChange={e=>{
                const v = e.target.value
                setModels(arr=>arr.map((x,idx)=> idx===i?{...x, model: v}:x))
              }} placeholder="modellnavn" />
            </div>
            <div style={{ whiteSpace: 'pre-wrap', marginTop: 8 }}>
              {results[`${m.provider}:${m.model}`] || '—'}
            </div>
          </div>
        ))}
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
