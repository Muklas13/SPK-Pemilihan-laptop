import { useState } from 'react'
import { api } from '../../lib/apiClient'
import { useAsync } from '../../lib/useAsync'
import type { Laptop, LaptopInput, Values } from '../../types/api'
import { CODES, CRITERIA_META, cell } from '../../lib/formatters'

const blank = (): Record<string, string> => ({ brand: '', model: '', sku: '', url: '', date: '', C1: '', C2: '', C3: '', C4: '', C5: '', C6: '' })

export default function LaptopManager() {
  const list = useAsync(() => api.getAllLaptops())
  const [form, setForm] = useState(blank()); const [editId, setEditId] = useState<string | number | null>(null)
  const [err, setErr] = useState(''); const [confirmId, setConfirmId] = useState<string | number | null>(null)
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const startEdit = (l: Laptop) => {
    setEditId(l.id); setErr('')
    setForm({ brand: l.brand, model: l.model.replace(l.brand + ' ', ''), sku: l.sku, url: l.sources[0]?.url ?? '', date: l.sources[0]?.collectedAt ?? '',
      ...Object.fromEntries(CODES.map((c) => [c, String(l.values[c])])) })
  }
  const save = async () => {
    const values = {} as Values
    for (const c of CODES) { const n = Number(form[c]); if (!(n > 0)) return setErr(`${c} ${CRITERIA_META[c].name} harus angka lebih dari 0. Jangan isi 0 untuk data yang belum ada.`); values[c] = n }
    if (!form.brand || !form.model || !form.sku) return setErr('Merek, model, dan SKU wajib diisi.')
    if (!form.url || !form.date) return setErr('Sumber (URL) dan tanggal pengambilan wajib diisi.')
    const input: LaptopInput = { brand: form.brand, model: `${form.brand} ${form.model}`, sku: form.sku, availability: 'Tersedia', active: true, values,
      sources: [{ kind: 'spec', url: form.url, collectedAt: form.date }] }
    try { await api.saveLaptop(input, editId ?? undefined); setForm(blank()); setEditId(null); setErr(''); list.reload() }
    catch (e) { setErr(e instanceof Error ? e.message : 'Gagal menyimpan. Data lama tidak berubah.') }
  }
  const toggle = async (l: Laptop) => { await api.setLaptopActive(l.id, !l.active); setConfirmId(null); list.reload() }

  return (
    <div className="space-y-6">
      <section className="glass p-5 sm:p-7">
        <h1 className="text-2xl font-bold">{editId ? 'Ubah laptop' : 'Tambah laptop'}</h1>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {([['brand', 'Merek'], ['model', 'Model'], ['sku', 'SKU (unik)']] as const).map(([k, t]) => (
            <div key={k}><label htmlFor={k} className="block text-sm mb-1">{t}</label><input id={k} className="field" value={form[k]} onChange={(e) => set(k, e.target.value)} /></div>))}
          {CODES.map((c) => (
            <div key={c}><label htmlFor={c} className="block text-sm mb-1">{c} {CRITERIA_META[c].name} ({CRITERIA_META[c].unit})</label>
              <input id={c} inputMode="decimal" className="field" value={form[c]} onChange={(e) => set(c, e.target.value)} /></div>))}
          <div className="sm:col-span-2"><label htmlFor="url" className="block text-sm mb-1">URL sumber</label><input id="url" className="field" value={form.url} onChange={(e) => set('url', e.target.value)} /></div>
          <div><label htmlFor="date" className="block text-sm mb-1">Tanggal diambil</label><input id="date" type="date" className="field" value={form.date} onChange={(e) => set('date', e.target.value)} /></div>
        </div>
        <p role="alert" className="text-coral text-sm mt-3 min-h-5">{err}</p>
        <div className="mt-2 flex gap-3">
          <button className="neu neu-amber" onClick={save}>{editId ? 'Simpan perubahan' : 'Tambah laptop'}</button>
          {editId && <button className="neu" onClick={() => { setEditId(null); setForm(blank()); setErr('') }}>Batal</button>}
        </div>
      </section>
      {list.loading ? <p>Memuat…</p> : list.error ? <p role="alert" className="text-coral">{list.error}</p> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>SKU</th><th>Model</th><th>Harga</th><th>Kelengkapan</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>{(list.data ?? []).map((l) => {
            const complete = CODES.every((c) => l.values[c] > 0)
            return (<tr key={l.id}><td>{l.sku}</td><td>{l.model}</td><td>{cell('C1', l.values.C1)}</td><td>{complete ? 'Lengkap' : 'Belum lengkap'}</td>
              <td>{l.active ? 'Aktif' : 'Nonaktif'}</td>
              <td className="whitespace-nowrap">
                <button className="underline mr-3" onClick={() => startEdit(l)}>Ubah</button>
                {confirmId === l.id
                  ? <><span className="mr-2">{l.active ? 'Nonaktifkan?' : 'Aktifkan?'}</span><button className="underline mr-2" onClick={() => toggle(l)}>Ya</button><button className="underline" onClick={() => setConfirmId(null)}>Tidak</button></>
                  : <button className="underline" onClick={() => setConfirmId(l.id)}>{l.active ? 'Nonaktifkan' : 'Aktifkan'}</button>}
              </td></tr>)})}</tbody>
        </table></div>)}
    </div>
  )
}
