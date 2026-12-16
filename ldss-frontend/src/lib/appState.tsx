import { createContext, useContext, useState, type ReactNode } from 'react'
import { MAX_COMPARE } from './formatters'
// State bersama: laptop yang dipilih untuk dibandingkan (UI-05), maksimal MAX_COMPARE.
interface Ctx { picked: string[]; toggle: (id: string) => void; clear: () => void; isFull: boolean }
const C = createContext<Ctx>({ picked: [], toggle: () => {}, clear: () => {}, isFull: false })
export const useCompare = () => useContext(C)
export function AppStateProvider({ children }: { children: ReactNode }) {
  const [picked, setPicked] = useState<string[]>([])
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= MAX_COMPARE ? p : [...p, id]))
  return <C.Provider value={{ picked, toggle, clear: () => setPicked([]), isFull: picked.length >= MAX_COMPARE }}>{children}</C.Provider>
}
