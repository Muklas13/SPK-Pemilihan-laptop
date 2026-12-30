import { useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { api, isAdminSession } from '../../lib/apiClient'

const ITEMS: [string, string, boolean?][] = [
  ['/admin', 'Dashboard', true],
  ['/admin/laptop', 'Master Laptop'],
  ['/admin/kriteria', 'Kriteria'],
  ['/admin/profil', 'Profil Pembobotan'],
  ['/admin/simulasi', 'Simulasi Rekomendasi'],
]
const link = ({ isActive }: { isActive: boolean }) =>
  `block px-4 py-2.5 rounded-xl transition ${isActive ? 'bg-white/15 font-semibold text-amber shadow-[inset_3px_0_0_var(--color-amber)]' : 'text-mist/85 hover:bg-white/10'}`

// Proteksi rute sisi UI (ST01) dengan verifikasi /api/auth/me.
// Pemeriksaan otorisasi utama tetap ditegakkan di server pada setiap endpoint administratif.
export default function AdminLayout() {
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const [authState, setAuthState] = useState<'checking' | 'ok' | 'error'>(api.isMock ? 'ok' : 'checking')
  const [authError, setAuthError] = useState('')
  const hasSession = isAdminSession()

  useEffect(() => {
    if (!hasSession || api.isMock) return
    let active = true
    setAuthState('checking')
    api.verifyAdminSession()
      .then(() => { if (active) setAuthState('ok') })
      .catch((e) => {
        if (!active) return
        setAuthError(e instanceof Error ? e.message : 'Gagal memverifikasi sesi admin.')
        setAuthState('error')
      })
    return () => { active = false }
  }, [hasSession])

  if (!hasSession) return <Navigate to="/admin/login" replace />
  return (
    <div className="mx-auto max-w-[1500px] p-3 sm:p-6 lg:grid lg:grid-cols-[250px_1fr] lg:gap-6">
      <aside className="glass p-4 lg:sticky lg:top-6 lg:self-start lg:min-h-[calc(100vh-3rem)] flex flex-col">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 font-display text-lg font-bold">
            <span aria-hidden className="grid place-items-center w-8 h-8 rounded-lg text-sm" style={{ background: 'linear-gradient(135deg,#f8d36b,#f2a93b)', color: '#1a1330' }}>L</span>
            LDSS Admin
          </span>
          <button className="neu lg:hidden" style={{ padding: '.3rem .8rem' }} aria-expanded={open} aria-controls="menu-admin" onClick={() => setOpen((o) => !o)}>{open ? 'Tutup' : 'Menu'}</button>
        </div>
        <div className="mt-3">
          <span className={`pill text-xs ${api.isMock ? 'text-amber!' : 'text-aqua!'}`}>
            {api.isMock ? 'Sumber: Data Lokal' : 'Sumber: Database'}
          </span>
        </div>
        <div id="menu-admin" className={`${open ? 'flex' : 'hidden'} lg:flex flex-col flex-1`} onClick={() => setOpen(false)}>
          <nav aria-label="Navigasi admin" className="mt-5 flex flex-col gap-1 text-sm">
            {ITEMS.map(([to, label, end]) => <NavLink key={to} to={to} end={end} className={link}>{label}</NavLink>)}
          </nav>
          <div className="mt-auto pt-6 flex flex-col gap-2 text-sm">
            <Link to="/" className="neu">Lihat situs</Link>
            <button className="neu" onClick={async () => { await api.logout(); nav('/admin/login') }}>Keluar</button>
          </div>
        </div>
      </aside>
      <main className="mt-4 lg:mt-0 min-w-0 space-y-6">
        {authState === 'checking' && <section className="glass p-6"><p>Memverifikasi sesi admin…</p></section>}
        {authState === 'error' && (
          <section className="glass p-6 space-y-3" role="alert">
            <p className="text-coral">{authError}</p>
            <button className="neu" onClick={() => nav('/admin/login')}>Kembali ke login</button>
          </section>
        )}
        {authState === 'ok' && <Outlet />}
      </main>
    </div>
  )
}
