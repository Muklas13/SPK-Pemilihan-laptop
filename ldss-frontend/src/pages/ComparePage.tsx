import LaptopComparison from '../components/public/LaptopComparison'
import { api } from '../lib/apiClient'
import { useAsync } from '../lib/useAsync'
import { useCompare } from '../lib/appState'

export default function ComparePage() {
  const { picked } = useCompare()
  const lap = useAsync(() => api.getLaptops())
  if (lap.loading) return <p className="p-6">Memuat…</p>
  if (lap.error) return <p role="alert" className="p-6 text-coral">{lap.error}</p>
  return <LaptopComparison laptops={lap.data ?? []} picked={picked} />
}
