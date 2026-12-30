import {
  calculateAHP as calculate,
  calculateSAW,
  criterionValues,
} from '../../../ldss-backend/src/lib/decisionEngine'
import mock from '../data/mockLdss.json'
import verifiedCsv from '../../../ldss-backend/tests/fixtures/laptops_23_verified.csv?raw'
import type { AhpResult, Criterion, Laptop, LaptopSource, PairInput, Profile, ProfileVersion, RecommendationSimulation, Snapshot, WeightingMethod } from '../types/api'

type MockProfileVersion = ProfileVersion & { pairs: PairInput[]; weightingMethod: WeightingMethod }

export function calculateAHP(pairs: PairInput[], method: WeightingMethod): AhpResult {
  const result = calculate(pairs, method)
  return { ...result, weights: criterionValues(result.weights) }
}

const pairs = mock.profile.pairs as PairInput[]
const weightingMethod = 'COLUMN_MEAN'
const initial = calculateAHP(pairs, weightingMethod)
// The verified fixture is unquoted and is checked for byte equality with the source by the oracle.
const [header, ...rows] = verifiedCsv.trim().split(/\r?\n/)
const fields = header.split(',')
const laptops: Laptop[] = rows.map((line) => {
  const row = Object.fromEntries(line.split(',').map((value, index) => [fields[index], value]))
  const kinds: LaptopSource['kind'][] = ['spec', 'price', 'cpu', 'gpu']
  return {
    id: row.sku, brand: row.brand, model: row.model, sku: row.sku, active: row.active === 'true',
    availability: row.availability, cpuModel: row.cpu_model, storageType: row.storage_type, gpuModel: row.gpu_model,
    values: {
      C1: Number(row.price), C2: Number(row.ram_gb), C3: Number(row.cpu_score),
      C4: Number(row.storage_gb), C5: Number(row.gpu_score), C6: Number(row.battery_wh),
    },
    sources: kinds.flatMap((kind) => /^https?:\/\//i.test(row[kind + '_url'])
      ? [{ kind, url: row[kind + '_url'], collectedAt: row.collected_at }] : []),
  }
})
export const mockState = {
  laptops,
  criteria: mock.criteria as Criterion[],
  profile: { id: mock.profile.id, name: 'Mahasiswa Informatika (Column Mean)' },
  versions: [{
    id: 1, version: 1, ci: initial.ci, cr: initial.cr, active: true,
    createdAt: '2026-12-08', pairs, weightingMethod,
  }] as MockProfileVersion[],
}

export function activeVersion() {
  return mockState.versions.find((version) => version.active)!
}

export function activeProfile(): Profile {
  const version = activeVersion()
  return { ...mockState.profile, versionId: version.id, version: version.version, cr: version.cr, weightingMethod: version.weightingMethod }
}

const demoAhp = calculate(pairs, 'GEOMETRIC_MEAN')
const demoProfile: Profile = {
  id: -1, name: 'Mahasiswa Informatika (Geometric Mean)', versionId: 1, version: 1,
  cr: demoAhp.cr, weightingMethod: 'GEOMETRIC_MEAN', isValid: demoAhp.isValid,
}
export const simulationProfiles = () => [activeProfile(), demoProfile]

function evaluate(budget: number, profile: Profile, result: ReturnType<typeof calculate>, includeInactive: boolean) {
  const candidates = includeInactive ? mockState.laptops : mockState.laptops.filter((laptop) => laptop.active)
  const decision = calculateSAW(budget, true, result.cr, result.weights, candidates.map((laptop) => ({
    laptopId: String(laptop.id), model: laptop.model, active: laptop.active, rawValues: laptop.values,
  })), {
    id: profile.id, versionId: profile.versionId, version: profile.version,
    weightingMethod: result.weightingMethod,
  })
  const laptopsById = new Map(mockState.laptops.map((laptop) => [String(laptop.id), laptop]))
  return {
    ...decision,
    items: decision.items.map((item) => {
      const laptop = laptopsById.get(item.laptopId)!
      return { ...item, laptopId: laptop.id, sources: laptop.sources }
    }),
    budget, profileName: profile.name, profileVersion: profile.version,
    conversionVersion: 'v1.0', createdAt: new Date().toISOString(), weights: criterionValues(result.weights),
  }
}

export function recommend(budget: number): Snapshot {
  const version = activeVersion()
  return {
    ...evaluate(budget, activeProfile(), calculate(version.pairs, version.weightingMethod), false),
    id: crypto.randomUUID(),
  }
}

export function simulate(budget: number, profileId: number, versionId: number): RecommendationSimulation {
  const profile = simulationProfiles().find((entry) => entry.id === profileId && entry.versionId === versionId)
  if (!profile) throw new Error('Versi profil berubah. Muat ulang profil sebelum menghitung.')
  const version = activeVersion()
  const result = profileId === demoProfile.id ? demoAhp : calculate(version.pairs, version.weightingMethod)
  return { ...evaluate(budget, profile, result, true), source: 'FIXTURE', ahp: { ...result, weights: criterionValues(result.weights) } }
}
