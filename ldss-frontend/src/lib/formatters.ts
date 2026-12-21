import type { CriterionCode, Laptop } from '../types/api'
export const CODES: CriterionCode[] = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6']
export const CRITERIA_META: Record<CriterionCode, { name: string; attr: 'cost' | 'benefit'; unit: string }> = {
  C1: { name: 'Harga', attr: 'cost', unit: 'Rp' }, C2: { name: 'RAM', attr: 'benefit', unit: 'GB' },
  C3: { name: 'Prosesor', attr: 'benefit', unit: 'CPU Mark' }, C4: { name: 'Storage', attr: 'benefit', unit: 'GB SSD' },
  C5: { name: 'GPU', attr: 'benefit', unit: 'G3D Mark' }, C6: { name: 'Baterai', attr: 'benefit', unit: 'Wh' },
}
export const rupiah = (n: number) => 'Rp' + Math.round(n).toLocaleString('id-ID')
export const score4 = (n: number) => n.toFixed(4)
export const cell = (c: CriterionCode, v: number) => (c === 'C1' ? rupiah(v) : String(v))
export const laptopName = (l: { brand: string; model: string }) =>
  l.model.toLowerCase().startsWith(l.brand.toLowerCase()) ? l.model : `${l.brand} ${l.model}`
export const stripBrand = (l: { brand: string; model: string }) =>
  l.model.toLowerCase().startsWith(l.brand.toLowerCase()) ? l.model.slice(l.brand.length).trim() : l.model
export const SOURCE_LABEL = { spec: 'Spesifikasi', price: 'Harga', cpu: 'CPU Mark', gpu: 'G3D Mark' } as const
const real = (s: string) => !!s && s !== '-'
export const specSummary = (l: Laptop) => [
  `${l.values.C2} GB RAM`,
  real(l.cpuModel) ? l.cpuModel : `CPU ${l.values.C3}`,
  real(l.gpuModel) ? l.gpuModel : `GPU ${l.values.C5}`,
  real(l.storageType) ? `${l.storageType} ${l.values.C4} GB` : `SSD ${l.values.C4}`,
  `${l.values.C6} Wh`,
].join(' · ')
export const tanggalPendek = (iso?: string) => {
  const d = iso ? new Date(iso) : null
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—'
}
export const MAX_COMPARE = 4
// Stempel waktu dari database (mis. 2026-12-20T06:05:17.121153, tanpa zona) dianggap UTC, ditampilkan dalam WIB.
export const tanggalWaktu = (iso?: string) => {
  if (!iso) return '—'
  if (!iso.includes('T')) return tanggalPendek(iso) // hanya tanggal
  let s = iso.replace(/(\.\d{3})\d+/, '$1') // potong pecahan detik berlebih agar aman di Safari
  if (!/(Z|[+-]\d{2}:?\d{2})$/.test(s)) s += 'Z'
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }) + ' WIB'
}
