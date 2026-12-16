const steps = [
  ['1', 'Isi anggaran dan profil', 'Masukkan batas harga dan pilih profil kebutuhan, misalnya pemrograman atau desain.'],
  ['2', 'Sistem menyaring dan menilai', 'Laptop di atas anggaran dibuang. Sisanya dinilai dari enam kriteria dengan bobot profil.'],
  ['3', 'Baca peringkat, periksa hitungannya', 'Lihat urutan, skor 4 desimal, dan rincian normalisasi serta sumber data tiap laptop.'],
]
const trust = [
  ['Bobot terukur', 'AHP menghitung bobot dari 15 perbandingan berpasangan dan menolak profil yang tidak konsisten (CR > 0,10).'],
  ['Data bersumber', 'Setiap laptop mencatat sumber dan tanggal pengambilan, jadi harga bisa ditelusuri.'],
  ['Hitungan terbuka', 'Nilai asli, normalisasi, bobot, dan skor akhir ditampilkan di halaman detail.'],
]
export default function HowItWorks() {
  return (
    <div className="space-y-14">
      <section id="cara-kerja" className="scroll-mt-28">
        <h2 className="text-3xl font-bold">Cara kerja</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {steps.map(([n, t, d]) => (
            <article key={n} className="glass p-6">
              <span className="grid place-items-center w-9 h-9 rounded-full font-bold" style={{ background: 'linear-gradient(180deg,#f8d36b,#f2a93b)', color: '#1a1330' }}>{n}</span>
              <h3 className="mt-4 text-lg font-bold">{t}</h3>
              <p className="mt-2 text-sm text-mist/75 leading-relaxed">{d}</p>
            </article>))}
        </div>
      </section>
      <section>
        <h2 className="text-3xl font-bold">Kenapa hasilnya bisa dipercaya</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {trust.map(([t, d]) => (
            <article key={t} className="glass p-6">
              <h3 className="text-lg font-bold text-aqua">{t}</h3>
              <p className="mt-2 text-sm text-mist/75 leading-relaxed">{d}</p>
            </article>))}
        </div>
      </section>
    </div>
  )
}
