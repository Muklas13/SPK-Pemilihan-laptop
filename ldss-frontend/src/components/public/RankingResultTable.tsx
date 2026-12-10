import { Link } from 'react-router-dom'
import type { Laptop, Snapshot } from '../../types/api'
import { laptopName, rupiah, score4, specSummary } from '../../lib/formatters'
import { useCompare } from '../../lib/appState'

export default function RankingResultTable({ snap, laptops }: { snap: Snapshot; laptops: Laptop[] }) {
  const { picked, toggle } = useCompare()
  const spec = (id: string | number) => { const l = laptops.find((x) => String(x.id) === String(id)); return l ? specSummary(l) : '—' }
  const name = (id: string | number) => { const l = laptops.find((x) => String(x.id) === String(id)); return l ? laptopName(l) : snap.items.find((i) => i.laptopId === id)?.model ?? String(id) }
  if (snap.status === 'NO_ALTERNATIVE')
    return (
      <section className="glass p-7 text-center">
        <h1 className="text-2xl font-bold">Tidak ada laptop dengan harga ≤ {rupiah(snap.budget)}</h1>
        <p className="mt-2 text-mist/80">Anggaranmu tidak kami ubah otomatis. Coba naikkan anggaran sendiri atau pilih profil lain.</p>
        <Link to="/#form-rekomendasi" className="neu neu-amber inline-block mt-5">Ubah anggaran</Link>
      </section>)
  const top3 = snap.items.filter((i) => i.rank <= 3).slice(0, 3)
  return (
    <div className="space-y-6">
      <section className="glass p-5 sm:p-7">
        <h1 className="text-3xl font-bold">Peringkat rekomendasi</h1>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="pill">Anggaran {rupiah(snap.budget)}</span>
          <span className="pill">Profil: {snap.profileName} v{snap.profileVersion}</span>
          <span className="pill">{snap.items.length} laptop lolos</span>
        </div>
        <p className="mt-3 text-sm text-mist/70">Skor hanya membandingkan laptop dalam daftar ini. Mengubah anggaran mengubah skor karena pembagi normalisasi dihitung ulang.</p>
      </section>
      <div className="grid gap-4 sm:grid-cols-3">
        {top3.map((i) => (
          <article key={String(i.laptopId)} className="glass p-5">
            <p className="pill">Peringkat {i.rank}</p>
            <h2 className="mt-3 text-lg font-bold">{name(i.laptopId)}</h2>
            <p className="text-3xl font-display font-bold text-amber mt-1">{i.scoreDisplay ?? score4(i.score)}</p>
            <p className="text-sm text-mist/70">{rupiah(i.rawValues.C1)}</p>
            <p className="text-xs text-mist/60 mt-2">{spec(i.laptopId)}</p>
          </article>))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {picked.length >= 2 ? <Link to="/bandingkan" className="neu inline-block">Bandingkan {picked.length} laptop</Link> : <span className="text-sm text-mist/60">Centang minimal 2 laptop di tabel untuk membandingkan.</span>}
      </div>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Peringkat</th><th>Laptop</th><th>Harga</th><th>Skor SAW</th><th style={{ textAlign: 'left' }}>Spesifikasi</th><th>Bandingkan</th><th>Detail</th></tr></thead>
        <tbody>{snap.items.map((i) => (
          <tr key={String(i.laptopId)} className={i.rank === 1 ? 'top' : ''}>
            <td>{i.rank}</td><td>{name(i.laptopId)}</td><td>{rupiah(i.rawValues.C1)}</td><td>{i.scoreDisplay ?? score4(i.score)}</td>
            <td style={{ textAlign: 'left', minWidth: 260 }}>{spec(i.laptopId)}</td>
            <td><input type="checkbox" aria-label={`Bandingkan ${name(i.laptopId)}`} checked={picked.includes(String(i.laptopId))} onChange={() => toggle(String(i.laptopId))} /></td>
            <td><Link className="underline" to={`/detail/${snap.id}/${i.laptopId}`}>Lihat</Link></td>
          </tr>))}</tbody>
      </table></div>
    </div>
  )
}
