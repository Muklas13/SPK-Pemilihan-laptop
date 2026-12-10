// MOCK ENGINE (Hari 1-4 saja). Port dari SADD Bab 04. Di Hari 5 perhitungan pindah ke API Saka.
import type { AhpResult, CriterionCode, Laptop, PairInput, SawItem, Values } from '../types/api'
import { CODES, CRITERIA_META } from './formatters'
const RI_6 = 1.24, TOL = 1e-6

export function calculateAHP(pairs: PairInput[]) {
  if (pairs.length !== 15) throw new Error('AHP membutuhkan tepat 15 pasangan.')
  const n = CODES.length
  const A: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j): number => (i === j ? 1 : 0)))
  for (const p of pairs) {
    if (!(p.value > 0)) throw new Error('Nilai Saaty harus positif.')
    const i = CODES.indexOf(p.criterionI), j = CODES.indexOf(p.criterionJ)
    if (i < 0 || j < 0 || i >= j) throw new Error('Pasangan tidak valid.')
    A[i][j] = p.value; A[j][i] = 1 / p.value
  }
  const colSums = Array.from({ length: n }, (_, j) => A.reduce((s, r) => s + r[j], 0))
  const wVec = Array.from({ length: n }, (_, i) => A[i].reduce((s, v, j) => s + v / colSums[j], 0) / n)
  const aw = A.map((r) => r.reduce((s, v, j) => s + v * wVec[j], 0))
  const lambdaMax = aw.reduce((s, v, i) => s + v / wVec[i], 0) / n
  const ci = (lambdaMax - n) / (n - 1)
  const cr = ci / RI_6
  const isValid = wVec.every((w) => w > 0) && Math.abs(wVec.reduce((a, b) => a + b, 0) - 1) <= TOL && cr <= 0.1
  const weights = Object.fromEntries(CODES.map((c, k) => [c, wVec[k]])) as Record<CriterionCode, number>
  return { weights, lambdaMax, ci, cr, isValid } as AhpResult
}

export function calculateSAW(budget: number, weights: Values, laptops: Laptop[]) {
  if (!(budget > 0)) throw new Error('Anggaran harus positif.')
  const eligible = laptops.filter((l) =>
    l.active && CODES.every((c) => Number.isFinite(l.values[c]) && l.values[c] > 0) && l.values.C1 <= budget)
  if (eligible.length === 0) return { status: 'NO_ALTERNATIVE' as const, items: [] as SawItem[] }
  const extrema = {} as Values
  for (const c of CODES) {
    const col = eligible.map((l) => l.values[c])
    extrema[c] = CRITERIA_META[c].attr === 'cost' ? Math.min(...col) : Math.max(...col)
    if (!(extrema[c] > 0)) throw new Error(`Penyebut tidak valid pada ${c}`)
  }
  const items: SawItem[] = eligible.map((l) => {
    const rawValues = {} as Values, normalizedValues = {} as Values
    const contributions = {} as Values
    let score = 0
    for (const c of CODES) {
      const x = l.values[c]
      rawValues[c] = x
      const r = CRITERIA_META[c].attr === 'cost' ? extrema[c] / x : x / extrema[c]
      normalizedValues[c] = r; contributions[c] = weights[c] * r; score += contributions[c]
    }
    return { laptopId: l.id, model: l.model, rawValues, normalizedValues, contributions, score, scoreDisplay: score.toFixed(4), rank: 0 }
  })
  items.sort((a, b) => (Math.abs(b.score - a.score) > TOL ? b.score - a.score : String(a.laptopId).localeCompare(String(b.laptopId))))
  let rank = 1, anchor = items[0].score
  items.forEach((it, i) => {
    if (i > 0 && Math.abs(anchor - it.score) > TOL) { rank = i + 1; anchor = it.score }
    it.rank = rank
  })
  return { status: 'OK' as const, items }
}
