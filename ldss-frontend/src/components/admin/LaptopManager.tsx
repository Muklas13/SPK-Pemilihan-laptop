import { useState } from 'react'
import { api } from '../../lib/apiClient'
import { useAsync } from '../../lib/useAsync'
import type { Laptop, LaptopInput, LaptopSource, Values } from '../../types/api'
import { CODES, cell, laptopName, stripBrand } from '../../lib/formatters'

// Kolom DB: C1 price, C2 ram_gb, C3 cpu_score, C4 storage_gb, C5 gpu_score, C6 battery_wh (dipetakan lewat KODE)
const NUM: [keyof Values, string][] = [
  ['C1', 'C1 Harga (Rp)'], ['C2', 'C2 RAM (GB)'], ['C3', 'C3 CPU Mark'],
  ['C4', 'C4 Storage (GB SSD)'], ['C5', 'C5 G3D Mark (GPU)'], ['C6', 'C6 Baterai (Wh)'],
]
const TXT: [string, string][] = [['brand', 'Merek'], ['model', 'Model'], ['sku', 'SKU (unik)'], ['cpuModel', 'Model CPU'], ['storageType', 'Tipe storage (NVMe/SATA)'], ['gpuModel', 'Model GPU']]
const SRC: [LaptopSource['kind'], string][] = [['spec', 'URL spesifikasi'], ['price', 'URL harga'], ['cpu', 'URL cpubenchmark.net'], ['gpu', 'URL videocardbenchmark.net']]
const blank = (): Record<string, string> => ({ date: '', ...Object.fromEntries([...TXT.map(([k]) => [k, '']), ...NUM.map(([k]) => [k, '']), ...SRC.map(([k]) => ['u_' + k, ''])]) })

export default function LaptopManager() {
  const list = useAsync(() => api.getAllLaptops())
  const [form, setForm] = useState(blank()); const [editId, setEditId] = useState<string | number | null>(null)
  const [err, setErr] = useState(''); const [confirmId, setConfirmId] = useState<string | number | null>(null)
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const startEdit = (l: Laptop) => {
    setEditId(l.id); setErr('')
    setForm({ ...blank(), brand: l.brand, model: stripBrand(l), sku: l.sku, cpuModel: l.cpuModel, storageType: l.storageType, gpuModel: l.gpuModel,
      ...Object.fromEntries(CODES.map((c) => [c, String(l.values[c])])) })
  }
  const save = async () => {
    if (TXT.some(([k]) => !form[k].trim())) return setErr('Merek, model, SKU, model CPU, tipe storage, dan model GPU wajib diisi.')
    const values = {} as Values
    for (const [c, t] of NUM) {
      const n = Number(form[c].replace(',', '.'))
      if (!Number.isFinite(n) || n <= 0) return setErr(`${t} harus angka lebih dari 0. Jangan isi 0 untuk data yang belum ada.`)
      values[c] = n
    }
    let sources: LaptopSource[] = []
    if (!editId) {
      sources = SRC.filter(([k]) => form['u_' + k].trim()).map(([k]) => ({ kind: k, url: form['u_' + k].trim(), collectedAt: form.date }))
      if (!sources.length || !form.date) return setErr('Isi minimal satu URL sumber dan tanggal pengambilan data.')
    }
    const input: LaptopInput = {
      brand: form.brand.trim(), model: form.model.trim(), sku: form.sku.trim(), availability: 'Tersedia', active: true,
      cpuModel: form.cpuModel.trim(), storageType: form.storageType.trim(), gpuModel: form.gpuModel.trim(), values, sources,
    }
    try { await api.saveLaptop(input, editId ?? undefined); setForm(blank()); setEditId(null); setErr(''); list.reload() }
    catch (e) { setErr(e instanceof Error ? e.message : 'Gagal menyimpan. Data lama tidak berubah.') }
  }
  const toggle = async (l: Laptop) => {
    try { await api.setLaptopActive(l.id, !l.active); setConfirmId(null); list.reload() }
    catch (e) { setErr(e instanceof Error ? e.message : 'Gagal mengubah status.') }
  }

  return (
    <div className="space-y-6">
      <section className="glass p-5 sm:p-7">
        <h1 className="text-2xl font-bold">{editId ? 'Ubah laptop' : 'Tambah laptop'}</h1>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {TXT.map(([k, t]) => (<div key={k}><label htmlFor={k} className="block text-sm mb-1">{t}</label><input id={k} className="field" value={form[k]} onChange={(e) => set(k, e.target.value)} /></div>))}
          {NUM.map(([c, t]) => (<div key={c}><label htmlFor={c} className="block text-sm mb-1">{t}</label><input id={c} inputMode="decimal" className="field" value={form[c]} onChange={(e) => set(c, e.target.value)} /></div>))}
        </div>
        {editId ? (
          <p className="mt-4 text-sm text-mist/70">Sumber data tidak ikut diubah lewat form ini (API belum mendukung). Untuk mengganti sumber, tambahkan laptop baru atau minta backend menambahkan.</p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {SRC.map(([k, t]) => (<div key={k}><label htmlFor={'u_' + k} className="block text-sm mb-1">{t}</label><input id={'u_' + k} className="field" value={form['u_' + k]} onChange={(e) => set('u_' + k, e.target.value)} /></div>))}
            <div><label htmlFor="date" className="block text-sm mb-1">Tanggal pengambilan data</label><input id="date" type="date" className="field" value={form.date} onChange={(e) => set('date', e.target.value)} /></div>
          </div>)}
        <p role="alert" className="text-coral text-sm mt-3 min-h-5">{err}</p>
        <div className="mt-2 flex gap-3">
          <button className="neu neu-amber" onClick={save}>{editId ? 'Simpan perubahan' : 'Tambah laptop'}</button>
          {editId && <button className="neu" onClick={() => { setEditId(null); setForm(blank()); setErr('') }}>Batal</button>}
        </div>
      </section>
      {list.loading ? <p>Memuat…</p> : list.error ? <p role="alert" className="text-coral">{list.error}</p> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>SKU</th><th>Laptop</th><th>Harga</th><th>Kelengkapan</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>{(list.data ?? []).map((l) => {
            const complete = CODES.every((c) => l.values[c] > 0) && !!l.cpuModel && !!l.gpuModel && !!l.storageType
            return (<tr key={l.id}><td>{l.sku}</td><td>{laptopName(l)}</td><td>{cell('C1', l.values.C1)}</td><td>{complete ? 'Lengkap' : 'Belum lengkap'}</td>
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
