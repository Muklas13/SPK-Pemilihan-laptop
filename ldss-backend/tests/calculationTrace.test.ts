import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  calculateAHP,
  calculateSAW,
  type CriterionCode,
  type LaptopAlternative,
  type PairComparisonInput,
} from "../src/lib/decisionEngine";
import { AUDIT_AHP_PAIRS } from "./fixtureJournal12";
import reference from "./fixtures/referenceExpected.json";

const CRITERIA = ["C1", "C2", "C3", "C4", "C5", "C6"] as const;
const WEIGHTS = [0.3, 0.2, 0.15, 0.1, 0.15, 0.1];

function expectVector(actual: readonly number[], expected: readonly number[]) {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((value, index) => expect(value).toBeCloseTo(expected[index], 11));
}

describe("AHP structured trace", () => {
  it("returns the GM, normalized priorities and consistency steps from the independent oracle", () => {
    const expected = reference.methods.GEOMETRIC_MEAN.ahp;
    const result = calculateAHP(AUDIT_AHP_PAIRS, "GEOMETRIC_MEAN");
    const trace = result.trace;
    expect(result).toMatchObject({ weightingMethod: "GEOMETRIC_MEAN", isValid: true });
    expect(trace.criteria).toEqual(CRITERIA);
    expect(trace.matrix.map((row, i) => row[i])).toEqual([1, 1, 1, 1, 1, 1]);
    for (const pair of AUDIT_AHP_PAIRS) {
      const i = CRITERIA.indexOf(pair.criterionI);
      const j = CRITERIA.indexOf(pair.criterionJ);
      expect(trace.matrix[i][j]).toBe(pair.value);
      expect(trace.matrix[j][i] * trace.matrix[i][j]).toBeCloseTo(1, 14);
    }
    expect(trace.weighting.method).toBe("GEOMETRIC_MEAN");
    if (trace.weighting.method !== "GEOMETRIC_MEAN") throw new Error("Missing GM trace");
    expectVector(trace.weighting.geometricMeans, expected.geometricMeans);
    expect(trace.weighting.geometricMeanSum).toBeCloseTo(expected.geometricMeanSum, 11);
    expectVector(result.weights, expected.weights);
    expect(trace.weightSum).toBeCloseTo(1, 14);
    expectVector(trace.weightedSums, expected.weightedSums);
    expectVector(trace.consistencyVector, expected.consistencyVector);
    expect(result.lambdaMax).toBeCloseTo(expected.lambdaMax, 11);
    expect(result.ci).toBeCloseTo(expected.ci, 11);
    expect(trace.ri).toBe(1.24);
    expect(trace.crLimit).toBe(0.10);
    expect(result.cr).toBeCloseTo(expected.cr, 11);
  });

  it("preserves default Column Mean and exposes the historical normalization steps", () => {
    const result = calculateAHP(AUDIT_AHP_PAIRS);
    const trace = result.trace.weighting;
    expect(trace.method).toBe("COLUMN_MEAN");
    if (trace.method !== "COLUMN_MEAN") throw new Error("Missing Column Mean trace");
    expectVector(result.weights, reference.methods.COLUMN_MEAN.ahp.weights);
    expect(result.cr).toBeCloseTo(reference.methods.COLUMN_MEAN.ahp.cr, 11);
    expect(trace.columnSums[0]).toBeCloseTo(11, 14);
    expect(trace.normalizedMatrix[1][0]).toBeCloseTo(3 / 11, 14);
  });

  it("recovers an exactly consistent priority ratio of 6:5:4:3:2:1", () => {
    const priorities: Record<CriterionCode, number> = { C1: 6, C2: 5, C3: 4, C4: 3, C5: 2, C6: 1 };
    const pairs = AUDIT_AHP_PAIRS.map(({ criterionI, criterionJ }) => ({
      criterionI, criterionJ, value: priorities[criterionI] / priorities[criterionJ],
    }));
    const result = calculateAHP(pairs, "GEOMETRIC_MEAN");
    expectVector(result.weights, Object.values(priorities).map((n) => n / 21));
    expectVector(result.trace.consistencyVector, [6, 6, 6, 6, 6, 6]);
    expect(result.lambdaMax).toBeCloseTo(6, 14);
    expect(result.ci).toBeCloseTo(0, 14);
    expect(result.cr).toBeCloseTo(0, 14);
    expect(result.isValid).toBe(true);
  });

  it("retains the trace for an inconsistent reciprocal cycle", () => {
    const cycle = new Map([["C1:C2", 9], ["C2:C3", 9], ["C1:C3", 1 / 9]]);
    const pairs = AUDIT_AHP_PAIRS.map((p) => ({
      ...p, value: cycle.get(`${p.criterionI}:${p.criterionJ}`) ?? 1,
    }));
    const result = calculateAHP(pairs, "GEOMETRIC_MEAN");
    expectVector(result.weights, Array(6).fill(1 / 6));
    expect(result.lambdaMax).toBeCloseTo(86 / 9, 13);
    expect(result.ci).toBeCloseTo(32 / 45, 13);
    expect(result.cr).toBeCloseTo((32 / 45) / 1.24, 13);
    expect(result.isValid).toBe(false);
  });

  it("rejects invalid upper triangles and unrepresentable reciprocals", () => {
    const first = AUDIT_AHP_PAIRS[0];
    const invalid: PairComparisonInput[] = [
      { ...first, criterionI: "C2", criterionJ: "C1" },
      { ...first, criterionJ: "C1" },
      AUDIT_AHP_PAIRS[1],
      { ...first, value: 0 },
      { ...first, value: Number.NaN },
      { ...first, value: Number.MIN_VALUE },
    ];
    for (const pair of invalid) {
      expect(() => calculateAHP([pair, ...AUDIT_AHP_PAIRS.slice(1)], "GEOMETRIC_MEAN")).toThrow();
    }
  });
});

