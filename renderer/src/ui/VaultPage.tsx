import React, { useEffect, useState } from 'react'

type VaultItem = { name: string, path: string }

export const VaultPage: React.FC = () => {
  const [items, setItems] = useState<VaultItem[]>([])

  const refresh = async () => {
    const list = await window.api.vault.listFiles()
    setItems(list)
  }

  useEffect(() => {
    refresh()
  }, [])

  const importFiles = async () => {
    // Bruker drar og slipper ikke i MVP; vi spør etter paths via prompt
    const raw = prompt('Lim inn filstier separert med ny linje (fullstendige stier):')
    if (!raw) return
    const paths = raw.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
    if (!paths.length) return
    await window.api.vault.importFiles(paths)
    await refresh()
  }

  const exportZip = async () => {
    const ok = await window.api.vault.exportZip()
    if (!ok) alert('Eksport avbrutt eller feilet.')
  }

  return (
    <div>
      <h3>Vault</h3>
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={importFiles}>Importer filer</button>
        <button onClick={exportZip}>Eksporter som ZIP</button>
      </div>
      <ul>
        {items.map(it => (
          <li key={it.path}>{it.name}</li>
        ))}
      </ul>
      <div style={{ fontSize: 12, color: '#666' }}>
        Filer her er kopier lagret lokalt i appens Vault. Ingenting skannes automatisk fra PC-en din.
      </div>
    </div>
  )
}
