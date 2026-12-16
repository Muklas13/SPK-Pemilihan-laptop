import { Link } from 'react-router-dom'
import type { Laptop } from '../../types/api'
import { CODES, CRITERIA_META, cell, laptopName } from '../../lib/formatters'

export default function LaptopComparison({ laptops, picked }: { laptops: Laptop[]; picked: string[] }) {
  const list = laptops.filter((l) => picked.includes(String(l.id)))
  if (list.length < 2)
    return (<section className="glass p-7 text-center"><h1 className="text-2xl font-bold">Pilih minimal 2 laptop</h1>
      <p className="mt-2 text-mist/80">Centang dua laptop atau lebih di katalog.</p>
      <Link to="/katalog" className="neu neu-amber inline-block mt-5">Ke katalog</Link></section>)
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Perbandingan laptop</h1>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Kriteria</th>{list.map((l) => <th key={String(l.id)}>{laptopName(l)}</th>)}</tr></thead>
        <tbody>{CODES.map((c) => (
          <tr key={c}><td>{c} {CRITERIA_META[c].name} ({CRITERIA_META[c].unit})</td>{list.map((l) => <td key={String(l.id)}>{cell(c, l.values[c])}</td>)}</tr>))}</tbody>
      </table></div>
      <p className="text-sm text-mist/70">Perbandingan tidak mengubah peringkat rekomendasi.</p>
    </div>
  )
}
