import { Link } from 'react-router-dom'
export default function Footer() {
  return (
    <footer className="mt-10 border-t border-white/10 bg-black/25 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-6 py-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 text-sm">
        <div>
          <p className="font-display text-xl font-bold">LDSS</p>
          <p className="mt-2 text-mist/70 leading-relaxed">Laptop Decision Support System. Rekomendasi laptop untuk mahasiswa berdasarkan anggaran dan kebutuhan akademik.</p>
        </div>
        <div>
          <p className="font-semibold text-amber">Navigasi</p>
          <ul className="mt-3 space-y-2 text-mist/80">
            <li><Link className="hover:text-aqua" to="/">Beranda dan rekomendasi</Link></li>
            <li><Link className="hover:text-aqua" to="/katalog">Katalog laptop</Link></li>
            <li><Link className="hover:text-aqua" to="/bandingkan">Bandingkan laptop</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-semibold text-amber">Metode</p>
          <p className="mt-3 text-mist/70 leading-relaxed">Hybrid AHP–SAW. AHP menentukan bobot enam kriteria (harga, RAM, prosesor, storage, GPU, baterai), SAW menormalisasi dan mengurutkan alternatif.</p>
        </div>
        <div>
          <p className="font-semibold text-amber">Tentang data</p>
          <p className="mt-3 text-mist/70 leading-relaxed">Harga dan spesifikasi dicatat beserta sumber dan tanggal pengambilan, bukan harga real-time. Ketersediaan stok tidak dijamin. LDSS bukan penjual laptop.</p>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-6 py-4 text-xs text-mist/60">
          © {new Date().getFullYear()} LDSS · Proyek akademik Teknik Informatika, Universitas Ibn Khaldun Bogor · Keputusan membeli tetap di tangan pengguna.
        </p>
      </div>
    </footer>
  )
}
