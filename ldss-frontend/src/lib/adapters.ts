// Penerjemah bentuk data API Fadil (snake_case) <-> model FE. Pemetaan kriteria SELALU lewat kode C1-C6.
import type { AhpResult, Criterion, CriterionCode, Laptop, LaptopInput, LaptopSource } from '../types/api'

export interface ApiSource { kind: LaptopSource['kind']; url: string; collected_at: string }
export interface ApiLaptop {
  id: number; brand: string; model: string; sku: string
  price: number | string; ram_gb: number | string; cpu_model: string; cpu_score: number | string
  storage_type: string; storage_gb: number | string; gpu_model: string; gpu_score: number | string
  battery_wh: number | string; availability: string; active: boolean; laptop_sources?: ApiSource[]
}
export interface ApiCriterion { code: CriterionCode; name: string; attribute: 'cost' | 'benefit'; unit: string; conversion_version: string }

export const fromApiLaptop = (a: ApiLaptop): Laptop => ({
  id: a.id, brand: a.brand, model: a.model, sku: a.sku, availability: a.availability, active: a.active,
  cpuModel: a.cpu_model, storageType: a.storage_type, gpuModel: a.gpu_model,
  values: { C1: Number(a.price), C2: Number(a.ram_gb), C3: Number(a.cpu_score), C4: Number(a.storage_gb), C5: Number(a.gpu_score), C6: Number(a.battery_wh) },
  sources: (a.laptop_sources ?? []).map((s) => ({ kind: s.kind, url: s.url, collectedAt: s.collected_at })),
})

// Kolom laptops saja (tanpa sources). Dipakai untuk POST dan PUT.
export const toApiColumns = (i: LaptopInput) => ({
  brand: i.brand, model: i.model, sku: i.sku, price: i.values.C1, ram_gb: i.values.C2,
  cpu_model: i.cpuModel, cpu_score: i.values.C3, storage_type: i.storageType, storage_gb: i.values.C4,
  gpu_model: i.gpuModel, gpu_score: i.values.C5, battery_wh: i.values.C6, availability: i.availability, active: i.active,
})
export const toApiSources = (s: LaptopSource[]) => s.map((x) => ({ kind: x.kind, url: x.url, collected_at: x.collectedAt }))

export const fromApiCriterion = (c: ApiCriterion): Criterion => ({
  code: c.code, name: c.name, attribute: c.attribute, unit: c.unit, conversionVersion: c.conversion_version,
})
export const toApiCriterion = (c: Criterion) => ({ code: c.code, name: c.name, unit: c.unit, conversion_version: c.conversionVersion })

// Respons POST /api/profiles/{id}/versions: bentuk persisnya belum dikonfirmasi, jadi dibaca dengan toleran.
export function toAhpResult(raw: Record<string, any>): AhpResult { // eslint-disable-line @typescript-eslint/no-explicit-any
  const src: Record<string, any> = raw.ahp ?? raw.result ?? raw.profile ?? raw // eslint-disable-line @typescript-eslint/no-explicit-any
  const weights = src.weights ?? raw.weights
  if (!weights || src.cr === undefined) throw new Error('Format respons profil dari server belum dikenali.')
  const cr = Number(src.cr)
  return { weights, lambdaMax: Number(src.lambdaMax), ci: Number(src.ci), cr, isValid: Boolean(src.isValid ?? cr <= 0.1) }
}
