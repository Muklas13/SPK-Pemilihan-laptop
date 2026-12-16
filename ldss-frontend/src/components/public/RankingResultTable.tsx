import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Laptop, Snapshot } from '../../types/api'
import { laptopName, rupiah, score4, specSummary } from '../../lib/formatters'
import { useCompare } from '../../lib/appState'

const TOP = 10

export default function RankingResultTable({ snap, laptops }: { snap: Snapshot; laptops: Laptop[] }) {
  const { picked, toggle, isFull } = useCompare()
  const [all, setAll] = useState(false)
  const find = (id: string | number) => laptops.find((x) => String(x.id) === String(id))
  const name = (id: string | number) => { const l = find(id); return l ? laptopName(l) : snap.items.find((i) => i.laptopId === id)?.model ?? String(id) }
  const spec = (id: string | number) => { const l = find(id); return l ? specSummary(l) : '—' }
  if (snap.status === 'NO_ALTERNATIVE')
    return (
      <section className="glass p-8 text-center max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold">Tidak ada laptop dengan harga ≤ {rupiah(snap.budget)}</h1>
        <p className="mt-2 text-mist/80">Anggaranmu tidak kami ubah otomatis. Coba naikkan anggaran sendiri atau pilih profil lain.</p>
        <Link to="/#form-rekomendasi" className="neu neu-amber mt-5">Ubah anggaran</Link>
      </section>)
  const top3 = snap.items.filter((i) => i.rank <= 3).slice(0, 3)
  const rows = all ? snap.items : snap.items.slice(0, TOP)
  return (
    <div className="space-y-6">
      <section className="glass p-6 sm:p-8">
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
            <h2 className="mt-3 text-lg font-bold leading-snug">{name(i.laptopId)}</h2>
            <p className="text-3xl font-display font-bold text-amber mt-1">{i.scoreDisplay ?? score4(i.score)}</p>
            <p className="text-sm text-mist/80">{rupiah(i.rawValues.C1)}</p>
            <p className="text-xs text-mist/60 mt-2">{spec(i.laptopId)}</p>
          </article>))}
      </div>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>Peringkat</th><th style={{ textAlign: 'left' }}>Laptop</th><th>Harga</th><th>Skor SAW</th><th style={{ textAlign: 'left' }}>Spesifikasi</th><th style={{ textAlign: 'center' }}>Aksi</th></tr></thead>
          <tbody>{rows.map((i) => {
            const id = String(i.laptopId); const on = picked.includes(id)
            return (
              <tr key={id} className={i.rank === 1 ? 'top' : ''}>
                <td>{i.rank}</td><td style={{ textAlign: 'left' }}>{name(i.laptopId)}</td><td>{rupiah(i.rawValues.C1)}</td><td>{i.scoreDisplay ?? score4(i.score)}</td>
                <td style={{ textAlign: 'left', fontSize: '.8rem', minWidth: 220 }}>{spec(i.laptopId)}</td>
                <td style={{ textAlign: 'center' }}>
                  <span className="inline-flex gap-2 items-center">
                    <Link className="underline" to={`/detail/${snap.id}/${i.laptopId}`}>Lihat</Link>
                    <button className="chip-btn" aria-pressed={on} aria-label={`Bandingkan ${name(i.laptopId)}`} disabled={!on && isFull} onClick={() => toggle(id)}>{on ? '✓ Dipilih' : '+ Bandingkan'}</button>
                  </span>
                </td>
              </tr>)
          })}</tbody>
        </table>
      </div>
      {snap.items.length > TOP && (
        <button className="neu" onClick={() => setAll((v) => !v)}>{all ? `Tampilkan 10 teratas` : `Tampilkan semua (${snap.items.length})`}</button>)}
    </div>
  )
}
