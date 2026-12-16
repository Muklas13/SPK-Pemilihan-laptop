import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import HeroCatalog from '../components/public/HeroCatalog'
import HowItWorks from '../components/public/HowItWorks'
import RecommendationForm from '../components/public/RecommendationForm'
import { api } from '../lib/apiClient'
import { useAsync } from '../lib/useAsync'

// Beranda: proses REKOMENDASI (anggaran + profil -> peringkat). Proses jelajah/bandingkan ada di halaman Katalog.
export default function HomePage() {
  const nav = useNavigate()
  const prof = useAsync(() => api.getProfiles())
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const submit = async (budget: number, profileId: number) => {
    setBusy(true); setErr('')
    try { const s = await api.recommend(budget, profileId); nav(`/hasil/${s.id}`) }
    catch (e) { setErr(e instanceof Error ? e.message : 'Perhitungan gagal.') }
    finally { setBusy(false) }
  }
  return (
    <div className="space-y-14">
      <HeroCatalog>
        {prof.loading ? (
          <section id="form-rekomendasi" className="glass p-8"><p>Memuat profil kebutuhan…</p></section>
        ) : prof.error ? (
          <section id="form-rekomendasi" className="glass p-8">
            <h2 className="text-2xl font-bold">Cari rekomendasi</h2>
            <p role="alert" className="mt-3 text-coral">Profil kebutuhan belum bisa dimuat: {prof.error}. Rekomendasi belum bisa dihitung.</p>
            <button className="neu mt-4" onClick={prof.reload}>Coba lagi</button>
          </section>
        ) : (
          <RecommendationForm profiles={prof.data ?? []} busy={busy} serverError={err} onSubmit={submit} />
        )}
      </HeroCatalog>
      <HowItWorks />
    </div>
  )
}
