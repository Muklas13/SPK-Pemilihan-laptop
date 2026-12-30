import { describe, expect, it, vi } from "vitest";
import { calculateAHP, type AHPResult } from "../src/lib/decisionEngine";
import {
  DecisionService,
  type LaptopForDecision,
  type LaptopRepository,
  type SnapshotRepository,
} from "../src/lib/decisionService";
import {
  ProfileService,
  WeightingMethodPersistenceError,
  type ProfileRepository,
  type ProfileVersionDraft,
} from "../src/lib/profileService";
import type {
  ActiveProfile,
  CriterionValues,
  NewResultSnapshot,
  ProfileRecord,
  ResultSnapshotDetail,
} from "../src/types/ldss";
import { AUDIT_AHP_PAIRS, FIXTURE_LAPTOPS_12 } from "./fixtureJournal12";

const validCalculation = calculateAHP(AUDIT_AHP_PAIRS);
const inconsistentPairs = AUDIT_AHP_PAIRS.map((pair) =>
  pair.criterionI === "C1" && pair.criterionJ === "C2"
    ? { ...pair, value: 9 }
    : pair,
);
const inconsistentCalculation = calculateAHP(inconsistentPairs);

function asValues(weights: number[]): CriterionValues {
  return {
    C1: weights[0],
    C2: weights[1],
    C3: weights[2],
    C4: weights[3],
    C5: weights[4],
    C6: weights[5],
  };
}

class InMemoryProfileRepository implements ProfileRepository {
  readonly profiles: ProfileRecord[] = [
    { id: 1, name: "Profil Audit", createdAt: "2026-01-01T00:00:00.000Z" },
  ];
  readonly versions: Array<ProfileVersionDraft & { id: number; version: number }> = [];
  private nextProfileId = 2;

  constructor(seedActiveVersion = true) {
    if (seedActiveVersion) {
      this.versions.push({
        id: 1,
        profileId: 1,
        version: 1,
        pairs: AUDIT_AHP_PAIRS,
        calculation: validCalculation,
        active: true,
      });
    }
  }

  async listActiveProfiles(): Promise<ActiveProfile[]> {
    return this.versions
      .filter((version) => version.active)
      .flatMap((version) => {
        const profile = this.profiles.find((item) => item.id === version.profileId);
        if (!profile) return [];
        return [
          {
            id: profile.id,
            name: profile.name,
            versionId: version.id,
            version: version.version,
            cr: version.calculation.cr,
            weights: asValues(version.calculation.weights),
            lambdaMax: version.calculation.lambdaMax,
            ci: version.calculation.ci,
            isValid: version.calculation.isValid,
            conversionVersion: "v1.0",
          },
        ];
      });
  }

  async findProfileById(profileId: number): Promise<ProfileRecord | null> {
    return this.profiles.find((profile) => profile.id === profileId) ?? null;
  }

  async listProfileVersions(
    _profileId: number,
  ): ReturnType<ProfileRepository["listProfileVersions"]> {
    return [];
  }

  async createProfile(name: string): Promise<ProfileRecord> {
    const profile = {
      id: this.nextProfileId++,
      name,
      createdAt: "2026-01-02T00:00:00.000Z",
    };
    this.profiles.push(profile);
    return profile;
  }

  async saveProfileVersion(input: ProfileVersionDraft): Promise<void> {
    const nextVersion =
      Math.max(
        0,
        ...this.versions
          .filter((version) => version.profileId === input.profileId)
          .map((version) => version.version),
      ) + 1;
    if (input.active) {
      for (const version of this.versions) {
        if (version.profileId === input.profileId) version.active = false;
      }
    }
    this.versions.push({
      ...input,
      id: this.versions.length + 1,
      version: nextVersion,
    });
  }
}

class InMemoryLaptopRepository implements LaptopRepository {
  constructor(readonly laptops: LaptopForDecision[]) {}

  async listActiveWithSources(): Promise<LaptopForDecision[]> {
    return this.laptops;
  }
  async listAllWithSources(): Promise<LaptopForDecision[]> {
    return this.laptops;
  }
}

