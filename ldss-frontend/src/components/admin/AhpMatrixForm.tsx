import { useEffect, useState } from 'react'
import { api } from '../../lib/apiClient'
import { useAsync } from '../../lib/useAsync'
import type { AhpResult, PairInput, ProfileVersion } from '../../types/api'
import { CODES, CRITERIA_META, tanggalWaktu } from '../../lib/formatters'

// Skala Saaty: 1/9..1/2, 1, 2..9. Nilai kebalikan di sisi bawah matriks diisi otomatis (1/x).
const SCALE = [...[9, 8, 7, 6, 5, 4, 3, 2].map((n) => ({ v: 1 / n, t: `1/${n}` })), { v: 1, t: '1' }, ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ v: n, t: String(n) }))]
const nearest = (x: number) => SCALE.reduce((b, s) => (Math.abs(s.v - x) < Math.abs(b.v - x) ? s : b)).v
const frac = (x: number) => SCALE.find((s) => Math.abs(s.v - x) < 1e-9)?.t ?? x.toFixed(4)

export default function AhpMatrixForm() {
  const [tick, setTick] = useState(0) // naik setiap ganti profil, memuat ulang data
  const plist = useAsync(() => api.listEditableProfiles(), [tick])
  const base = useAsync(() => api.getActivePairs(), [tick])
  const vers = useAsync(() => api.getProfileVersions(), [tick])
  const [pairs, setPairs] = useState<PairInput[]>([]); const [res, setRes] = useState<AhpResult | null>(null)
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false); const [note, setNote] = useState('')
  const [pname, setPname] = useState(''); const [pmsg, setPmsg] = useState('')
  useEffect(() => { if (base.data) setPairs(base.data) }, [base.data])
  if (base.loading) return <p>Memuat profil…</p>
  if (base.error) return <p role="alert" className="text-coral">{base.error}</p>
  const set = (k: number, v: number) => { setPairs((p) => p.map((x, i) => (i === k ? { ...x, value: v } : x))); setRes(null); setMsg(''); setNote('') }
  const valueOf = (i: number, j: number) => {
    if (i === j) return 1
    const p = pairs.find((x) => x.criterionI === CODES[Math.min(i, j)] && x.criterionJ === CODES[Math.max(i, j)])
    return p ? (i < j ? p.value : 1 / p.value) : 1
  }
  const run = async (activate: boolean) => {
    setBusy(true); setMsg('')
    try {
      const r = activate ? await api.activateProfile(pairs) : await api.calculateProfile(pairs)
      setRes(r)
      if (activate) { setMsg('Profil diaktifkan sebagai versi baru.'); vers.reload() }
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Perhitungan gagal.') } finally { setBusy(false) }
  }
  const load = (v: ProfileVersion) => { if (!v.pairs) return; setPairs(v.pairs); setRes(null); setMsg(''); setNote(`Menampilkan pasangan dari versi ${v.version}. Ubah lalu aktifkan untuk membuat versi baru; versi lama tetap tersimpan.`) }
  const createProfile = async () => {
    if (!pname.trim()) return setPmsg('Isi nama profil dulu.')
    try { await api.createProfile(pname.trim()); setPmsg(`Profil "${pname.trim()}" dibuat. Sekarang isi pasangan dan aktifkan sebagai versi pertama.`); setPname(''); setTick((t) => t + 1); setRes(null) }
    catch (e) { setPmsg(e instanceof Error ? e.message : 'Gagal membuat profil.') }
  }
  return (
    <div className="space-y-6">
      {!api.isMock && (
        <section className="glass p-5 sm:p-7">
          <h2 className="text-xl font-bold">Buat profil baru</h2>
          <p className="mt-1 text-sm text-mist/70">Perlu dilakukan sekali jika belum ada profil di database (contoh: Mahasiswa Informatika).</p>
          <div className="mt-3 flex flex-wrap gap-3"><input aria-label="Nama profil" className="field max-w-sm" value={pname} onChange={(e) => setPname(e.target.value)} placeholder="Nama profil" />
            <button className="neu" onClick={createProfile}>Buat profil</button></div>
          <p role="status" className="mt-2 text-sm">{pmsg}</p>
          {(plist.data ?? []).length > 0 && (
            <div className="mt-4">
              <label htmlFor="profil-edit" className="block text-sm mb-1">Profil yang sedang diedit (versi baru masuk ke profil ini)</label>
              <select id="profil-edit" className="field max-w-sm" value={api.getSelectedProfileId() ?? plist.data![0].id}
                onChange={(e) => { api.selectProfile(Number(e.target.value)); setRes(null); setMsg(''); setNote(''); setTick((t) => t + 1) }}>
                {(plist.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>)}
        </section>)}
      <section className="glass p-5 sm:p-7">
        <h1 className="text-2xl font-bold">Profil kebutuhan &amp; pembobotan AHP</h1>
        <p className="mt-2 max-w-3xl text-mist/80">Profil kebutuhan adalah paket "seberapa penting tiap kriteria" untuk satu jenis pengguna, misalnya pemrograman atau desain grafis. Mahasiswa tinggal memilih profil, bobotnya sudah disiapkan di sini.</p>
        <p className="mt-2 text-mist/80">Isi 15 perbandingan: seberapa penting kriteria kiri dibanding kanan. Diagonal bernilai 1 dan nilai kebalikan terisi otomatis.</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {pairs.map((p, k) => (
            <label key={k} className="flex items-center gap-2 text-sm">
              <span className="w-40">{CRITERIA_META[p.criterionI].name} vs {CRITERIA_META[p.criterionJ].name}</span>
              <select className="field" value={nearest(p.value)} onChange={(e) => set(k, Number(e.target.value))}>{SCALE.map((s) => <option key={s.t} value={s.v}>{s.t}</option>)}</select>
            </label>))}
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <button className="neu" disabled={busy} onClick={() => run(false)}>Hitung bobot &amp; CR</button>
          <button className="neu neu-amber" disabled={busy || !res?.isValid} onClick={() => run(true)}>Aktifkan profil</button>
        </div>
        {note && <p className="mt-3 text-sm text-amber">{note}</p>}
        <p role="status" className="mt-3 text-sm">{msg}</p>
      </section>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Kriteria</th>{CODES.map((c) => <th key={c}>{c}</th>)}{res && <th>Bobot</th>}</tr></thead>
        <tbody>{CODES.map((c, i) => (<tr key={c}><td>{c} {CRITERIA_META[c].name}</td>
          {CODES.map((_, j) => <td key={j}>{frac(valueOf(i, j))}</td>)}{res && <td>{res.weights[c].toFixed(6)}</td>}</tr>))}</tbody>
      </table></div>
      {res && (
        <section className="glass p-5">
          <div className="flex flex-wrap gap-2"><span className="pill">λmax {res.lambdaMax.toFixed(6)}</span><span className="pill">CI {res.ci.toFixed(6)}</span><span className="pill">CR {res.cr.toFixed(8)}</span></div>
          <p role="status" className={`mt-3 ${res.isValid ? 'text-amber' : 'text-coral'}`}>
            {res.isValid ? 'Konsisten (CR ≤ 0,10). Profil boleh diaktifkan.' : 'CR di atas 0,10. Revisi pasangan yang saling bertentangan; draf tetap tersimpan di form ini.'}</p>
        </section>)}
      <section className="glass p-5 sm:p-7">
        <h2 className="text-xl font-bold">Riwayat versi profil</h2>
        {vers.loading ? <p className="mt-2">Memuat…</p> : vers.error ? <p role="alert" className="mt-2 text-coral">{vers.error}</p> : (vers.data ?? []).length === 0 ? <p className="mt-2 text-mist/70">Belum ada versi yang bisa ditampilkan. Jika backend belum menyediakan riwayat, daftar ini kosong.</p> : (
          <div className="tbl-wrap mt-3"><table className="tbl">
            <thead><tr><th>Versi</th><th>Status</th><th>CI</th><th>CR</th><th>Tanggal</th><th>Aksi</th></tr></thead>
            <tbody>{(vers.data ?? []).map((v) => (
              <tr key={v.id} className={v.active ? 'top' : ''}><td>v{v.version}</td><td>{v.active ? 'Aktif' : 'Arsip'}</td><td>{v.ci.toFixed(6)}</td><td>{v.cr.toFixed(8)}</td><td>{tanggalWaktu(v.createdAt)}</td>
                <td>{v.pairs ? <button className="underline" onClick={() => load(v)}>Muat ke form</button> : '—'}</td></tr>))}</tbody>
          </table></div>)}
      </section>
    </div>
  )
}
