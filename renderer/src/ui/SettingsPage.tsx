import React, { useState } from 'react'

type Props = {
  settings: any
  onSave: (s:any)=>void
}

export const SettingsPage: React.FC<Props> = ({ settings, onSave }) => {
  const [s, setS] = useState({...settings})

  return (
    <div>
      <h3>Innstillinger</h3>

      <label>
        Antall paneler i sammenligning (2–3):
        <input type="number" min={2} max={3} value={s.comparePanels||3} onChange={e=>setS({...s, comparePanels: Number(e.target.value)})} />
      </label>

      <div style={{ marginTop: 12 }}>
        <label>
          Offline-modus: 
          <input type="checkbox" checked={!!s.offlineMode} onChange={e=>setS({...s, offlineMode: e.target.checked})} />
        </label>
        <div style={{ fontSize: 12, color: '#666' }}>Når aktivert vil eksterne modellkall blokkeres.</div>
      </div>

      <h4 style={{ marginTop: 16 }}>API-nøkler og endepunkter</h4>
      <ProviderCfg name="OpenAI" keyName="openai" s={s} setS={setS} placeholders={{ model: 'gpt-4o-mini', baseUrl: 'https://api.openai.com/v1' }} />
      <ProviderCfg name="Anthropic" keyName="anthropic" s={s} setS={setS} placeholders={{ model: 'claude-3-5-sonnet-latest', baseUrl: 'https://api.anthropic.com' }} />
      <ProviderCfg name="Google Gemini" keyName="gemini" s={s} setS={setS} placeholders={{ model: 'gemini-1.5-flash', baseUrl: 'https://generativelanguage.googleapis.com' }} />
      <ProviderCfg name="Mistral" keyName="mistral" s={s} setS={setS} placeholders={{ model: 'mistral-small-latest', baseUrl: 'https://api.mistral.ai' }} />
      <ProviderCfg name="OpenRouter" keyName="openrouter" s={s} setS={setS} placeholders={{ model: 'meta-llama/llama-3-8b-instruct', baseUrl: 'https://openrouter.ai/api' }} />
      <ProviderCfg name="OpenAI-kompatibel (LM Studio/Ollama)" keyName="openai-compatible" s={s} setS={setS} placeholders={{ model: 'gpt-3.5-turbo', baseUrl: 'http://localhost:1234/v1' }} />

      <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
        <button onClick={()=>onSave(s)}>Lagre</button>
        <button style={{ marginLeft: 'auto', color: 'white', background: '#c00' }} onClick={async()=>{
          if (confirm('Slette alt innhold i Vault og alle innstillinger? Dette kan ikke angres.')) {
            await window.api.vault.deleteAll()
            const fresh = await window.api.settings.get()
            onSave(fresh)
            alert('Alt er slettet.')
          }
        }}>Slett alt</button>
      </div>
    </div>
  )
}

function ProviderCfg({ name, keyName, s, setS, placeholders }:{name:string, keyName:string, s:any, setS:Function, placeholders:any}){
  const cfg = s.providers?.[keyName] || {}
  return (
    <div style={{ border: '1px solid #ddd', padding: 8, marginTop: 8 }}>
      <strong>{name}</strong>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
        <label>API-nøkkel
          <input type="password" value={cfg.apiKey||''} onChange={e=>setS({ ...s, providers: { ...s.providers, [keyName]: { ...cfg, apiKey: e.target.value } } })} placeholder="API key" />
        </label>
        <label>Base URL
          <input value={cfg.baseUrl||''} onChange={e=>setS({ ...s, providers: { ...s.providers, [keyName]: { ...cfg, baseUrl: e.target.value } } })} placeholder={placeholders.baseUrl} />
        </label>
        <label>Standard modell
          <input value={cfg.defaultModel||''} onChange={e=>setS({ ...s, providers: { ...s.providers, [keyName]: { ...cfg, defaultModel: e.target.value } } })} placeholder={placeholders.model} />
        </label>
      </div>
    </div>
  )
}