class InMemorySnapshotRepository implements SnapshotRepository {
  readonly snapshots = new Map<string, ResultSnapshotDetail>();
  readonly profileReferences = new Map<string, { profileId: number; profileVersionId: number }>();

  async createSnapshot(snapshot: NewResultSnapshot): Promise<ResultSnapshotDetail> {
    const { profileId, profileVersionId, ...snapshotResponse } = snapshot;
    const stored: ResultSnapshotDetail = {
      ...snapshotResponse,
      id: `snapshot-${this.snapshots.size + 1}`,
      createdAt: "2026-01-03T00:00:00.000Z",
    };
    this.snapshots.set(stored.id, stored);
    this.profileReferences.set(stored.id, { profileId, profileVersionId });
    return stored;
  }

  async findSnapshotById(snapshotId: string): Promise<ResultSnapshotDetail | null> {
    return this.snapshots.get(snapshotId) ?? null;
  }
}

function createActiveProfile(
  calculation: AHPResult = validCalculation,
): ActiveProfile {
  return {
    id: 1,
    name: "Profil Audit",
    versionId: 3,
    version: 2,
    cr: calculation.cr,
    weights: asValues(calculation.weights),
    lambdaMax: calculation.lambdaMax,
    ci: calculation.ci,
    isValid: calculation.isValid,
    conversionVersion: "v1.0",
  };
}

function createLaptopRepository(): InMemoryLaptopRepository {
  return new InMemoryLaptopRepository(
    FIXTURE_LAPTOPS_12.map((laptop) => ({
      id: laptop.laptopId,
      model: laptop.model,
      active: laptop.active,
      values: laptop.rawValues,
      sources: [
        {
          kind: "price",
          url: `https://example.test/${laptop.laptopId}`,
          collectedAt: "2026-01-02T12:00:00.000Z",
        },
      ],
    })),
  );
}