function laptop(laptopId: string, rawValues: LaptopAlternative["rawValues"], active = true): LaptopAlternative {
  return { laptopId, model: laptopId, rawValues, active };
}

describe("SAW structured trace", () => {
  const rawA = { C1: 80, C2: 8, C3: 150, C4: 256, C5: 40, C6: 45 };
  const rawB = { C1: 100, C2: 16, C3: 300, C4: 512, C5: 80, C6: 60 };
  const identity = { id: 1, versionId: 2, version: 3, weightingMethod: "GEOMETRIC_MEAN" } as const;

  it("filters before forming X and extrema, then produces exact R, Y, V and rankings", () => {
    const result = calculateSAW(100, true, 0.1, WEIGHTS, [
      laptop("A", rawA), laptop("B", rawB), laptop("expensive", { ...rawB, C1: 101, C2: 2_000 }),
      laptop("inactive", { ...rawB, C1: 1, C6: 500 }, false),
      laptop("invalid", { ...rawA, C2: 0, C4: Number.POSITIVE_INFINITY }),
    ], identity);
    expect(result.trace.profile).toEqual({
      identity, active: true, cr: 0.1, weights: { C1: 0.3, C2: 0.2, C3: 0.15, C4: 0.1, C5: 0.15, C6: 0.1 },
    });
    expect(result.trace.budget).toBe(100);
    expect(result.trace.alternatives.map(({ eligibility }) => eligibility)).toEqual([
      { status: "ELIGIBLE" }, { status: "ELIGIBLE" }, { status: "OVER_BUDGET" },
      { status: "INACTIVE" }, { status: "INVALID_VALUES", invalidCriteria: ["C2", "C4"] },
    ]);
    expect(result.trace.alternatives[4].rawValues.C4).toBeNull();
    expect(result.trace.criteria.map(({ min, max }) => [min, max])).toEqual([
      [80, 100], [8, 16], [150, 300], [256, 512], [40, 80], [45, 60],
    ]);
    expect(result.trace.criteria.map(({ attribute }) => attribute)).toEqual([
      "cost", "benefit", "benefit", "benefit", "benefit", "benefit",
    ]);
    expect(result.items.map(({ laptopId, rank }) => [laptopId, rank])).toEqual([["B", 1], ["A", 2]]);
    const [b, a] = result.items;
    expect(a.rawValues).toEqual(rawA);
    expect(b.rawValues).toEqual(rawB);
    expectVector(Object.values(a.normalizedValues), [1, 0.5, 0.5, 0.5, 0.5, 0.75]);
    expectVector(Object.values(b.normalizedValues), [0.8, 1, 1, 1, 1, 1]);
    expectVector(Object.values(a.contributions), [0.3, 0.1, 0.075, 0.05, 0.075, 0.075]);
    expectVector(Object.values(b.contributions), [0.24, 0.2, 0.15, 0.1, 0.15, 0.1]);
    expect(a.score).toBeCloseTo(0.675, 14);
    expect(b.score).toBeCloseTo(0.94, 14);
  });

  it("groups by the highest score in the tie group and applies competition ranking", () => {
    const result = calculateSAW(101, true, 0, WEIGHTS, [
      laptop("B-next", { ...rawB, C1: 100.0006 }),
      laptop("Z-anchor", rawB),
      laptop("A-close", { ...rawB, C1: 100.0003 }),
    ]);
    expect(result.items.map(({ laptopId, rank }) => [laptopId, rank])).toEqual([
      ["A-close", 1], ["Z-anchor", 1], ["B-next", 3],
    ]);
    expect(result.trace.ranking).toEqual({
      policy: "COMPETITION", tolerance: 1e-6,
      ties: [{ rank: 1, anchorScore: expect.closeTo(1, 14), laptopIds: ["A-close", "Z-anchor"] }],
    });
  });

  it("returns exclusions and null extrema when no denominator exists", () => {
    const result = calculateSAW(79, true, 0, WEIGHTS, [laptop("A", rawA)]);
    expect(result).toMatchObject({ status: "NO_ALTERNATIVE", items: [] });
    expect(result.trace.criteria.every(({ min, max }) => min === null && max === null)).toBe(true);
    expect(result.trace.alternatives[0].eligibility.status).toBe("OVER_BUDGET");
  });

  it("rejects non-finite inputs, inactive profiles and invalid weight vectors", () => {
    expect(() => calculateSAW(Infinity, true, 0, WEIGHTS, [])).toThrow();
    expect(() => calculateSAW(100, true, NaN, WEIGHTS, [])).toThrow();
    expect(() => calculateSAW(100, true, 0.100001, WEIGHTS, [])).toThrow();
    expect(() => calculateSAW(100, false, 0, WEIGHTS, [])).toThrow();
    for (const weights of [[...WEIGHTS.slice(0, 5), NaN], [1, 1, 1, 1, 1, 1], WEIGHTS.slice(1)]) {
      expect(() => calculateSAW(100, true, 0, weights, [])).toThrow(/weights/);
    }
  });
});

