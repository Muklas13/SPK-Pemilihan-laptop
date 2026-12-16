import { Component, type ReactNode } from 'react'

// Penjaga error tampilan: jika ada komponen yang gagal menggambar, tampilkan pesan, bukan layar kosong.
export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  componentDidCatch(error: Error) { console.error('Tampilan error:', error) }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" className="min-h-screen grid place-items-center p-6">
        <section className="glass p-8 max-w-xl w-full">
          <h1 className="text-2xl font-bold">Halaman gagal ditampilkan</h1>
          <p className="mt-2 text-mist/80">Terjadi kesalahan di aplikasi. Muat ulang halaman. Jika terus terjadi, kirim pesan di bawah ini ke tim.</p>
          <pre className="mt-4 p-3 rounded-lg bg-black/40 text-sm text-coral whitespace-pre-wrap break-words">{this.state.error.message}</pre>
          <div className="mt-5 flex gap-3">
            <button className="neu neu-amber" onClick={() => location.reload()}>Muat ulang</button>
            <a className="neu" href="/">Ke beranda</a>
          </div>
        </section>
      </div>
    )
  }
}