describe("ProfileService", () => {
  it("returns active profiles with C1-C6 weights and consistency ratio", async () => {
    const service = new ProfileService(new InMemoryProfileRepository());
    const profiles = await service.getActiveProfiles();

    expect(profiles).toHaveLength(1);
    expect(profiles[0].cr).toBeCloseTo(validCalculation.cr);
    expect(profiles[0].weights).toEqual(asValues(validCalculation.weights));
  });

  it("creates profiles after trimming the name and rejects blank names", async () => {
    const repository = new InMemoryProfileRepository(false);
    const service = new ProfileService(repository);

    await expect(service.createProfile("  Profil Baru  ")).resolves.toMatchObject({
      id: 2,
      name: "Profil Baru",
    });
    await expect(service.createProfile("  ")).rejects.toThrow("Profile name is required");
  });

  it("activates a valid version and deactivates the previous active version", async () => {
    const repository = new InMemoryProfileRepository();
    const service = new ProfileService(repository);

    const result = await service.createProfileVersion(1, AUDIT_AHP_PAIRS, true);

    expect(result.isValid).toBe(true);
    expect(result.weights).toEqual(asValues(validCalculation.weights));
    expect(repository.versions.map(({ version, active }) => [version, active])).toEqual([
      [1, false],
      [2, true],
    ]);
  });

  it("blocks activation when CR exceeds 0.10 but allows saving the version as a draft", async () => {
    const repository = new InMemoryProfileRepository();
    const service = new ProfileService(repository);

    expect(inconsistentCalculation.cr).toBeGreaterThan(0.1);
    await expect(service.createProfileVersion(1, inconsistentPairs, true)).rejects.toThrow(
      "cannot be activated",
    );
    expect(repository.versions).toHaveLength(1);

    const draft = await service.createProfileVersion(1, inconsistentPairs, false);
    expect(draft.isValid).toBe(false);
    expect(repository.versions).toHaveLength(2);
    expect(repository.versions[1].active).toBe(false);
    expect(repository.versions[0].active).toBe(true);
  });

  it("rejects malformed comparison sets and unknown profiles without saving", async () => {
    const repository = new InMemoryProfileRepository();
    const service = new ProfileService(repository);

    await expect(service.createProfileVersion(1, AUDIT_AHP_PAIRS.slice(1), false)).rejects.toThrow();
    await expect(service.createProfileVersion(99, AUDIT_AHP_PAIRS, false)).rejects.toThrow(
      "was not found",
    );
    expect(repository.versions).toHaveLength(1);
  });

  it("returns a GM dry-run without persisting or changing the active weights", async () => {
    const repository = new InMemoryProfileRepository();
    const service = new ProfileService(repository);
    const state = structuredClone(repository.versions);
    const write = vi.spyOn(repository, "saveProfileVersion");
    const result = await service.createProfileVersion(1, AUDIT_AHP_PAIRS, true, {
      dryRun: true, weightingMethod: "GEOMETRIC_MEAN",
    });

    expect(result).toMatchObject({
      weightingMethod: "GEOMETRIC_MEAN", isValid: true,
      trace: { weighting: { method: "GEOMETRIC_MEAN" }, ri: 1.24 },
    });
    expect(result.weights.C1).toBeCloseTo(0.10390014, 8);
    expect(write).not.toHaveBeenCalled();
    expect(repository.versions).toEqual(state);
  });

  it("reports inconsistent dry-run results without saving", async () => {
    const repository = new InMemoryProfileRepository();
    const service = new ProfileService(repository);
    const write = vi.spyOn(repository, "saveProfileVersion");
    const result = await service.createProfileVersion(1, inconsistentPairs, false, { dryRun: true });
    expect(result.isValid).toBe(false);
    expect(result.cr).toBeGreaterThan(0.10);
    expect(write).not.toHaveBeenCalled();
  });

  it.each([false, true])("blocks GM writes on the legacy schema (activate=%s)", async (activate) => {
    const repository = new InMemoryProfileRepository();
    const service = new ProfileService(repository);
    const write = vi.spyOn(repository, "saveProfileVersion");
    await expect(service.createProfileVersion(1, AUDIT_AHP_PAIRS, activate, {
      weightingMethod: "GEOMETRIC_MEAN",
    })).rejects.toBeInstanceOf(WeightingMethodPersistenceError);
    expect(write).not.toHaveBeenCalled();
    expect(repository.versions).toHaveLength(1);
  });
});

