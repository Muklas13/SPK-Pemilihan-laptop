import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

// UI-01 (Beranda): hero berisi penjelasan sistem dan form rekomendasi di sisi kanan.
export default function HeroCatalog({ children }: { children: ReactNode }) {
  return (
    <section className="grid gap-8 lg:grid-cols-[1.15fr_.85fr] items-center py-4 lg:py-10">
      <div>
        <span className="pill">Sistem pendukung keputusan · Hybrid AHP–SAW</span>
        <h1 className="mt-5 text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.05]">
          Pilih laptop yang pas untuk <span className="text-amber">anggaran</span> dan kuliahmu.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-mist/80 leading-relaxed">
          Sebutkan anggaran dan kebutuhanmu. LDSS mengurutkan laptop memakai enam kriteria, dan setiap angkanya bisa kamu periksa sendiri.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link to="/katalog" className="neu">Jelajahi katalog</Link>
          <a href="#cara-kerja" className="neu">Cara kerja</a>
        </div>
      </div>
      <div>{children}</div>
    </section>
  )
}
