import { useParams } from 'react-router-dom'
import RankingResultTable from '../components/public/RankingResultTable'
import { api } from '../lib/apiClient'
import { useAsync } from '../lib/useAsync'

export default function ResultPage() {
  const { snapshotId = '' } = useParams()
  const snap = useAsync(() => api.getSnapshot(snapshotId), [snapshotId])
  const lap = useAsync(() => api.getLaptops(), [])
  if (snap.loading || lap.loading) return <p className="p-6">Memuat hasil…</p>
  if (snap.error || !snap.data) return <p role="alert" className="p-6 text-coral">{snap.error || 'Hasil tidak tersedia.'} <a className="underline" href="/">Hitung ulang</a></p>
  return <RankingResultTable snap={snap.data} laptops={lap.data ?? []} />
}
