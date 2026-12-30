export const RI_6 = 1.24;
export const TOL = 1e-6;
export const CR_LIMIT = 0.1;

export type WeightingMethod = "COLUMN_MEAN" | "GEOMETRIC_MEAN";

export type CriterionCode = "C1" | "C2" | "C3" | "C4" | "C5" | "C6";

export interface PairComparisonInput {
  criterionI: CriterionCode;
  criterionJ: CriterionCode;
  value: number;
}

export type CriterionValues = Record<CriterionCode, number>;

export interface LaptopAlternative {
  laptopId: string;
  model: string;
  active: boolean;
  rawValues: Partial<Record<CriterionCode, number | null>>;
}

export interface AHPResult {
  weightingMethod: WeightingMethod;
  weights: number[];
  lambdaMax: number;
  ci: number;
  cr: number;
  isValid: boolean;
  trace: AHPTrace;
}

export interface AHPTrace {
  criteria: readonly CriterionCode[];
  matrix: number[][];
  weighting:
    | { method: "COLUMN_MEAN"; columnSums: number[]; normalizedMatrix: number[][] }
    | { method: "GEOMETRIC_MEAN"; rowProducts: (number | null)[]; geometricMeans: number[]; geometricMeanSum: number };
  weightSum: number;
  weightedSums: number[];
  consistencyVector: number[];
  ri: number;
  crLimit: number;
}

export interface SAWItem {
  laptopId: string;
  model: string;
  rawValues: CriterionValues;
  normalizedValues: CriterionValues;
  contributions: CriterionValues;
  score: number;
  scoreDisplay: string;
  rank: number;
}

export type SAWResult = (
  | { status: "NO_ALTERNATIVE"; items: [] }
  | { status: "OK"; items: SAWItem[] }
) & { trace: SAWTrace };

export interface SAWProfileIdentity {
  id: number;
  versionId: number;
  version: number;
  weightingMethod: WeightingMethod;
}

export type SAWEligibility =
  | { status: "ELIGIBLE" | "INACTIVE" | "OVER_BUDGET" }
  | { status: "INVALID_VALUES"; invalidCriteria: CriterionCode[] };

export interface SAWTrace {
  budget: number;
  profile: {
    identity?: SAWProfileIdentity;
    active: boolean;
    cr: number;
    weights: CriterionValues;
  };
  alternatives: {
    laptopId: string;
    model: string;
    active: boolean;
    rawValues: Record<CriterionCode, number | null>;
    eligibility: SAWEligibility;
  }[];
  criteria: {
    code: CriterionCode;
    attribute: "cost" | "benefit";
    min: number | null;
    max: number | null;
  }[];
  ranking: {
    policy: "COMPETITION";
    tolerance: number;
    ties: { rank: number; anchorScore: number; laptopIds: string[] }[];
  };
}

const CRITERIA = ["C1", "C2", "C3", "C4", "C5", "C6"] as const;

export function calculateAHP(
  pairs: PairComparisonInput[],
  weightingMethod: WeightingMethod = "COLUMN_MEAN",
): AHPResult {
  const size = CRITERIA.length;
  if (pairs.length !== size * (size - 1) / 2) {
    throw new Error("AHP requires exactly 15 criterion comparisons");
  }
  if (weightingMethod !== "COLUMN_MEAN" && weightingMethod !== "GEOMETRIC_MEAN") {
    throw new Error("Unknown AHP weighting method");
  }

  const matrix: number[][] = Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, column) => (row === column ? 1 : 0)),
  );
  const seen = new Set<string>();

  for (const pair of pairs) {
    if (!pair || typeof pair !== "object") {
      throw new Error("Invalid AHP comparison");
    }
    const i = CRITERIA.indexOf(pair.criterionI);
    const j = CRITERIA.indexOf(pair.criterionJ);
    if (i < 0 || j < 0 || i >= j || !Number.isFinite(pair.value) || pair.value <= 0) {
      throw new Error("Each AHP comparison must be unique, ordered, and greater than zero");
    }

    const key = `${pair.criterionI}-${pair.criterionJ}`;
    if (seen.has(key)) {
      throw new Error("AHP criterion comparisons must be unique");
    }
    seen.add(key);
    const reciprocal = 1 / pair.value;
    if (!isPositiveFinite(reciprocal)) {
      throw new Error("AHP reciprocal must be finite and positive");
    }
    matrix[i][j] = pair.value;
    matrix[j][i] = reciprocal;
  }

  let weights: number[];
  let weighting: AHPTrace["weighting"];
  if (weightingMethod === "GEOMETRIC_MEAN") {
    // Log-space evaluation of the nth root of the row product.
    const geometricMeans = matrix.map((row) => Math.exp(
      row.reduce((sum, value) => sum + Math.log(value), 0) / size,
    ));
    const geometricMeanSum = geometricMeans.reduce((sum, value) => sum + value, 0);
    weights = geometricMeans.map((mean) => mean / geometricMeanSum);
    const rowProducts = matrix.map((row) => {
      const product = row.reduce((total, value) => total * value, 1);
      return isPositiveFinite(product) ? product : null;
    });
    weighting = { method: weightingMethod, rowProducts, geometricMeans, geometricMeanSum };
  } else {
    const columnSums = CRITERIA.map((_, column) =>
      matrix.reduce((sum, row) => sum + row[column], 0),
    );
    if (!columnSums.every(isPositiveFinite)) {
      throw new Error("AHP column sums must be finite and positive");
    }
    const normalizedMatrix = matrix.map((row) =>
      row.map((value, column) => value / columnSums[column]),
    );
    weights = normalizedMatrix.map((row) => row.reduce((sum, value) => sum + value, 0) / size);
    weighting = { method: weightingMethod, columnSums, normalizedMatrix };
  }

  const weightedSums = matrix.map((row) =>
    row.reduce((sum, value, column) => sum + value * weights[column], 0),
  );
  const consistencyVector = weightedSums.map((value, row) => value / weights[row]);
  const lambdaMax = consistencyVector.reduce((sum, value) => sum + value, 0) / size;
  const rawCi = (lambdaMax - size) / (size - 1);
  const ci = weightingMethod === "GEOMETRIC_MEAN" ? Math.max(0, rawCi) : rawCi;
  const cr = ci / RI_6;
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  if (!weights.every(isPositiveFinite) || !Number.isFinite(lambdaMax)) {
    throw new Error("AHP must produce finite positive weights and a finite consistency estimate");
  }
  const isValid = Math.abs(weightSum - 1) <= TOL && cr <= CR_LIMIT;

  return {
    weightingMethod, weights, lambdaMax, ci, cr, isValid,
    trace: {
      criteria: [...CRITERIA], matrix, weighting, weightSum,
      weightedSums, consistencyVector, ri: RI_6, crLimit: CR_LIMIT,
    },
  };
}

