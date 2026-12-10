import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import HeroCatalog from '../components/public/HeroCatalog'
import RecommendationForm from '../components/public/RecommendationForm'
import { api } from '../lib/apiClient'
import { useAsync } from '../lib/useAsync'
import { useCompare } from '../lib/appState'

export default function HomePage() {
  const nav = useNavigate()
  const { picked, toggle } = useCompare()
  const lap = useAsync(() => api.getLaptops())
  const prof = useAsync(() => api.getProfiles())
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  if (lap.loading || prof.loading) return <p className="p-6">Memuat katalog…</p>
  if (lap.error || prof.error) return <p role="alert" className="p-6 text-coral">Gagal memuat data: {lap.error || prof.error}</p>
  const submit = async (budget: number, profileId: number) => {
    setBusy(true); setErr('')
    try { const s = await api.recommend(budget, profileId); nav(`/hasil/${s.id}`) }
    catch (e) { setErr(e instanceof Error ? e.message : 'Perhitungan gagal.') }
    finally { setBusy(false) }
  }
  return (
    <div className="space-y-8">
      <HeroCatalog laptops={lap.data ?? []} picked={picked} toggle={toggle} />
      <RecommendationForm profiles={prof.data ?? []} busy={busy} serverError={err} onSubmit={submit} />
    </div>
  )
}
