import { api } from '../../lib/apiClient'
import { useAsync } from '../../lib/useAsync'
export default function DashboardCards() {
  const s = useAsync(() => api.getSummary())
  if (s.loading) return <p>Memuat ringkasan…</p>
  if (s.error || !s.data) return <p role="alert" className="text-coral">{s.error}</p>
  const cards = [['Laptop aktif', s.data.activeLaptops, 'Target peluncuran: minimal 20'], ['Profil valid', s.data.validProfiles, s.data.validProfiles === null ? 'Belum tersedia dari API' : 'CR ≤ 0,10']] as const
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {cards.map(([t, n, note]) => (
        <article key={t} className="glass p-6" style={{ boxShadow: '8px 8px 18px rgba(0,0,0,.3), -4px -4px 12px rgba(255,255,255,.05)' }}>
          <h2 className="text-mist/80">{t}</h2><p className="text-5xl font-display font-bold text-amber mt-1">{n ?? '—'}</p><p className="text-sm text-mist/60 mt-1">{note}</p>
        </article>))}
    </div>
  )
}
