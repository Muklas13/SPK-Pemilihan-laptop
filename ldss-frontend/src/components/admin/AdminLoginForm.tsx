import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, ApiError } from '../../lib/apiClient'

export default function AdminLoginForm() {
  const nav = useNavigate()
  const [u, setU] = useState(''); const [p, setP] = useState('')
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const submit = async () => {
    if (!u || !p) return setErr('Isi username dan password.')
    setBusy(true); setErr('')
    try { await api.login(u, p); nav('/admin') } catch (e) { setErr(e instanceof ApiError && e.status === 401 ? 'Username atau password salah.' : e instanceof Error ? e.message : 'Gagal masuk.') } finally { setBusy(false) }
  }
  return (
    <section className="glass p-6 max-w-sm mx-auto">
      <p className="text-sm text-amber font-semibold">LDSS Admin</p>
      <h1 className="text-2xl font-bold">Masuk admin</h1>
      <div className="mt-5 space-y-4">
        <div><label htmlFor="u" className="block mb-1 font-semibold">Username</label>
          <input id="u" className="field" autoComplete="username" value={u} onChange={(e) => setU(e.target.value)} /></div>
        <div><label htmlFor="p" className="block mb-1 font-semibold">Password</label>
          <input id="p" type="password" className="field" autoComplete="current-password" value={p} onChange={(e) => setP(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submit()} /></div>
        <p role="alert" className="text-coral text-sm min-h-5">{err}</p>
        <button className="neu neu-amber w-full" disabled={busy} onClick={submit}>{busy ? 'Memeriksa…' : 'Masuk'}</button>
        <p className="text-center text-sm"><Link to="/" className="text-aqua underline">Kembali ke situs</Link></p>
        {import.meta.env.VITE_USE_MOCK !== 'false' && <p className="text-xs text-mist/60">Mode mock: admin / admin123</p>}
      </div>
    </section>
  )
}
