import { useMemo, useState } from 'react'
import { api } from '../../lib/apiClient'
import { useAsync } from '../../lib/useAsync'
import type { Laptop, LaptopInput, LaptopSource, Values } from '../../types/api'
import { CODES, cell, laptopName, stripBrand } from '../../lib/formatters'

const PAGE = 10

// [kunci, label, placeholder, keterangan]
type F = [string, string, string, string]
const IDENTITAS: F[] = [
  ['brand', 'Merek', 'Contoh: Lenovo', 'Nama produsen.'],
  ['model', 'Model', 'Contoh: IdeaPad Slim 5 14ABR8', 'Nama model tanpa merek.'],
  ['sku', 'SKU (unik)', 'Contoh: LNV-IP5-16-512', 'Kode varian. Tidak boleh sama dengan laptop lain.'],
]
const SPEK_TEKS: F[] = [
  ['cpuModel', 'Model CPU', 'Contoh: AMD Ryzen 5 7530U', 'Hanya untuk ditampilkan.'],
  ['storageType', 'Tipe storage', 'Contoh: NVMe SSD', 'NVMe atau SATA.'],
  ['gpuModel', 'Model GPU', 'Contoh: AMD Radeon Graphics', 'Hanya untuk ditampilkan.'],
]
const KRITERIA: [keyof Values, string, string, string][] = [
  ['C1', 'C1 Harga (Rp)', 'Contoh: 9500000', 'Angka saja tanpa titik, dari toko resmi.'],
  ['C2', 'C2 RAM (GB)', 'Contoh: 16', 'Kapasitas RAM terpasang.'],
  ['C3', 'C3 CPU Mark', 'Contoh: 17500', 'Skor dari cpubenchmark.net. Makin tinggi makin kencang.'],
  ['C4', 'C4 Storage (GB SSD)', 'Contoh: 512', 'Kapasitas SSD dalam GB.'],
  ['C5', 'C5 G3D Mark (GPU)', 'Contoh: 2000', 'Skor dari videocardbenchmark.net.'],
  ['C6', 'C6 Baterai (Wh)', 'Contoh: 56.6', 'Kapasitas baterai dalam Watt-hour, bukan lama pemakaian.'],
]
const SRC: [LaptopSource['kind'], string, string][] = [
  ['spec', 'URL spesifikasi', 'Contoh: https://www.lenovo.com/id/id/p/...'],
  ['price', 'URL harga', 'Contoh: https://www.lenovo.com/id/id/... atau toko resmi'],
  ['cpu', 'URL CPU Mark', 'Contoh: https://www.cpubenchmark.net/cpu.php?cpu=...'],
  ['gpu', 'URL G3D Mark', 'Contoh: https://www.videocardbenchmark.net/gpu.php?gpu=...'],
]
const TXT_KEYS = [...IDENTITAS, ...SPEK_TEKS].map((f) => f[0])
const blank = (): Record<string, string> => ({
  date: '', ...Object.fromEntries([...TXT_KEYS.map((k) => [k, '']), ...KRITERIA.map(([k]) => [k, '']), ...SRC.map(([k]) => ['u_' + k, ''])]),
})

function Field({ id, label, ph, hint, value, onChange, type = 'text' }:
  { id: string; label: string; ph?: string; hint?: string; value: string; onChange: (v: string) => void; type?: string }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold mb-1">{label}</label>
      <input id={id} type={type} className="field" placeholder={ph} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? id + '-h' : undefined} />
      {hint && <p id={id + '-h'} className="mt-1 text-xs text-mist/60">{hint}</p>}
    </div>
  )
}