function operationalLaptops(): LaptopAlternative[] {
  // The source CSV is byte-identical to the reference and contains no quoted fields.
  const csv = readFileSync(new URL("./fixtures/laptops_23_verified.csv", import.meta.url), "utf8");
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  const names = header.split(",");
  return lines.map((line) => {
    const record = Object.fromEntries(line.split(",").map((value, index) => [names[index], value]));
    return {
      laptopId: record.sku, model: record.model, active: record.active === "true",
      rawValues: {
        C1: Number(record.price), C2: Number(record.ram_gb), C3: Number(record.cpu_score),
        C4: Number(record.storage_gb), C5: Number(record.gpu_score), C6: Number(record.battery_wh),
      },
    };
  });
}

describe("hybrid ranking on the 23 reference laptops", () => {
  it.each(["COLUMN_MEAN", "GEOMETRIC_MEAN"] as const)("%s matches the independent ranking", (method) => {
    const laptops = operationalLaptops();
    expect(laptops).toHaveLength(23);
    expect(new Set(laptops.map(({ laptopId }) => laptopId)).size).toBe(23);
    const ahp = calculateAHP(AUDIT_AHP_PAIRS, method);
    const result = calculateSAW(reference.budget, true, ahp.cr, ahp.weights, laptops);
    const expected = reference.methods[method];
    expect(result.trace.alternatives).toHaveLength(reference.count);
    expect(result.trace.alternatives.filter(({ eligibility }) => eligibility.status === "ELIGIBLE")).toHaveLength(16);
    expect(result.items.map(({ laptopId }) => laptopId)).toEqual(expected.ranking.map(([sku]) => sku));
    expect(result.items.map(({ rank }) => rank)).toEqual(expected.ranking.map((_, row) => row + 1));
    expectVector(result.items.map(({ score }) => score), expected.ranking.map(([, score]) => Number(score)));
    expect(result.trace.criteria.map(({ min }) => min)).toEqual(reference.minimums);
    expect(result.trace.criteria.map(({ max }) => max)).toEqual(reference.maximums);

    const item = result.items.find(({ laptopId }) => laptopId === expected.firstEligibleRow.sku)!;
    expectVector(Object.values(item.rawValues), expected.firstEligibleRow.x);
    expectVector(Object.values(item.normalizedValues), expected.firstEligibleRow.r);
    expectVector(Object.values(item.contributions), expected.firstEligibleRow.y);
  });
});
