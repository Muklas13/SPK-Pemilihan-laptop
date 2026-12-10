import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useCompare } from '../../lib/appState'
const link = ({ isActive }: { isActive: boolean }) => `px-3 py-2 rounded-full ${isActive ? 'bg-white/15 font-semibold' : 'hover:bg-white/10'}`
export default function Navbar() {
  const { picked } = useCompare()
  const [open, setOpen] = useState(false)
  return (
    <header className="glass sticky top-3 z-10 mx-3 mt-3 sm:mx-auto sm:max-w-6xl px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2">
      <NavLink to="/" className="font-display text-xl font-bold">LDSS</NavLink>
      <button className="neu sm:hidden ml-auto" style={{ padding: '.35rem .9rem' }} aria-expanded={open} aria-controls="menu-utama" onClick={() => setOpen((o) => !o)}>
        {open ? 'Tutup' : 'Menu'}
      </button>
      <nav id="menu-utama" aria-label="Navigasi utama" onClick={() => setOpen(false)}
        className={`${open ? 'flex' : 'hidden'} sm:flex w-full sm:w-auto flex-col sm:flex-row gap-1 text-sm`}>
        <NavLink to="/" end className={link}>Katalog &amp; rekomendasi</NavLink>
        <NavLink to="/bandingkan" className={link}>Bandingkan{picked.length ? ` (${picked.length})` : ''}</NavLink>
        <NavLink to="/admin" className={link}>Admin</NavLink>
      </nav>
    </header>
  )
}
