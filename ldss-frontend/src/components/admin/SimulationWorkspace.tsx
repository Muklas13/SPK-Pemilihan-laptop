import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import RecommendationForm from '../public/RecommendationForm'
import { api } from '../../lib/apiClient'
import { rupiah, tanggalWaktu } from '../../lib/formatters'
import { useAsync } from '../../lib/useAsync'
import type { RecommendationSimulation } from '../../types/api'
import SawTrace, { RankingTable } from './SawTrace'
import { methodName, precise } from './traceHelpers'

export default function SimulationWorkspace() {
  const profiles = useAsync(() => api.getSimulationProfiles())
  const [result, setResult] = useState<RecommendationSimulation | null>(null)
  const [stale, setStale] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const resultStart = useRef<HTMLHeadingElement>(null)

  useEffect(() => { if (result) resultStart.current?.focus() }, [result])

  const submit = async (budget: number, profileId: number) => {
    const profile = profiles.data?.find((candidate) => candidate.id === profileId)
    if (!profile || busy) return
    setBusy(true); setError('')
    try {
      setResult(await api.simulate(budget, profile))
      setStale(false)
    } catch (e) {
      setStale(!!result)
      setError(e instanceof Error ? e.message : 'Gagal menjalankan simulasi.')
    } finally {
      setBusy(false)
    }
  }

  const ties = result?.items.filter((item) => item.rank === 1) ?? []
  const topScore = result?.trace.ranking.ties.find((group) => group.rank === 1)?.anchorScore
  const best = ties.find((item) => item.score === topScore) ?? ties[0]
  const sourceLabel = result?.source === 'FIXTURE' ? 'Fixture Dev (lokal)' : 'API Aktual (Database)'

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold">Simulasi rekomendasi SAW</h1>
        <p className="mt-1 max-w-3xl text-mist/70">
          Jalankan alur rekomendasi seperti pengguna publik secara <strong>read-only</strong> (tidak menyimpan snapshot dan tidak mengubah profil aktif), lalu tinjau pembuktian matematis Hybrid AHP–SAW.
        </p>
      </header>

      {profiles.loading ? (
        <section className="glass p-6"><p>Memuat profil pembobotan…</p></section>
      ) : profiles.error ? (
        <section className="glass p-6 space-y-3" role="alert">
          <p className="text-coral">{profiles.error}</p>
          <button className="neu" onClick={profiles.reload}>Coba lagi</button>
        </section>
      ) : !profiles.data?.length ? (
        <section className="glass p-6 space-y-2">
          <p className="text-mist/80">Belum ada profil pembobotan aktif yang valid (CR ≤ 0,10).</p>
          <Link className="underline text-aqua text-sm" to="/admin/profil">Buka halaman Profil AHP</Link>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr] items-start">
          <RecommendationForm
            profiles={profiles.data}
            admin
            busy={busy}
            serverError={error}
            onSubmit={submit}
            onInputChange={() => { setStale(!!result); setError('') }}
          />
          <section className="glass p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold">Profil valid tersedia</h2>
              <button className="neu text-xs" style={{ padding: '.4rem .8rem' }} disabled={busy} onClick={() => { if (result) setStale(true); profiles.reload() }}>
                Muat ulang
              </button>
            </div>
            <ul className="space-y-2.5 text-sm">
              {profiles.data.map((profile) => (
                <li key={`${profile.id}-${profile.versionId}`} className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <div className="font-semibold text-amber">{profile.name}</div>
                  <div className="text-xs text-mist/75 mt-0.5">
                    v{profile.version} · {methodName(profile.weightingMethod)} · CR {precise(profile.cr)}
                  </div>
                </li>
              ))}
            </ul>
            <p className="text-xs text-mist/65">
              Simulasi menggunakan engine kalkulasi yang sama dengan halaman publik tanpa menulis snapshot ke database.
            </p>
          </section>
        </div>
      )}

      {result && (
        <>
          <section className="glass p-5 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 ref={resultStart} tabIndex={-1} className="text-2xl font-bold">Hasil rekomendasi</h2>
              <span className="pill text-xs">{tanggalWaktu(result.createdAt)}</span>
            </div>

            {stale && (
              <div role="status" className="rounded-xl border border-amber/40 bg-amber/10 p-3 text-sm text-amber">
                Input berubah. Hasil di bawah masih menampilkan simulasi sebelumnya — klik <strong>Cari rekomendasi</strong> untuk memperbarui.
              </div>
            )}

            <div className="flex flex-wrap gap-2 text-xs">
              <span className="pill">Anggaran: <strong>{rupiah(result.budget)}</strong></span>
              <span className="pill">Profil: <strong>{result.profileName} · v{result.profileVersion}</strong></span>
              <span className="pill">Metode: <strong>{methodName(result.trace.profile.identity?.weightingMethod)}</strong></span>
              <span className="pill">Sumber: <strong>{sourceLabel}</strong></span>
              <span className="pill text-aqua!"><strong>{result.items.length}</strong> lolos</span>
              <span className="pill text-coral!"><strong>{result.trace.alternatives.length - result.items.length}</strong> tidak lolos</span>
            </div>

            {best ? (
              <>
                <div className="rounded-2xl border border-amber/40 bg-gradient-to-br from-amber/15 to-white/5 p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs uppercase tracking-wider font-semibold text-amber">
                      {ties.length > 1 ? `Peringkat 1 bersama · ${ties.length} laptop` : 'Peringkat 1'}
                    </p>
                    <h3 className="text-2xl font-bold">{best.model ?? best.laptopId}</h3>
                    <p className="text-lg font-semibold text-aqua">{rupiah(best.rawValues.C1)}</p>
                    <p className="text-xs text-mist/80">
                      {best.rawValues.C2} GB RAM · {best.rawValues.C4} GB SSD · CPU Mark {best.rawValues.C3} · G3D Mark {best.rawValues.C5} · {best.rawValues.C6} Wh
                    </p>
                    {ties.length > 1 && (
                      <p className="text-xs text-amber mt-1">
                        Peringkat 1 juga ditempati: {ties.filter((item) => item !== best).map((item) => item.model ?? item.laptopId).join(', ')}.
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="text-4xl font-display font-bold text-amber" title={String(best.score)}>{best.scoreDisplay}</div>
                    <div className="text-xs text-mist/70">Nilai preferensi (V)</div>
                  </div>
                </div>
                <RankingTable result={result} />
              </>
            ) : (
              <div className="rounded-xl border border-coral/40 bg-coral/10 p-4 text-sm text-coral">
                Tidak ada laptop memenuhi syarat pada anggaran {rupiah(result.budget)}. Periksa alasan eksklusi pada tahap Seleksi di bawah.
              </div>
            )}
          </section>

          <SawTrace key={result.createdAt} result={result} />
        </>
      )}
    </div>
  )
}
