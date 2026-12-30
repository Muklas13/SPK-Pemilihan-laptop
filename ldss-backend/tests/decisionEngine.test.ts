import { describe, expect, it } from "vitest";
import {
  calculateAHP,
  calculateSAW,
  type CriterionCode,
  type LaptopAlternative,
} from "../src/lib/decisionEngine";
import { AUDIT_AHP_PAIRS, FIXTURE_LAPTOPS_12 } from "./fixtureJournal12";

const ahp = calculateAHP(AUDIT_AHP_PAIRS);

function runSAW(budget: number, laptops = FIXTURE_LAPTOPS_12) {
  return calculateSAW(budget, true, ahp.cr, ahp.weights, laptops);
}

describe("Hybrid AHP-SAW decision engine", () => {
  it("T01: calculates the journal AHP weights and consistency", () => {
    expect(ahp.isValid).toBe(true);
    expect(ahp.cr).toBeCloseTo(0.01663872, 6);
    [
      0.10706957,
      0.28297772,
      0.29812924,
      0.06604281,
      0.16712017,
      0.07866048,
    ].forEach((weight, index) => expect(ahp.weights[index]).toBeCloseTo(weight, 6));
  });

  it("T02: marks inconsistent comparisons invalid and rejects inactive or inconsistent profiles", () => {
    const inconsistentPairs = AUDIT_AHP_PAIRS.map((pair) =>
      pair.criterionI === "C1" && pair.criterionJ === "C2"
        ? { ...pair, value: 9 }
        : pair,
    );
    const inconsistent = calculateAHP(inconsistentPairs);
    expect(inconsistent.cr).toBeGreaterThan(0.1);
    expect(inconsistent.isValid).toBe(false);
    expect(() => calculateSAW(12000000, false, ahp.cr, ahp.weights, FIXTURE_LAPTOPS_12)).toThrow();
    expect(() =>
      calculateSAW(12000000, true, inconsistent.cr, ahp.weights, FIXTURE_LAPTOPS_12),
    ).toThrow();
  });

  it("T03: ranks all twelve alternatives at the 12,000,000 budget", () => {
    const result = runSAW(12000000);
    expect(result.status).toBe("OK");
    if (result.status !== "OK") return;
    expect(result.items).toHaveLength(12);
    expect(result.items[0].laptopId).toBe("A11");
    expect(result.items[0].score).toBeCloseTo(0.85166342, 6);
    expect(result.items[1].laptopId).toBe("A12");
    expect(result.items[1].score).toBeCloseTo(0.8089122, 6);
  });

  it("T04: filters to seven alternatives and ranks A3 first at the 10,000,000 budget", () => {
    const result = runSAW(10000000);
    expect(result.status).toBe("OK");
    if (result.status !== "OK") return;
    expect(result.items).toHaveLength(7);
    expect(result.items[0].laptopId).toBe("A3");
    expect(result.items[0].score).toBeCloseTo(0.87313088, 6);
  });

  it("T05: returns no alternatives below the least eligible price", () => {
    expect(runSAW(8000000)).toMatchObject({ status: "NO_ALTERNATIVE", items: [] });
  });

  it("T06: gives the only eligible alternative a perfect score", () => {
    const result = runSAW(8099000);
    expect(result.status).toBe("OK");
    if (result.status !== "OK") return;
    expect(result.items.map((item) => item.laptopId)).toEqual(["A9"]);
    expect(result.items[0].score).toBeCloseTo(1, 6);
    expect(result.items[0].scoreDisplay).toBe("1.0000");
  });

  it("T07: applies stable tie ranking and rejects invalid values and budgets", () => {
    const best = FIXTURE_LAPTOPS_12[0];
    const tie: LaptopAlternative[] = [
      { ...best, laptopId: "A2" },
      { ...best, laptopId: "A1" },
      { ...best, laptopId: "A3", rawValues: { ...best.rawValues, C1: 9000000 } },
      { ...best, laptopId: "A4", rawValues: { ...best.rawValues, C5: 0 } },
      {
        ...best,
        laptopId: "A5",
        rawValues: { ...best.rawValues, C4: null },
      },
    ];
    const result = runSAW(12000000, tie);
    expect(result.status).toBe("OK");
    if (result.status !== "OK") return;
    expect(result.items.map(({ laptopId, rank }) => [laptopId, rank])).toEqual([
      ["A1", 1],
      ["A2", 1],
      ["A3", 3],
    ]);
    expect(() => runSAW(0)).toThrow();
    expect(() => runSAW(-1)).toThrow();
  });

  it("T08: returns raw, normalized, contribution, score and display values", () => {
    const result = runSAW(12000000);
    expect(result.status).toBe("OK");
    if (result.status !== "OK") return;
    const item = result.items[0];
    const criteria: CriterionCode[] = ["C1", "C2", "C3", "C4", "C5", "C6"];
    expect(item.rawValues).toBeDefined();
    expect(item.normalizedValues).toBeDefined();
    expect(item.contributions).toBeDefined();
    for (const criterion of criteria) {
      expect(typeof item.rawValues[criterion]).toBe("number");
      expect(typeof item.normalizedValues[criterion]).toBe("number");
      expect(typeof item.contributions[criterion]).toBe("number");
    }
    expect(typeof item.score).toBe("number");
    expect(item.scoreDisplay).toBe(item.score.toFixed(4));
    expect(item.rank).toBe(1);
  });

  it("NFR-02 / ST11: evaluates 100 alternatives within 2 seconds", () => {
    const laptops100: LaptopAlternative[] = Array.from({ length: 100 }, (_, index) => {
      const base = FIXTURE_LAPTOPS_12[index % FIXTURE_LAPTOPS_12.length];
      return {
        laptopId: `L${String(index + 1).padStart(3, "0")}`,
        model: `${base.model} #${index + 1}`,
        active: true,
        rawValues: {
          C1: (base.rawValues.C1 ?? 8_000_000) + index * 25_000,
          C2: base.rawValues.C2 ?? 8,
          C3: (base.rawValues.C3 ?? 3) + (index % 3),
          C4: base.rawValues.C4 ?? 3,
          C5: base.rawValues.C5 ?? 2,
          C6: (base.rawValues.C6 ?? 42) + (index % 10),
        },
      };
    });

    const start = performance.now();
    const result = calculateSAW(20_000_000, true, ahp.cr, ahp.weights, laptops100);
    const elapsedMs = performance.now() - start;

    expect(result.status).toBe("OK");
    if (result.status !== "OK") return;
    expect(result.items).toHaveLength(100);
    expect(elapsedMs).toBeLessThan(2000);
    expect(result.items[0].rank).toBe(1);
    for (let i = 1; i < result.items.length; i++) {
      expect(result.items[i - 1].score).toBeGreaterThanOrEqual(result.items[i].score);
    }
  });
});
