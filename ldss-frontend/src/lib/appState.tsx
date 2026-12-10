import { createContext, useContext, useState, type ReactNode } from 'react'
// State bersama: pilihan laptop untuk perbandingan (UI-05). Hasil rekomendasi dibaca lewat snapshotId di URL.
interface Ctx { picked: string[]; toggle: (id: string) => void }
const C = createContext<Ctx>({ picked: [], toggle: () => {} })
export const useCompare = () => useContext(C)
export function AppStateProvider({ children }: { children: ReactNode }) {
  const [picked, setPicked] = useState<string[]>([])
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  return <C.Provider value={{ picked, toggle }}>{children}</C.Provider>
}
