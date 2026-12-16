import CatalogTable from '../components/public/CatalogTable'
import { api } from '../lib/apiClient'
import { useAsync } from '../lib/useAsync'
import { useCompare } from '../lib/appState'

// Katalog: proses JELAJAH dan BANDINGKAN, terpisah dari proses rekomendasi.
export default function CatalogPage() {
  const { picked, toggle, isFull } = useCompare()
  const lap = useAsync(() => api.getLaptops())
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-4xl font-bold">Katalog laptop</h1>
        <p className="mt-2 max-w-2xl text-mist/75">Jelajahi laptop aktif, lihat spesifikasi dan sumber datanya, lalu pilih beberapa untuk dibandingkan berdampingan. Untuk rekomendasi sesuai anggaran, gunakan <a className="underline text-aqua" href="/">Beranda</a>.</p>
      </header>
      {lap.loading ? <p>Memuat katalog…</p>
        : lap.error ? <p role="alert" className="text-coral">Gagal memuat katalog: {lap.error}</p>
        : lap.data && lap.data.length === 0 ? <p>Belum ada laptop aktif di katalog.</p>
        : <CatalogTable laptops={lap.data ?? []} picked={picked} toggle={toggle} isFull={isFull} />}
    </div>
  )
}
