import { useEffect, useState } from 'react'
import { api } from '../../lib/apiClient'
import { useAsync } from '../../lib/useAsync'
import type { Criterion } from '../../types/api'

export default function CriteriaManager() {
  const c = useAsync(() => api.getCriteria())
  const [rows, setRows] = useState<Criterion[]>([]); const [msg, setMsg] = useState('')
  useEffect(() => { if (c.data) setRows(c.data) }, [c.data])
  if (c.loading) return <p>Memuat…</p>
  if (c.error) return <p role="alert" className="text-coral">{c.error}</p>
  const upd = (i: number, k: 'unit' | 'conversionVersion', v: string) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  const save = async () => { try { await api.saveCriteria(rows); setMsg('Tersimpan.') } catch (e) { setMsg(e instanceof Error ? e.message : 'Gagal menyimpan.') } }
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Kriteria keputusan</h1>
      <p className="max-w-3xl text-mist/70">Enam kriteria penilaian laptop. Cost berarti makin kecil makin baik (harga), benefit berarti makin besar makin baik. Jumlah dan atribut tidak bisa diubah di sini; itu perlu revisi model yang disetujui tim.</p>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Kode · nama</th><th>Atribut</th><th>Satuan</th><th>Versi konversi</th></tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={r.code}><td>{r.code} · {r.name}</td><td>{r.attribute === 'cost' ? 'Cost' : 'Benefit'}</td>
            <td><input id={`unit-${r.code}`} name={`unit-${r.code}`} aria-label={`Satuan ${r.code}`} className="border rounded px-2 py-1 w-28 text-right" value={r.unit} onChange={(e) => upd(i, 'unit', e.target.value)} /></td>
            <td><input id={`conv-${r.code}`} name={`conv-${r.code}`} aria-label={`Versi konversi ${r.code}`} className="border rounded px-2 py-1 w-24 text-right" value={r.conversionVersion} onChange={(e) => upd(i, 'conversionVersion', e.target.value)} /></td></tr>))}</tbody>
      </table></div>
      <div className="flex items-center gap-4"><button className="neu neu-amber" onClick={save}>Simpan versi</button><span role="status" className="text-sm">{msg}</span></div>
    </div>
  )
}
