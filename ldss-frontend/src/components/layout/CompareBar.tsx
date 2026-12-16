import { Link, useLocation } from 'react-router-dom'
import { useCompare } from '../../lib/appState'
import { MAX_COMPARE } from '../../lib/formatters'

// Bar melayang: muncul saat ada laptop yang dipilih untuk dibandingkan.
export default function CompareBar() {
  const { picked, clear, isFull } = useCompare()
  const { pathname } = useLocation()
  if (picked.length === 0 || pathname === '/bandingkan') return null
  return (
    <div role="region" aria-label="Laptop yang dipilih untuk dibandingkan"
      className="glass fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[calc(100%-1.5rem)] max-w-xl px-5 py-3 flex flex-wrap items-center gap-3">
      <span className="text-sm"><strong>{picked.length}</strong> laptop dipilih <span className="text-mist/60">(maks. {MAX_COMPARE}{isFull ? ', penuh' : ''})</span></span>
      <button className="neu ml-auto" style={{ padding: '.4rem .9rem' }} onClick={clear}>Kosongkan</button>
      {picked.length >= 2
        ? <Link to="/bandingkan" className="neu neu-amber" style={{ padding: '.4rem 1rem' }}>Bandingkan {picked.length} laptop</Link>
        : <span className="text-sm text-amber">Pilih 1 laptop lagi</span>}
    </div>
  )
}
