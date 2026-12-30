import { describe, expect, it, vi } from "vitest";
import {
  ProfileService,
  ProfileVersionActivationError,
  ProfileVersionConflictError,
  type ProfileRepository,
  type ProfileVersionDraft,
} from "../src/lib/profileService";
import { AUDIT_AHP_PAIRS } from "./fixtureJournal12";

const inconsistentPairs = AUDIT_AHP_PAIRS.map((pair) =>
  pair.criterionI === "C1" && pair.criterionJ === "C2"
    ? { ...pair, value: 9 }
    : pair,
);

function createRpcRepositoryMock() {
  let activeVersionId: number | null = 16;
  const saved: Array<ProfileVersionDraft & { id: number }> = [];
  const saveSpy = vi.fn(async (draft: ProfileVersionDraft) => {
    const id = 38 + saved.length;
    saved.push({ ...draft, id });
    if (draft.active) {
      if (
        draft.expectedActiveVersionId !== undefined &&
        draft.expectedActiveVersionId !== activeVersionId
      ) {
        throw new ProfileVersionConflictError(
          "Versi profil aktif berubah secara bersamaan; muat ulang sebelum mengaktifkan.",
        );
      }
      activeVersionId = id;
    }
    return id;
  });
  const activateSpy = vi.fn(
    async (
      _profileId: number,
      targetVersionId: number,
      expectedActiveVersionId: number | null,
    ) => {
      if (expectedActiveVersionId !== activeVersionId) {
        throw new ProfileVersionConflictError(
          "Versi profil aktif berubah secara bersamaan; muat ulang sebelum mengaktifkan.",
        );
      }
      activeVersionId = targetVersionId;
      return targetVersionId;
    },
  );

  const repo: ProfileRepository = {
    supportsWeightingMethodPersistence: true,
    listActiveProfiles: async () => [],
    findProfileById: async (id) =>
      id === 8 ? { id: 8, name: "Gamers", createdAt: "2026-01-01T00:00:00Z" } : null,
    createProfile: async (name) => ({ id: 99, name, createdAt: "2026-01-01T00:00:00Z" }),
    listProfileVersions: async () => [],
    saveProfileVersion: saveSpy,
    activateProfileVersion: activateSpy,
  };

  return { repo, saveSpy, activateSpy, getActiveId: () => activeVersionId, saved };
}

describe("G2-A Atomic RPC ProfileService integration", () => {
  it("performs dry-run GEOMETRIC_MEAN with zero repository mutations", async () => {
    const { repo, saveSpy, getActiveId } = createRpcRepositoryMock();
    const service = new ProfileService(repo);

    const res = await service.createProfileVersion(8, AUDIT_AHP_PAIRS, true, {
      dryRun: true,
      weightingMethod: "GEOMETRIC_MEAN",
    });

    expect(res.weightingMethod).toBe("GEOMETRIC_MEAN");
    expect(res.isValid).toBe(true);
    expect(res.cr).toBeCloseTo(0.01642147, 6);
    expect(saveSpy).not.toHaveBeenCalled();
    expect(getActiveId()).toBe(16);
  });

  it("saves a GEOMETRIC_MEAN draft without altering the active version", async () => {
    const { repo, saveSpy, getActiveId, saved } = createRpcRepositoryMock();
    const service = new ProfileService(repo);

    const res = await service.createProfileVersion(8, AUDIT_AHP_PAIRS, false, {
      dryRun: false,
      weightingMethod: "GEOMETRIC_MEAN",
    });

    expect(res.weightingMethod).toBe("GEOMETRIC_MEAN");
    expect(saveSpy).toHaveBeenCalledTimes(1);
    expect(saved[0].active).toBe(false);
    expect(saved[0].calculation.weightingMethod).toBe("GEOMETRIC_MEAN");
    expect(getActiveId()).toBe(16);
  });

  it("activates a GEOMETRIC_MEAN version atomically when expectedActiveVersionId matches and rejects stale expected IDs", async () => {
    const { repo, getActiveId } = createRpcRepositoryMock();
    const service = new ProfileService(repo);

    await expect(
      service.createProfileVersion(8, AUDIT_AHP_PAIRS, true, {
        weightingMethod: "GEOMETRIC_MEAN",
        expectedActiveVersionId: 999,
      }),
    ).rejects.toBeInstanceOf(ProfileVersionConflictError);
    expect(getActiveId()).toBe(16);

    await service.createProfileVersion(8, AUDIT_AHP_PAIRS, true, {
      weightingMethod: "GEOMETRIC_MEAN",
      expectedActiveVersionId: 16,
    });
    expect(getActiveId()).toBe(39);
  });

  it("blocks inconsistent CR activation before touching the repository", async () => {
    const { repo, saveSpy } = createRpcRepositoryMock();
    const service = new ProfileService(repo);

    await expect(
      service.createProfileVersion(8, inconsistentPairs, true, {
        weightingMethod: "GEOMETRIC_MEAN",
      }),
    ).rejects.toBeInstanceOf(ProfileVersionActivationError);
    expect(saveSpy).not.toHaveBeenCalled();
  });

  it("supports separate activation of an already-saved draft version ID", async () => {
    const { repo, activateSpy, getActiveId } = createRpcRepositoryMock();
    const service = new ProfileService(repo);

    const activated = await service.activateExistingVersion(8, 38, 16);
    expect(activated).toBe(38);
    expect(activateSpy).toHaveBeenCalledWith(8, 38, 16);
    expect(getActiveId()).toBe(38);
  });
});
