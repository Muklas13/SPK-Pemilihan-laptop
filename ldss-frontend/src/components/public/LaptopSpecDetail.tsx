import { Link } from 'react-router-dom'
import type { Laptop } from '../../types/api'
import { CODES, CRITERIA_META, SOURCE_LABEL, cell, laptopName } from '../../lib/formatters'

export default function LaptopSpecDetail({ laptop }: { laptop?: Laptop }) {
  if (!laptop)
    return (<section className="glass p-7 text-center"><h1 className="text-2xl font-bold">Laptop tidak ditemukan</h1>
      <p className="mt-2 text-mist/80">Laptop ini mungkin sudah dinonaktifkan.</p>
      <Link to="/katalog" className="neu neu-amber inline-block mt-5">Kembali ke katalog</Link></section>)
  const extra: Record<string, string> = { C3: laptop.cpuModel, C4: laptop.storageType, C5: laptop.gpuModel }
  return (
    <div className="space-y-6">
      <section className="glass p-5 sm:p-7">
        <h1 className="text-3xl font-bold">{laptopName(laptop)}</h1>
        <div className="mt-3 flex flex-wrap gap-2"><span className="pill">SKU {laptop.sku}</span><span className="pill">{laptop.availability}</span></div>
      </section>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Kriteria</th><th>Nilai</th><th>Keterangan</th></tr></thead>
        <tbody>{CODES.map((c) => (
          <tr key={c}><td>{c} {CRITERIA_META[c].name}</td><td>{cell(c, laptop.values[c])} {c === 'C1' ? '' : CRITERIA_META[c].unit}</td><td>{extra[c] && extra[c] !== '-' ? extra[c] : '—'}</td></tr>))}</tbody>
      </table></div>
      <section className="glass p-5 sm:p-7">
        <h2 className="text-xl font-bold">Sumber data</h2>
        {laptop.sources.length === 0 ? <p className="mt-2 text-mist/70">Belum ada sumber tercatat.</p> : (
          <ul className="mt-3 space-y-2 text-sm">{laptop.sources.map((s, k) => (
            <li key={k}><span className="pill mr-2">{SOURCE_LABEL[s.kind]}</span>
              {s.url.startsWith('http') ? <a className="underline break-all" href={s.url} target="_blank" rel="noreferrer noopener">{s.url}</a> : s.url}
              <span className="text-mist/60"> · diambil {s.collectedAt}</span></li>))}</ul>)}
      </section>
      <div className="flex gap-3"><Link to="/katalog" className="neu inline-block">Kembali ke katalog</Link><Link to="/#form-rekomendasi" className="neu neu-amber inline-block">Mulai rekomendasi</Link></div>
    </div>
  )
}
