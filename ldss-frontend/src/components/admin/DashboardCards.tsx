import { api } from '../../lib/apiClient'
import { useAsync } from '../../lib/useAsync'
import DashboardCharts, { isFixture } from './DashboardCharts'

export default function DashboardCards() {
  const s = useAsync(() => api.getSummary())
  const l = useAsync(() => api.getAllLaptops())
  if (s.loading || l.loading) return <p>Memuat ringkasan…</p>
  if (l.error || !l.data) return <p role="alert" className="text-coral">{l.error || 'Data tidak tersedia.'}</p>
  const all = l.data, active = all.filter((x) => x.active), real = active.filter((x) => !isFixture(x)).length
  const cards: [string, string | number, string][] = [
    ['Laptop aktif', active.length, `dari ${all.length} laptop terdaftar`],
    ['Laptop nonaktif', all.length - active.length, 'tidak ikut dinilai'],
    ['Data asli aktif', `${real}/20`, 'target peluncuran'],
    ['Profil valid', s.data?.validProfiles ?? '—', s.data?.validProfiles == null ? 'belum tersedia dari API' : 'CR ≤ 0,10'],
  ]
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="mt-1 text-mist/70">Ringkasan data yang dipakai sistem untuk menghitung rekomendasi.</p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([t, n, note]) => (
          <article key={t} className="glass p-5">
            <h2 className="text-sm text-mist/75">{t}</h2>
            <p className="text-4xl font-display font-bold mt-1">{n}</p>
            <p className="text-xs text-mist/60 mt-1">{note}</p>
          </article>))}
      </div>
      <DashboardCharts laptops={all} />
    </div>
  )
}