describe("DecisionService", () => {
  it("simulates the pinned profile without writing and preserves public ranking for identical candidates", async () => {
    const snapshots = new InMemorySnapshotRepository();
    const laptops = createLaptopRepository();
    laptops.laptops.push({ id: "inactive", model: "Synthetic inactive", active: false, values: {}, sources: [] });
    const original = structuredClone(laptops.laptops);
    const profile = createActiveProfile();
    const service = new DecisionService({ listActiveProfiles: async () => [profile] }, laptops, snapshots);
    const create = vi.spyOn(snapshots, "createSnapshot");

    const preview = await service.simulateRecommendation(10_000_000, profile.id, profile.versionId);
    expect(preview.source).toBe("DATABASE");
    expect(preview.trace.profile.identity?.versionId).toBe(profile.versionId);
    expect(preview.trace.alternatives.find(({ laptopId }) => laptopId === "inactive")?.eligibility.status).toBe("INACTIVE");
    expect(create).not.toHaveBeenCalled();
    expect(laptops.laptops).toEqual(original);
    const publicResult = await service.generateRecommendation(10_000_000, profile.id);
    expect(preview.items).toEqual(publicResult.items);
    expect(preview.trace.criteria).toEqual(publicResult.trace.criteria);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("rejects a simulation when the selected profile version has changed", async () => {
    const profile = createActiveProfile();
    const snapshots = new InMemorySnapshotRepository();
    const service = new DecisionService({ listActiveProfiles: async () => [profile] }, createLaptopRepository(), snapshots);
    await expect(service.simulateRecommendation(10_000_000, profile.id, profile.versionId + 1))
      .rejects.toThrow("Versi aktif berubah");
    expect(snapshots.snapshots.size).toBe(0);
  });
  it("generates and persists a frontend-compatible snapshot with sources", async () => {
    const snapshots = new InMemorySnapshotRepository();
    const service = new DecisionService(
      { listActiveProfiles: async () => [createActiveProfile()] },
      createLaptopRepository(),
      snapshots,
    );

    const result = await service.generateRecommendation(12_000_000, 1);

    expect(result).toMatchObject({
      id: "snapshot-1",
      budget: 12_000_000,
      profileName: "Profil Audit",
      profileVersion: 2,
      conversionVersion: "v1.0",
      status: "OK",
    });
    expect(result.items[0].rawValues).toBeDefined();
    expect(result.items[0].normalizedValues).toBeDefined();
    expect(result.items[0].contributions).toBeDefined();
    expect(result.items[0].scoreDisplay).toBe(result.items[0].score.toFixed(4));
    expect(result.items[0].sources[0]).toEqual({
      kind: "price",
      url: "https://example.test/A11",
      collectedAt: "2026-01-02T12:00:00.000Z",
    });
    const { trace, ...snapshot } = result;
    expect(snapshots.snapshots.get(result.id)).toEqual(snapshot);
    expect(trace.profile.identity).toEqual({
      id: 1, versionId: 3, version: 2, weightingMethod: "COLUMN_MEAN",
    });
    expect(trace.profile.weights).toEqual(snapshot.weights);
    expect(snapshots.profileReferences.get(result.id)).toEqual({
      profileId: 1,
      profileVersionId: 3,
    });
  });

  it("returns NO_ALTERNATIVE and persists the requested budget unchanged", async () => {
    const snapshots = new InMemorySnapshotRepository();
    const service = new DecisionService(
      { listActiveProfiles: async () => [createActiveProfile()] },
      createLaptopRepository(),
      snapshots,
    );

    const result = await service.generateRecommendation(8_000_000);

    expect(result.status).toBe("NO_ALTERNATIVE");
    expect(result.items).toEqual([]);
    expect(result.budget).toBe(8_000_000);
  });

  it("rejects invalid budgets and requests without an active profile", async () => {
    const snapshots = new InMemorySnapshotRepository();
    const laptops = createLaptopRepository();
    const noActiveProfile = new DecisionService(
      { listActiveProfiles: async () => [] },
      laptops,
      snapshots,
    );
    const activeProfile = new DecisionService(
      { listActiveProfiles: async () => [createActiveProfile()] },
      laptops,
      snapshots,
    );

    for (const budget of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      await expect(activeProfile.generateRecommendation(budget)).rejects.toThrow(
        "finite positive",
      );
    }
    await expect(noActiveProfile.generateRecommendation(10_000_000)).rejects.toThrow(
      "No active profile",
    );
    await expect(activeProfile.generateRecommendation(10_000_000, 2)).rejects.toThrow(
      "was not found",
    );
  });

  it("rejects an active profile whose consistency validation failed", async () => {
    const service = new DecisionService(
      { listActiveProfiles: async () => [createActiveProfile(inconsistentCalculation)] },
      createLaptopRepository(),
      new InMemorySnapshotRepository(),
    );

    await expect(service.generateRecommendation(10_000_000)).rejects.toThrow(
      "inactive or inconsistent",
    );
  });

  it("returns snapshot detail including source collection dates and rejects missing snapshots", async () => {
    const snapshots = new InMemorySnapshotRepository();
    const service = new DecisionService(
      { listActiveProfiles: async () => [createActiveProfile()] },
      createLaptopRepository(),
      snapshots,
    );
    const { trace, ...created } = await service.generateRecommendation(12_000_000);

    await expect(service.getSnapshotDetail(created.id)).resolves.toEqual(created);
    expect(trace.budget).toBe(created.budget);
    expect(created.items[0].sources[0].collectedAt).toBe("2026-01-02T12:00:00.000Z");
    await expect(service.getSnapshotDetail("missing")).rejects.toThrow("was not found");
    await expect(service.getSnapshotDetail(" ")).rejects.toThrow("Snapshot ID is required");
  });
});
