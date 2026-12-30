import type { AHPResult, SAWTrace, WeightingMethod } from '../../../ldss-backend/src/lib/decisionEngine'
export type { WeightingMethod }
export type { RecommendationSimulation } from '../../../ldss-backend/src/types/ldss'
export type CriterionCode = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6'
export type Values = Record<CriterionCode, number>
export interface LaptopSource { kind: 'spec' | 'price' | 'cpu' | 'gpu'; url: string; collectedAt: string }
export interface Laptop {
  id: string | number; brand: string; model: string; sku: string
  availability: string; active: boolean
  cpuModel: string; storageType: string; gpuModel: string
  values: Values // C1 price, C2 ram_gb, C3 cpu_score, C4 storage_gb, C5 gpu_score, C6 battery_wh
  sources: LaptopSource[]
}
export type LaptopInput = Omit<Laptop, 'id'>
export interface Criterion { code: CriterionCode; name: string; attribute: 'cost' | 'benefit'; unit: string; conversionVersion: string }
export interface Profile { id: number; name: string; versionId: number; version: number; cr: number; weightingMethod?: WeightingMethod; isValid?: boolean }
export interface PairInput { criterionI: CriterionCode; criterionJ: CriterionCode; value: number }
export interface ProfileVersion { id: number; version: number; ci: number; cr: number; active: boolean; createdAt: string; pairs?: PairInput[]; weightingMethod?: WeightingMethod }
export interface AhpResult extends Omit<AHPResult, 'weights'> { weights: Values }
export interface SawItem {
  laptopId: string | number; model?: string
  rawValues: Values; normalizedValues: Values; contributions: Values
  score: number; scoreDisplay: string; rank: number
  sources?: LaptopSource[] // dikirim API pada detail snapshot (UI-04)
}
export interface Snapshot {
  id: string; budget: number; profileName: string; profileVersion: number; conversionVersion: string
  createdAt: string; weights: Values; status: 'OK' | 'NO_ALTERNATIVE'; items: SawItem[]
  trace?: SAWTrace
}
export interface DashboardSummary { activeLaptops: number; validProfiles: number | null }