function isPositiveFinite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

export function isValidSAWWeights(weights: readonly number[]): boolean {
  return weights.length === CRITERIA.length && Array.from(weights).every(isPositiveFinite) &&
    Math.abs(weights.reduce((sum, weight) => sum + weight, 0) - 1) <= TOL;
}

export function criterionValues(weights: readonly number[]): CriterionValues {
  const [C1, C2, C3, C4, C5, C6] = weights;
  return { C1, C2, C3, C4, C5, C6 };
}

export function calculateSAW(
  budget: number,
  profileActive: boolean,
  cr: number,
  weights: number[],
  laptops: LaptopAlternative[],
  identity?: SAWProfileIdentity,
): SAWResult {
  if (!isPositiveFinite(budget) || profileActive !== true || !Number.isFinite(cr) ||
      cr < -TOL || cr > CR_LIMIT) {
    throw new Error("A positive budget and an active consistent profile are required");
  }
  if (!isValidSAWWeights(weights)) {
    throw new Error("SAW requires six finite positive criterion weights summing to one");
  }

  const trace: SAWTrace = {
    budget,
    profile: { identity, active: profileActive, cr, weights: criterionValues(weights) },
    alternatives: [],
    criteria: CRITERIA.map((code) => ({
      code, attribute: code === "C1" ? "cost" : "benefit", min: null, max: null,
    })),
    ranking: { policy: "COMPETITION", tolerance: TOL, ties: [] },
  };
  const eligible: { laptopId: string; model: string; rawValues: CriterionValues }[] = [];
  for (const { laptopId, model, active, rawValues: values } of laptops) {
    const rawValues = Object.fromEntries(
      CRITERIA.map((code) => [code, Number.isFinite(values[code]) ? values[code] : null]),
    ) as Record<CriterionCode, number | null>;
    const invalidCriteria = CRITERIA.filter((code) => !isPositiveFinite(rawValues[code]));
    let eligibility: SAWEligibility;
    if (active !== true) {
      eligibility = { status: "INACTIVE" };
    } else if (invalidCriteria.length > 0) {
      eligibility = { status: "INVALID_VALUES", invalidCriteria };
    } else if (rawValues.C1! > budget) {
      eligibility = { status: "OVER_BUDGET" };
    } else {
      eligibility = { status: "ELIGIBLE" };
      eligible.push({ laptopId, model, rawValues: rawValues as CriterionValues });
      for (const criterion of trace.criteria) {
        const value = rawValues[criterion.code]!;
        criterion.min = Math.min(criterion.min ?? value, value);
        criterion.max = Math.max(criterion.max ?? value, value);
      }
    }
    trace.alternatives.push({ laptopId, model, active, rawValues, eligibility });
  }
  if (eligible.length === 0) return { status: "NO_ALTERNATIVE", items: [], trace };

  const items = eligible.map((laptop) => {
    const normalizedValues = Object.fromEntries(
      trace.criteria.map(({ code, attribute, min, max }) => [
        code,
        attribute === "cost"
          ? min! / laptop.rawValues[code]
          : laptop.rawValues[code] / max!,
      ]),
    ) as CriterionValues;
    const contributions = Object.fromEntries(
      CRITERIA.map((criterion, index) => [
        criterion,
        weights[index] * normalizedValues[criterion],
      ]),
    ) as CriterionValues;
    const score = CRITERIA.reduce(
      (sum, criterion) => sum + contributions[criterion],
      0,
    );

    return {
      laptopId: laptop.laptopId,
      model: laptop.model,
      rawValues: laptop.rawValues,
      normalizedValues,
      contributions,
      score,
      scoreDisplay: score.toFixed(4),
      rank: 0,
    };
  });

  items.sort((a, b) => b.score - a.score);
  const scoreGroups: typeof items[] = [];
  for (const item of items) {
    const currentGroup = scoreGroups[scoreGroups.length - 1];
    if (!currentGroup || Math.abs(currentGroup[0].score - item.score) > TOL) {
      scoreGroups.push([item]);
    } else {
      currentGroup.push(item);
    }
  }

  let nextRank = 1;
  for (const group of scoreGroups) {
    const anchorScore = group[0].score;
    group.sort((a, b) => a.laptopId.localeCompare(b.laptopId));
    for (const item of group) item.rank = nextRank;
    if (group.length > 1) {
      trace.ranking.ties.push({ rank: nextRank, anchorScore, laptopIds: group.map((item) => item.laptopId) });
    }
    nextRank += group.length;
  }

  return { status: "OK", items: scoreGroups.flat(), trace };
}
