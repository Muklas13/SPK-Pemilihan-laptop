import { NavLink } from 'react-router-dom'
import { useCompare } from '../../lib/appState'
const link = ({ isActive }: { isActive: boolean }) => `px-3 py-1.5 rounded-full ${isActive ? 'bg-white/15 font-semibold' : 'hover:bg-white/10'}`
export default function Navbar() {
  const { picked } = useCompare()
  return (
    <header className="glass sticky top-3 z-10 mx-3 mt-3 sm:mx-auto sm:max-w-6xl px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2">
      <NavLink to="/" className="font-display text-xl font-bold">LDSS</NavLink>
      <nav aria-label="Navigasi utama" className="flex flex-wrap gap-1 text-sm">
        <NavLink to="/" end className={link}>Katalog &amp; rekomendasi</NavLink>
        <NavLink to="/bandingkan" className={link}>Bandingkan{picked.length ? ` (${picked.length})` : ''}</NavLink>
        <NavLink to="/admin" className={link}>Admin</NavLink>
      </nav>
    </header>
  )
}
