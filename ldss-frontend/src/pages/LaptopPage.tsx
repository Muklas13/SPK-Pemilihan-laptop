import { useParams } from 'react-router-dom'
import LaptopSpecDetail from '../components/public/LaptopSpecDetail'
import { api } from '../lib/apiClient'
import { useAsync } from '../lib/useAsync'

export default function LaptopPage() {
  const { id = '' } = useParams()
  const lap = useAsync(() => api.getLaptops(), [])
  if (lap.loading) return <p className="p-6">Memuat…</p>
  if (lap.error) return <p role="alert" className="p-6 text-coral">{lap.error}</p>
  return <LaptopSpecDetail laptop={lap.data?.find((l) => String(l.id) === id)} />
}
