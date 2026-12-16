import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useCompare } from '../../lib/appState'
const link = ({ isActive }: { isActive: boolean }) =>
  `px-4 py-2 rounded-full transition ${isActive ? 'bg-white/15 font-semibold text-amber' : 'text-mist/85 hover:bg-white/10'}`
export default function Navbar() {
  const { picked } = useCompare()
  const [open, setOpen] = useState(false)
  return (
    <header className="glass sticky top-3 z-10 mx-3 mt-3 sm:mx-auto sm:max-w-7xl sm:w-[calc(100%-3rem)] px-5 py-3 flex flex-wrap items-center gap-x-8 gap-y-2">
      <NavLink to="/" className="flex items-center gap-2 font-display text-xl font-bold">
        <span aria-hidden className="grid place-items-center w-8 h-8 rounded-lg text-sm" style={{ background: 'linear-gradient(135deg,#f8d36b,#f2a93b)', color: '#1a1330' }}>L</span>
        LDSS
      </NavLink>
      <button className="neu sm:hidden ml-auto" style={{ padding: '.35rem .9rem' }} aria-expanded={open} aria-controls="menu-utama" onClick={() => setOpen((o) => !o)}>
        {open ? 'Tutup' : 'Menu'}
      </button>
      <nav id="menu-utama" aria-label="Navigasi utama" onClick={() => setOpen(false)}
        className={`${open ? "flex" : "hidden"} sm:flex sm:ml-auto w-full sm:w-auto flex-col sm:flex-row gap-1 text-sm`}>
        <NavLink to="/" end className={link}>Beranda</NavLink>
        <NavLink to="/katalog" className={link}>Katalog</NavLink>
        <NavLink to="/bandingkan" className={link}>Bandingkan{picked.length ? ` (${picked.length})` : ''}</NavLink>
      </nav>
    </header>
  )
}
