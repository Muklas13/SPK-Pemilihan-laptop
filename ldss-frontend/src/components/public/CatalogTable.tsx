import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Laptop } from '../../types/api'
import { cell, laptopName, tanggalPendek } from '../../lib/formatters'

const PAGE = 10

// UI-01 (Katalog): tabel ringkas, 10 baris per halaman. Rincian lengkap ada di halaman Detail.
export default function CatalogTable({ laptops, picked, toggle, isFull }:
  { laptops: Laptop[]; picked: string[]; toggle: (id: string) => void; isFull: boolean }) {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const list = useMemo(() => {
    const k = q.trim().toLowerCase()
    return k ? laptops.filter((l) => `${laptopName(l)} ${l.cpuModel} ${l.gpuModel}`.toLowerCase().includes(k)) : laptops
  }, [laptops, q])
  const total = Math.max(1, Math.ceil(list.length / PAGE))
  const cur = Math.min(page, total)
  const rows = list.slice((cur - 1) * PAGE, cur * PAGE)
  const real = (s: string) => !!s && s !== '-'
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="cari" className="sr-only">Cari laptop</label>
        <input id="cari" className="field max-w-sm" placeholder="Cari merek, model, CPU, atau GPU" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} />
        <span className="pill">{list.length} laptop aktif</span>
      </div>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>Laptop</th><th>Harga</th><th>RAM</th><th>CPU</th><th>SSD</th><th>GPU</th><th>Baterai</th><th>Diperbarui</th><th style={{ textAlign: 'center' }}>Aksi</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={9} style={{ textAlign: 'center', padding: '1.5rem' }}>Tidak ada laptop yang cocok dengan pencarianmu.</td></tr>}
            {rows.map((l) => {
              const on = picked.includes(String(l.id))
              return (
                <tr key={l.id}>
                  <td>{laptopName(l)}{real(l.cpuModel) && <span className="sub">{l.cpuModel} · {l.gpuModel}</span>}</td>
                  <td>{cell('C1', l.values.C1)}</td>
                  <td>{l.values.C2} GB</td><td>{l.values.C3}</td><td>{l.values.C4}</td><td>{l.values.C5}</td><td>{l.values.C6} Wh</td>
                  <td>{tanggalPendek(l.sources[0]?.collectedAt)}</td>
                  <td style={{ textAlign: 'center' }}>
                    <span className="inline-flex gap-2 items-center">
                      <Link className="underline" to={`/laptop/${l.id}`}>Detail</Link>
                      <button className="chip-btn" aria-pressed={on} aria-label={`Bandingkan ${laptopName(l)}`} disabled={!on && isFull} onClick={() => toggle(String(l.id))}>
                        {on ? '✓ Dipilih' : '+ Bandingkan'}
                      </button>
                    </span>
                  </td>
                </tr>)
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <span className="text-mist/70">Halaman {cur} dari {total}</span>
        <span className="flex gap-2">
          <button className="neu" disabled={cur <= 1} onClick={() => setPage(cur - 1)}>Sebelumnya</button>
          <button className="neu" disabled={cur >= total} onClick={() => setPage(cur + 1)}>Berikutnya</button>
        </span>
      </div>
    </div>
  )
}
