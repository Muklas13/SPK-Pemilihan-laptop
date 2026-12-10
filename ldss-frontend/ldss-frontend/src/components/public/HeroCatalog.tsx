import type { Laptop } from '../../types/api'
import { CODES, CRITERIA_META, cell, laptopName } from '../../lib/formatters'
import { Link } from 'react-router-dom'

export default function HeroCatalog({ laptops, picked, toggle }: { laptops: Laptop[]; picked: string[]; toggle: (id: string) => void }) {
  return (
    <div className="space-y-6">
      <section className="glass p-6 sm:p-10">
        <h1 className="text-4xl sm:text-5xl font-bold max-w-2xl leading-tight">Laptop terbaik untuk anggaranmu, dihitung terbuka.</h1>
        <p className="mt-4 max-w-xl text-mist/80">Masukkan anggaran dan pilih profil kebutuhan. LDSS memberi peringkat dengan AHP–SAW, dan kamu bisa memeriksa setiap angkanya.</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <a href="#form-rekomendasi" className="neu neu-amber inline-block">Mulai rekomendasi</a>
          {picked.length >= 2
            ? <Link to="/bandingkan" className="neu inline-block">Bandingkan {picked.length} laptop</Link>
            : <span className="text-sm text-mist/60">Centang minimal 2 laptop di katalog untuk membandingkan.</span>}
        </div>
      </section>
      <section className="glass p-5 sm:p-7">
        <h2 className="text-2xl font-bold">Katalog laptop aktif</h2>
        <p className="text-sm text-mist/70 mt-1 mb-4">Prosesor dan GPU memakai CPU Mark dan G3D Mark, Storage dalam GB SSD.{import.meta.env.VITE_USE_MOCK !== 'false' && ' Mode mock: ketiganya masih memakai skor konversi jurnal (1–5).'}</p>
        {laptops.length === 0 ? <p>Belum ada laptop aktif di katalog.</p> : (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Laptop</th>{CODES.map((c) => <th key={c}>{CRITERIA_META[c].name}</th>)}<th>Sumber · tanggal</th><th>Detail</th><th>Bandingkan</th></tr></thead>
            <tbody>{laptops.map((l) => (
              <tr key={l.id}>
                <td>{laptopName(l)}{l.cpuModel && l.cpuModel !== '-' && <span className="block text-xs opacity-60">{l.cpuModel} · {l.gpuModel}</span>}</td>
                {CODES.map((c) => <td key={c}>{cell(c, l.values[c])}</td>)}
                <td>{l.sources[0] ? `${l.sources[0].url} · ${l.sources[0].collectedAt}` : '—'}</td>
                <td><Link className="underline" to={`/laptop/${l.id}`}>Detail</Link></td>
                <td><input type="checkbox" aria-label={`Bandingkan ${l.model}`} checked={picked.includes(String(l.id))} onChange={() => toggle(String(l.id))} /></td>
              </tr>))}</tbody>
          </table></div>)}
      </section>
    </div>
  )
}
