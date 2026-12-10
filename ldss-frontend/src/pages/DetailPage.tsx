import { useParams } from 'react-router-dom'
import CalculationDetail from '../components/public/CalculationDetail'
import { api } from '../lib/apiClient'
import { useAsync } from '../lib/useAsync'

export default function DetailPage() {
  const { snapshotId = '', laptopId = '' } = useParams()
  const snap = useAsync(() => api.getSnapshot(snapshotId), [snapshotId])
  const lap = useAsync(() => api.getLaptops(), [])
  if (snap.loading || lap.loading) return <p className="p-6">Memuat detail…</p>
  if (snap.error || !snap.data) return <p role="alert" className="p-6 text-coral">{snap.error || 'Detail tidak tersedia.'} <a className="underline" href="/">Hitung ulang</a></p>
  return <CalculationDetail snap={snap.data} laptop={lap.data?.find((l) => String(l.id) === laptopId)} laptopId={laptopId} />
}
