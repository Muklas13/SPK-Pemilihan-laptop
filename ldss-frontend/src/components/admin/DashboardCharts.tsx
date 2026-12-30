import type { Laptop } from '../../types/api'

export const isFixture = (l: Laptop) => /^fix/i.test(l.sku) // data uji jurnal, bukan data operasional
const PAL = ['#67e8f9', '#a78bfa', '#f472b6', '#60a5fa', '#34d399', '#fb923c']

function Donut({ aktif, nonaktif }: { aktif: number; nonaktif: number }) {
  const total = aktif + nonaktif, r = 60, c = 2 * Math.PI * r
  const arc = total ? (c * aktif) / total : 0
  return (
    <div className="flex items-center gap-6 flex-wrap">
      <svg width="170" height="170" viewBox="0 0 170 170" role="img" aria-label={`${aktif} laptop aktif dan ${nonaktif} nonaktif dari ${total}`}>
        <circle cx="85" cy="85" r={r} fill="none" stroke="#3a4580" strokeWidth="24" />
        <circle cx="85" cy="85" r={r} fill="none" stroke="#67e8f9" strokeWidth="24" strokeDasharray={`${arc} ${c - arc}`} transform="rotate(-90 85 85)" />
        <text x="85" y="84" textAnchor="middle" fontSize="30" fontWeight="700" fill="#e8ecff">{total}</text>
        <text x="85" y="106" textAnchor="middle" fontSize="12" fill="#aab4e0">laptop</text>
      </svg>
      <ul className="space-y-2 text-sm">
        <li className="flex items-center gap-2"><span className="w-3 h-3 rounded-full" style={{ background: '#67e8f9' }} />Aktif <strong className="ml-1">{aktif}</strong></li>
        <li className="flex items-center gap-2"><span className="w-3 h-3 rounded-full" style={{ background: '#3a4580' }} />Nonaktif <strong className="ml-1">{nonaktif}</strong></li>
      </ul>
    </div>
  )
}

function BrandBars({ laptops }: { laptops: Laptop[] }) {
  const m = new Map<string, number>()
  laptops.forEach((l) => m.set(l.brand, (m.get(l.brand) ?? 0) + 1))
  const rows = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
  const max = Math.max(1, ...rows.map((r) => r[1]))
  if (!rows.length) return <p className="text-sm text-mist/70">Belum ada data.</p>
  return (
    <ul className="space-y-3">
      {rows.map(([brand, n], i) => (
        <li key={brand} className="grid grid-cols-[6rem_1fr_2rem] items-center gap-3 text-sm">
          <span className="truncate">{brand}</span>
          <span className="h-4 rounded-full bg-white/10 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${(n / max) * 100}%`, background: PAL[i % PAL.length] }} /></span>
          <strong className="text-right">{n}</strong>
        </li>))}
    </ul>
  )
}

const BUCKETS: [string, number, number][] = [['< 8 jt', 0, 8e6], ['8–10 jt', 8e6, 10e6], ['10–12 jt', 10e6, 12e6], ['12–15 jt', 12e6, 15e6], ['> 15 jt', 15e6, Infinity]]
function PriceBars({ laptops }: { laptops: Laptop[] }) {
  const counts = BUCKETS.map(([, lo, hi]) => laptops.filter((l) => l.values.C1 >= lo && l.values.C1 < hi).length)
  const max = Math.max(1, ...counts)
  return (
    <div className="flex items-end gap-3 h-44" role="img" aria-label={`Sebaran harga: ${BUCKETS.map((b, i) => `${b[0]} ${counts[i]} laptop`).join(', ')}`}>
      {BUCKETS.map(([label], i) => (
        <div key={label} className="flex-1 flex flex-col items-center justify-end h-full">
          <strong className="text-sm mb-1">{counts[i]}</strong>
          <span className="w-full rounded-t-lg" style={{ height: `${(counts[i] / max) * 100 * 0.72}%`, minHeight: counts[i] ? 6 : 2, background: counts[i] ? PAL[(i + 1) % PAL.length] : '#3a4580' }} />
          <span className="mt-2 text-xs text-mist/75 whitespace-nowrap">{label}</span>
        </div>))}
    </div>
  )
}

function TargetBar({ real, totalActive, fixture }: { real: number; totalActive: number; fixture: number }) {
  const pct = totalActive > 0 ? Math.round((real / totalActive) * 100) : 0
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm"><span>Proporsi data non-fixture aktif</span><strong>{real} dari {totalActive} ({pct}%)</strong></div>
      <div className="mt-2 h-5 rounded-full bg-white/10 overflow-hidden" role="progressbar" aria-valuenow={real} aria-valuemin={0} aria-valuemax={Math.max(1, totalActive)} aria-label={`Proporsi data non-fixture aktif ${real} dari ${totalActive}`}>
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: 'linear-gradient(90deg,#67e8f9,#a78bfa)' }} />
      </div>
      <p className="mt-3 text-sm text-mist/75">
        {fixture > 0 ? `${fixture} laptop aktif masih data fixture (SKU berawalan "FIX"). Nonaktifkan sebelum peluncuran supaya skalanya tidak tercampur dengan data asli.` : 'Seluruh laptop aktif pada sumber data saat ini merupakan data non-fixture.'}
      </p>
    </div>
  )
}

export default function DashboardCharts({ laptops }: { laptops: Laptop[] }) {
  const active = laptops.filter((l) => l.active)
  const fixture = active.filter(isFixture).length
  const Box = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section className="glass p-6"><h2 className="text-lg font-bold mb-4">{title}</h2>{children}</section>)
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Box title="Status laptop"><Donut aktif={active.length} nonaktif={laptops.length - active.length} /></Box>
      <Box title="Kemajuan data operasional"><TargetBar real={active.length - fixture} totalActive={active.length} fixture={fixture} /></Box>
      <Box title="Laptop aktif per merek"><BrandBars laptops={active} /></Box>
      <Box title="Sebaran harga laptop aktif"><PriceBars laptops={active} /></Box>
    </div>
  )
}
