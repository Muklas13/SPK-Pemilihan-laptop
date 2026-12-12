export const RI_6 = 1.24;
export const TOL = 1e-6;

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
  weights: number[];
  lambdaMax: number;
  ci: number;
  cr: number;
  isValid: boolean;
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

export type SAWResult =
  | { status: "NO_ALTERNATIVE"; items: [] }
  | { status: "OK"; items: SAWItem[] };

const CR_LIMIT = 0.1;
const CRITERIA: readonly CriterionCode[] = ["C1", "C2", "C3", "C4", "C5", "C6"];

export function calculateAHP(pairs: PairComparisonInput[]): AHPResult {
  if (pairs.length !== 15) {
    throw new Error("AHP requires exactly 15 criterion comparisons");
  }

  const matrix: number[][] = Array.from({ length: 6 }, (_, row) =>
    Array.from({ length: 6 }, (_, column) => (row === column ? 1 : 0)),
  );
  const seen = new Set<string>();

  for (const pair of pairs) {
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
    matrix[i][j] = pair.value;
    matrix[j][i] = 1 / pair.value;
  }

  if (seen.size !== 15) {
    throw new Error("AHP requires every criterion pair exactly once");
  }

  const columnSums = CRITERIA.map((_, column) =>
    matrix.reduce((sum, row) => sum + row[column], 0),
  );
  const weights = CRITERIA.map((_, row) =>
    matrix[row].reduce((sum, value, column) => sum + value / columnSums[column], 0) / 6,
  );
  const weightedSums = matrix.map((row) =>
    row.reduce((sum, value, column) => sum + value * weights[column], 0),
  );
  const lambdaMax =
    weightedSums.reduce((sum, value, row) => sum + value / weights[row], 0) / 6;
  const ci = (lambdaMax - 6) / 5;
  const cr = ci / RI_6;
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  const isValid =
    weights.every((weight) => weight > 0) &&
    Math.abs(weightSum - 1) <= TOL &&
    cr <= CR_LIMIT;

  return { weights, lambdaMax, ci, cr, isValid };
}

export function calculateSAW(
  budget: number,
  profileActive: boolean,
  cr: number,
  weights: number[],
  laptops: LaptopAlternative[],
): SAWResult {
  if (!(budget > 0) || !profileActive || cr > CR_LIMIT) {
    throw new Error("A positive budget and an active consistent profile are required");
  }
  if (
    weights.length !== 6 ||
    weights.some((weight) => !Number.isFinite(weight) || weight <= 0)
  ) {
    throw new Error("SAW requires six finite positive criterion weights");
  }

  const eligible = laptops.flatMap((laptop) => {
    if (laptop.active !== true) return [];
    const values = CRITERIA.map((criterion) => laptop.rawValues[criterion]);
    if (
      values.some(
        (value) => typeof value !== "number" || !Number.isFinite(value) || value <= 0,
      )
    ) {
      return [];
    }
    const rawValues = Object.fromEntries(
      CRITERIA.map((criterion, index) => [criterion, values[index]]),
    ) as CriterionValues;
    return rawValues.C1 <= budget ? [{ ...laptop, rawValues }] : [];
  });

  if (eligible.length === 0) return { status: "NO_ALTERNATIVE", items: [] };

  const columns = CRITERIA.map((criterion) =>
    eligible.map((laptop) => laptop.rawValues[criterion]),
  );
  const minima = columns.map((column) => Math.min(...column));
  const maxima = columns.map((column) => Math.max(...column));

  if (minima.some((value) => !(value > 0)) || maxima.some((value) => !(value > 0))) {
    throw new Error("SAW normalization requires positive column denominators");
  }

  const items = eligible.map((laptop) => {
    const normalizedValues = Object.fromEntries(
      CRITERIA.map((criterion, index) => [
        criterion,
        index === 0
          ? minima[index] / laptop.rawValues[criterion]
          : laptop.rawValues[criterion] / maxima[index],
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
    group.sort((a, b) => a.laptopId.localeCompare(b.laptopId));
    for (const item of group) item.rank = nextRank;
    nextRank += group.length;
  }

  return { status: "OK", items: scoreGroups.flat() };
}