export default function LaptopManager() {
  const list = useAsync(() => api.getAllLaptops())
  const [form, setForm] = useState(blank()); const [editId, setEditId] = useState<string | number | null>(null)
  const [err, setErr] = useState(''); const [ok, setOk] = useState('')
  const [confirmId, setConfirmId] = useState<string | number | null>(null)
  const [q, setQ] = useState(''); const [page, setPage] = useState(1)
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const filtered = useMemo(() => {
    const k = q.trim().toLowerCase(); const all = list.data ?? []
    return k ? all.filter((l) => `${laptopName(l)} ${l.sku}`.toLowerCase().includes(k)) : all
  }, [list.data, q])
  const total = Math.max(1, Math.ceil(filtered.length / PAGE)); const cur = Math.min(page, total)
  const rows = filtered.slice((cur - 1) * PAGE, cur * PAGE)

  const startEdit = (l: Laptop) => {
    setEditId(l.id); setErr(''); setOk(''); window.scrollTo({ top: 0, behavior: 'smooth' })
    setForm({ ...blank(), brand: l.brand, model: stripBrand(l), sku: l.sku, cpuModel: l.cpuModel, storageType: l.storageType, gpuModel: l.gpuModel,
      ...Object.fromEntries(CODES.map((c) => [c, String(l.values[c])])) })
  }
  const reset = () => { setForm(blank()); setEditId(null); setErr('') }
  const save = async () => {
    setOk('')
    if (TXT_KEYS.some((k) => !form[k].trim())) return setErr('Merek, model, SKU, model CPU, tipe storage, dan model GPU wajib diisi.')
    const values = {} as Values
    for (const [c, t] of KRITERIA) {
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
    try { await api.saveLaptop(input, editId ?? undefined); setOk(editId ? 'Perubahan tersimpan.' : 'Laptop berhasil ditambahkan.'); reset(); list.reload() }
    catch (e) { setErr(e instanceof Error ? e.message : 'Gagal menyimpan. Data lama tidak berubah.') }
  }
  const toggle = async (l: Laptop) => {
    try { await api.setLaptopActive(l.id, !l.active); setConfirmId(null); list.reload() }
    catch (e) { setErr(e instanceof Error ? e.message : 'Gagal mengubah status.') }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold">Master laptop</h1>
        <p className="mt-1 max-w-3xl text-mist/70">Daftar laptop yang dinilai sistem. Laptop yang tidak ada di sini, atau datanya tidak lengkap, tidak akan pernah muncul di rekomendasi.</p>
      </header>

      <section className="glass p-6 sm:p-8" aria-labelledby="judul-form">
        <h2 id="judul-form" className="text-xl font-bold">{editId ? 'Ubah laptop' : 'Tambah laptop'}</h2>

        <h3 className="mt-6 text-sm font-semibold text-amber uppercase tracking-wide">1. Identitas laptop</h3>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">{IDENTITAS.map(([k, l, p, h]) => <Field key={k} id={k} label={l} ph={p} hint={h} value={form[k]} onChange={(v) => set(k, v)} />)}</div>

        <h3 className="mt-7 text-sm font-semibold text-amber uppercase tracking-wide">2. Spesifikasi dan nilai kriteria</h3>
        <p className="mt-1 text-xs text-mist/60">Enam nilai ber-kode C1 sampai C6 itu yang dihitung sistem. Semuanya wajib angka lebih dari 0.</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">{SPEK_TEKS.map(([k, l, p, h]) => <Field key={k} id={k} label={l} ph={p} hint={h} value={form[k]} onChange={(v) => set(k, v)} />)}</div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">{KRITERIA.map(([k, l, p, h]) => <Field key={k} id={k} label={l} ph={p} hint={h} value={form[k]} onChange={(v) => set(k, v)} />)}</div>

        <h3 className="mt-7 text-sm font-semibold text-amber uppercase tracking-wide">3. Sumber data</h3>
        {editId ? (
          <p className="mt-2 text-sm text-mist/70">Sumber data tidak ikut diubah lewat form ini (API belum mendukung). Untuk mengganti sumber, tambahkan laptop baru atau minta backend menambahkannya.</p>
        ) : (
          <>
            <p className="mt-1 text-xs text-mist/60">Harga selalu berubah, jadi setiap angka harus bisa ditelusuri: dari halaman mana dan kapan diambil. Isi minimal satu URL.</p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {SRC.map(([k, l, p]) => <Field key={k} id={'u_' + k} label={l} ph={p} value={form['u_' + k]} onChange={(v) => set('u_' + k, v)} />)}
              <Field id="date" type="date" label="Tanggal pengambilan data" hint="Tanggal saat harga dan spesifikasi dicatat." value={form.date} onChange={(v) => set('date', v)} />
            </div>
          </>)}

        <p role="alert" className="text-coral text-sm mt-5 min-h-5">{err}</p>
        {ok && <p role="status" className="text-aqua text-sm">{ok}</p>}
        <div className="mt-3 flex gap-3">
          <button className="neu neu-amber" onClick={save}>{editId ? 'Simpan perubahan' : 'Tambah laptop'}</button>
          {editId && <button className="neu" onClick={reset}>Batal</button>}
        </div>
      </section>

      <section className="space-y-4" aria-labelledby="judul-daftar">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="judul-daftar" className="text-xl font-bold mr-2">Daftar laptop</h2>
          <label htmlFor="cari-admin" className="sr-only">Cari laptop</label>
          <input id="cari-admin" className="field max-w-xs" placeholder="Cari nama atau SKU" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} />
          <span className="pill">{filtered.length} laptop</span>
        </div>
        {list.loading ? <p>Memuat…</p> : list.error ? <p role="alert" className="text-coral">{list.error}</p> : (
          <>
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>SKU</th><th style={{ textAlign: 'left' }}>Laptop</th><th>Harga</th><th style={{ textAlign: 'center' }}>Kelengkapan</th><th style={{ textAlign: 'center' }}>Status</th><th style={{ textAlign: 'center' }}>Aksi</th></tr></thead>
              <tbody>
                {rows.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', padding: '1.5rem' }}>Tidak ada laptop yang cocok.</td></tr>}
                {rows.map((l) => {
                  const complete = CODES.every((c) => l.values[c] > 0) && !!l.cpuModel && !!l.gpuModel && !!l.storageType
                  return (
                    <tr key={l.id}>
                      <td>{l.sku}</td><td style={{ textAlign: 'left' }}>{laptopName(l)}</td><td>{cell('C1', l.values.C1)}</td>
                      <td style={{ textAlign: 'center' }}>{complete ? 'Lengkap' : 'Belum lengkap'}</td>
                      <td style={{ textAlign: 'center' }}><span className="pill">{l.active ? 'Aktif' : 'Nonaktif'}</span></td>
                      <td style={{ textAlign: 'center' }} className="whitespace-nowrap">
                        <button className="underline mr-3" onClick={() => startEdit(l)}>Ubah</button>
                        {confirmId === l.id
                          ? <><span className="mr-2">{l.active ? 'Nonaktifkan?' : 'Aktifkan?'}</span><button className="underline mr-2" onClick={() => toggle(l)}>Ya</button><button className="underline" onClick={() => setConfirmId(null)}>Tidak</button></>
                          : <button className="underline" onClick={() => setConfirmId(l.id)}>{l.active ? 'Nonaktifkan' : 'Aktifkan'}</button>}
                      </td>
                    </tr>)
                })}
              </tbody>
            </table></div>
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <span className="text-mist/70">Halaman {cur} dari {total}</span>
              <span className="flex gap-2">
                <button className="neu" disabled={cur <= 1} onClick={() => setPage(cur - 1)}>Sebelumnya</button>
                <button className="neu" disabled={cur >= total} onClick={() => setPage(cur + 1)}>Berikutnya</button>
              </span>
            </div>
          </>)}
      </section>
    </div>
  )
}
