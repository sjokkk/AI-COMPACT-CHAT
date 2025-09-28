import React, { useEffect, useState } from 'react'
import { ChatPage } from './ChatPage'
import { ComparePage } from './ComparePage'
import { SettingsPage } from './SettingsPage'
import { VaultPage } from './VaultPage'

type Settings = {
  language: string
  comparePanels: number
  providers: any
  offlineMode: boolean
}

type Page = 'chat' | 'compare' | 'vault' | 'settings'

export const App: React.FC = () => {
  const [page, setPage] = useState<Page>('chat')
  const [settings, setSettings] = useState<Settings | null>(null)

  useEffect(() => {
    window.api.settings.get().then(setSettings)
  }, [])

  if (!settings) return <div>Laster...</div>

  return (
    <div style={{ display: 'flex', height: '100vh', fontFamily: 'system-ui, sans-serif' }}>
      <nav style={{ width: 240, borderRight: '1px solid #ddd', padding: 12 }}>
        <h2 style={{ marginTop: 0 }}>AI Compact Chat</h2>
        <button onClick={() => setPage('chat')}>Ny chat</button>
        <button onClick={() => setPage('compare')}>Sammenlign modeller</button>
        <button onClick={() => setPage('vault')}>Vault</button>
        <button onClick={() => setPage('settings')}>Innstillinger</button>
        <div style={{ marginTop: 16, fontSize: 12, color: '#666' }}>
          Personvern: Ingen filer skannes automatisk. Importer manuelt til Vault.
        </div>
      </nav>
      <main style={{ flex: 1, padding: 12, overflow: 'auto' }}>
        {page === 'chat' && <ChatPage settings={settings} />}
        {page === 'compare' && <ComparePage settings={settings} />}
        {page === 'vault' && <VaultPage />}
        {page === 'settings' && <SettingsPage settings={settings} onSave={async (s)=>{ await window.api.settings.set(s); setSettings(s) }} />}
      </main>
    </div>
  )
}
