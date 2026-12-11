import { Link } from 'react-router-dom'
import type { Laptop, Snapshot } from '../../types/api'
import { CODES, CRITERIA_META, cell, laptopName, specSummary } from '../../lib/formatters'

export default function CalculationDetail({ snap, laptop, laptopId }: { snap: Snapshot; laptop?: Laptop; laptopId: string }) {
  const item = snap.items.find((i) => String(i.laptopId) === laptopId)
  if (!item)
    return (<section className="glass p-7 text-center"><h1 className="text-2xl font-bold">Laptop ini tidak ada di hasil tersebut</h1>
      <Link to={`/hasil/${snap.id}`} className="neu inline-block mt-4">Kembali ke peringkat</Link></section>)
  return (
    <div className="space-y-6">
      <section className="glass p-5 sm:p-7">
        <h1 className="text-3xl font-bold">{laptop ? laptopName(laptop) : item.model ?? laptopId}</h1>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="pill">Peringkat {item.rank}</span><span className="pill">Skor {item.scoreDisplay}</span>
          <span className="pill">Profil: {snap.profileName} v{snap.profileVersion}</span><span className="pill">Konversi {snap.conversionVersion}</span>
        </div>
        {laptop && <p className="mt-3 text-mist/80">{specSummary(laptop)} · <Link className="underline" to={`/laptop/${laptop.id}`}>Lihat spesifikasi lengkap</Link></p>}
        <ul className="mt-3 text-sm text-mist/70">
          {(item.sources ?? laptop?.sources ?? []).map((s, k) => <li key={k}>Sumber {s.kind}: {s.url} · diambil {s.collectedAt}</li>)}
        </ul>
      </section>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Kriteria</th><th>Tipe</th><th>Nilai asli</th><th>Normalisasi</th><th>Bobot AHP</th><th>Kontribusi</th></tr></thead>
        <tbody>
          {CODES.map((c) => (
            <tr key={c}><td>{c} {CRITERIA_META[c].name}</td><td>{CRITERIA_META[c].attr === 'cost' ? 'Cost' : 'Benefit'}</td>
              <td>{cell(c, item.rawValues[c])}</td><td>{item.normalizedValues[c].toFixed(6)}</td>
              <td>{snap.weights[c].toFixed(6)}</td><td>{item.contributions[c].toFixed(6)}</td></tr>))}
          <tr className="top"><td colSpan={5}>Skor akhir (jumlah kontribusi)</td><td>{item.scoreDisplay}</td></tr>
        </tbody>
      </table></div>
      <Link to={`/hasil/${snap.id}`} className="neu inline-block">Kembali ke peringkat</Link>
    </div>
  )
}
