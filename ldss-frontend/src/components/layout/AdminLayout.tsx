import { Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { api, isAdminSession } from '../../lib/apiClient'
const link = ({ isActive }: { isActive: boolean }) => `px-3 py-1.5 rounded-full ${isActive ? 'bg-white/15 font-semibold' : 'hover:bg-white/10'}`
// Proteksi rute sisi UI (ST01). Pemeriksaan hak akses yang sebenarnya tetap di server.
export default function AdminLayout() {
  const nav = useNavigate()
  if (!isAdminSession()) return <Navigate to="/admin/login" replace />
  return (
    <div className="space-y-5">
      <div className="glass px-4 py-3 flex flex-wrap items-center gap-2 text-sm">
        <NavLink to="/admin" end className={link}>Dashboard</NavLink>
        <NavLink to="/admin/laptop" className={link}>Master laptop</NavLink>
        <NavLink to="/admin/kriteria" className={link}>Kriteria</NavLink>
        <NavLink to="/admin/profil" className={link}>Profil AHP</NavLink>
        <button className="ml-auto pill" onClick={async () => { await api.logout(); nav('/admin/login') }}>Keluar</button>
      </div>
      <Outlet />
    </div>
  )
}
