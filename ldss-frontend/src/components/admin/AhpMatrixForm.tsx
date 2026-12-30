import { useEffect, useState } from 'react'
import { api } from '../../lib/apiClient'
import { useAsync } from '../../lib/useAsync'
import type { AhpResult, PairInput, ProfileVersion, WeightingMethod } from '../../types/api'
import { CODES, CRITERIA_META, tanggalWaktu } from '../../lib/formatters'
import AhpTrace from './AhpTrace'
import { methodName } from './traceHelpers'

// Skala Saaty: 1/9..1/2, 1, 2..9. Nilai kebalikan di sisi bawah matriks diisi otomatis (1/x).
const SCALE = [
  ...[9, 8, 7, 6, 5, 4, 3, 2].map((n) => ({ v: 1 / n, t: `1/${n}` })),
  { v: 1, t: '1' },
  ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ v: n, t: String(n) })),
]
const nearest = (x: number) => SCALE.reduce((b, s) => (Math.abs(s.v - x) < Math.abs(b.v - x) ? s : b)).v
const frac = (x: number) => SCALE.find((s) => Math.abs(s.v - x) < 1e-9)?.t ?? x.toFixed(4)

export default function AhpMatrixForm() {
  const [tick, setTick] = useState(0)
  const plist = useAsync(() => api.listEditableProfiles(), [tick])
  const base = useAsync(() => api.getActivePairs(), [tick])
  const vers = useAsync(() => api.getProfileVersions(), [tick])
  const [pairs, setPairs] = useState<PairInput[]>([])
  const [method, setMethod] = useState<WeightingMethod>('GEOMETRIC_MEAN')
  const [res, setRes] = useState<AhpResult | null>(null)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [pname, setPname] = useState('')
  const [pmsg, setPmsg] = useState('')

  useEffect(() => { if (base.data) setPairs(base.data) }, [base.data])
  if (base.loading) return <p>Memuat profil…</p>
  if (base.error) return <p role="alert" className="text-coral">{base.error}</p>

  const invalidate = () => { setRes(null); setMsg(''); setErr(''); setNote('') }
  const set = (k: number, v: number) => {
    setPairs((p) => p.map((x, i) => (i === k ? { ...x, value: v } : x)))
    invalidate()
  }
  const changeMethod = (next: WeightingMethod) => { setMethod(next); invalidate() }

  const valueOf = (i: number, j: number) => {
    if (i === j) return 1
    const p = pairs.find((x) => x.criterionI === CODES[Math.min(i, j)] && x.criterionJ === CODES[Math.max(i, j)])
    return p ? (i < j ? p.value : 1 / p.value) : 1
  }

  const run = async (action: 'calculate' | 'save' | 'activate') => {
    setBusy(true); setMsg(''); setErr('')
    try {
      const r = action === 'calculate'
        ? await api.calculateProfile(pairs, method)
        : action === 'save'
          ? await api.saveProfile(pairs, method)
          : await api.activateProfile(pairs, method)
      setRes(r)
      if (action === 'calculate') {
        setMsg(`Pratinjau ${methodName(r.weightingMethod)} dihitung tanpa mengubah database (dry-run).`)
      } else if (action === 'save') {
        setMsg(`Draf ${methodName(r.weightingMethod)} berhasil disimpan. Profil aktif tidak berubah.`)
        vers.reload()
      } else {
        setMsg(`Profil ${methodName(r.weightingMethod)} diaktifkan sebagai versi baru.`)
        vers.reload()
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Perhitungan gagal.')
    } finally {
      setBusy(false)
    }
  }

  const load = (v: ProfileVersion) => {
    if (!v.pairs) return
    setPairs(v.pairs)
    if (v.weightingMethod) setMethod(v.weightingMethod)
    setRes(null); setMsg(''); setErr('')
    setNote(`Menampilkan pasangan dari versi v${v.version} (${methodName(v.weightingMethod)}). Hitung ulang terlebih dahulu sebelum menyimpan draf atau mengaktifkan versi baru.`)
  }

  const createProfile = async () => {
    if (!pname.trim()) return setPmsg('Isi nama profil dulu.')
    try {
      await api.createProfile(pname.trim())
      setPmsg(`Profil "${pname.trim()}" dibuat. Sekarang isi pasangan dan hitung bobotnya.`)
      setPname(''); setTick((t) => t + 1); invalidate()
    } catch (e) {
      setPmsg(e instanceof Error ? e.message : 'Gagal membuat profil.')
    }
  }

  const apiModeGmBlocked = !api.isMock && method === 'GEOMETRIC_MEAN'
  const canActivate = Boolean(res?.isValid) && !busy && api.isMock

  return (
    <div className="space-y-6">
      {!api.isMock && (
        <section className="glass p-5 sm:p-7">
          <h2 className="text-xl font-bold">Buat profil baru</h2>
          <p className="mt-1 text-sm text-mist/70">Perlu dilakukan sekali jika belum ada profil di database (contoh: Mahasiswa Informatika).</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <input id="new-profile-name" name="new-profile-name" aria-label="Nama profil" className="field max-w-sm" value={pname} onChange={(e) => setPname(e.target.value)} placeholder="Nama profil" />
            <button className="neu" onClick={createProfile}>Buat profil</button>
          </div>
          <p role="status" className="mt-2 text-sm">{pmsg}</p>
          {(plist.data ?? []).length > 0 && (
            <div className="mt-4">
              <label htmlFor="profil-edit" className="block text-sm mb-1">Profil yang sedang diedit (versi baru masuk ke profil ini)</label>
              <select id="profil-edit" name="profil-edit" className="field max-w-sm" value={api.getSelectedProfileId() ?? plist.data![0].id}
                onChange={(e) => { api.selectProfile(Number(e.target.value)); invalidate(); setTick((t) => t + 1) }}>
                {(plist.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          )}
        </section>
      )}

      <section className="glass p-5 sm:p-7 space-y-5">
        <div>
          <h1 className="text-2xl font-bold">Profil kebutuhan &amp; pembobotan AHP</h1>
          <p className="mt-2 max-w-3xl text-mist/80">Isi 15 perbandingan berpasangan skala Saaty (seberapa penting kriteria kiri dibanding kanan). Diagonal bernilai 1 dan nilai kebalikan terisi otomatis.</p>
        </div>

        <div className="flex flex-wrap items-end gap-4">
          <div className="max-w-sm w-full">
            <label htmlFor="ahp-method" className="block text-sm font-semibold mb-1">Metode pembobotan AHP</label>
            <select id="ahp-method" name="ahp-method" className="field" value={method} onChange={(e) => changeMethod(e.target.value as WeightingMethod)}>
              <option value="GEOMETRIC_MEAN">Geometric Mean (rekomendasi workbook dosen)</option>
              <option value="COLUMN_MEAN">Column Mean (kompatibilitas profil legacy)</option>
            </select>
          </div>
          <span className="pill text-xs">
            {api.isMock ? 'Mode Fixture Dev: simpan draf & aktivasi lokal tersedia' : 'Mode API: hitung dry-run tersedia; persistensi GM & aktivasi atomik menunggu Gate G2'}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {pairs.map((p, k) => {
            const pairId = `pair-${p.criterionI}-${p.criterionJ}`
            return (
              <label key={pairId} htmlFor={pairId} className="flex items-center gap-2 text-sm">
                <span className="w-40">{p.criterionI} {CRITERIA_META[p.criterionI].name} vs {p.criterionJ} {CRITERIA_META[p.criterionJ].name}</span>
                <select id={pairId} name={pairId} className="field" value={nearest(p.value)} onChange={(e) => set(k, Number(e.target.value))}>
                  {SCALE.map((s) => <option key={s.t} value={s.v}>{s.t}</option>)}
                </select>
              </label>
            )
          })}
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <button className="neu neu-amber" disabled={busy} onClick={() => run('calculate')}>
            {busy ? 'Menghitung…' : 'Hitung bobot & CR (Dry-Run)'}
          </button>
          <button className="neu" disabled={busy || !res || apiModeGmBlocked} onClick={() => run('save')} title={apiModeGmBlocked ? 'Simpan draf Geometric Mean ke database menunggu migrasi kolom weighting_method (Gate G2).' : undefined}>
            Simpan draf
          </button>
          <button className="neu" disabled={!canActivate} onClick={() => run('activate')} title={!api.isMock ? 'Aktivasi atomik pada database aktual menunggu persetujuan Gate G2.' : !res?.isValid ? 'Hitung bobot dan pastikan CR ≤ 0,10 terlebih dahulu.' : undefined}>
            Aktifkan profil
          </button>
        </div>

        {!api.isMock && (
          <p className="text-xs text-mist/70">
            Catatan Gate G2: Pada mode API aktual, tombol <strong>Hitung bobot &amp; CR (Dry-Run)</strong> selalu aman tanpa menulis ke database. Penyimpanan Geometric Mean dan aktivasi atomik menunggu migrasi skema (Gate G2).
          </p>
        )}
        {note && <p className="text-sm text-amber">{note}</p>}
        {msg && <p role="status" className="text-sm text-aqua">{msg}</p>}
        {err && <p role="alert" className="text-sm text-coral">{err}</p>}
      </section>

      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>Kriteria</th>
              {CODES.map((c) => <th key={c}>{c}</th>)}
              {res && <th>Bobot</th>}
            </tr>
          </thead>
          <tbody>
            {CODES.map((c, i) => (
              <tr key={c}>
                <td>{c} {CRITERIA_META[c].name}</td>
                {CODES.map((_, j) => <td key={j}>{frac(valueOf(i, j))}</td>)}
                {res && <td><strong>{res.weights[c].toFixed(6)}</strong></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {res && (
        <>
          <section className="glass p-5 space-y-3">
            <div className="flex flex-wrap gap-2">
              <span className="pill">Metode: {methodName(res.weightingMethod)}</span>
              <span className="pill">λmax {res.lambdaMax.toFixed(6)}</span>
              <span className="pill">CI {res.ci.toFixed(6)}</span>
              <span className="pill">RI {res.trace.ri.toFixed(2)}</span>
              <span className="pill">CR {res.cr.toFixed(8)}</span>
            </div>
            <p role="status" className={`text-sm ${res.isValid ? 'text-amber' : 'text-coral'}`}>
              {res.isValid
                ? 'Konsisten (CR ≤ 0,10). Bobot valid menurut uji konsistensi AHP.'
                : 'CR di atas 0,10 (tidak konsisten). Revisi pasangan yang saling bertentangan; aktivasi diblokir.'}
            </p>
          </section>
          <AhpTrace result={res} />
        </>
      )}

      <section className="glass p-5 sm:p-7">
        <h2 className="text-xl font-bold">Riwayat versi profil</h2>
        {vers.loading ? <p className="mt-2">Memuat…</p> : vers.error ? <p role="alert" className="mt-2 text-coral">{vers.error}</p> : (vers.data ?? []).length === 0 ? (
          <p className="mt-2 text-mist/70">Belum ada versi yang bisa ditampilkan.</p>
        ) : (
          <div className="tbl-wrap mt-3">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Versi</th>
                  <th>Metode</th>
                  <th>Status</th>
                  <th>CI</th>
                  <th>CR</th>
                  <th>Tanggal</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {(vers.data ?? []).map((v) => (
                  <tr key={v.id} className={v.active ? 'top' : ''}>
                    <td>v{v.version}</td>
                    <td>{methodName(v.weightingMethod)}</td>
                    <td>{v.active ? 'Aktif' : 'Arsip'}</td>
                    <td>{v.ci.toFixed(6)}</td>
                    <td>{v.cr.toFixed(8)}</td>
                    <td>{tanggalWaktu(v.createdAt)}</td>
                    <td>{v.pairs ? <button className="underline" onClick={() => load(v)}>Muat ke form</button> : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
