import { calculateSAW, CR_LIMIT, isValidSAWWeights, TOL, type LaptopAlternative } from "./decisionEngine";
import type { ProfileRepository } from "./profileService";
import type {
  CriterionValues,
  EntityId,
  LaptopSource,
  NewResultSnapshot,
  RecommendationResult,
  RecommendationSimulation,
  ResultSnapshotDetail,
  SnapshotItemDetail,
} from "../types/ldss";

export interface LaptopForDecision {
  id: EntityId;
  model: string;
  active: boolean;
  values: Partial<Record<keyof CriterionValues, number | null>>;
  sources: LaptopSource[];
}

export interface LaptopRepository {
  listActiveWithSources(): Promise<LaptopForDecision[]>;
  listAllWithSources(): Promise<LaptopForDecision[]>;
}

export interface SnapshotRepository {
  createSnapshot(snapshot: NewResultSnapshot): Promise<ResultSnapshotDetail>;
  findSnapshotById(snapshotId: string): Promise<ResultSnapshotDetail | null>;
}

export class RecommendationValidationError extends Error {}

export class ActiveProfileNotFoundError extends Error {}

export class InvalidActiveProfileError extends Error {}

export class SnapshotNotFoundError extends Error {}

const CRITERIA = ["C1", "C2", "C3", "C4", "C5", "C6"] as const;
function toWeightArray(weights: CriterionValues): number[] {
  return CRITERIA.map((criterion) => weights[criterion]);
}

export class DecisionService {
  constructor(
    private readonly profileRepository: Pick<ProfileRepository, "listActiveProfiles">,
    private readonly laptopRepository: LaptopRepository,
    private readonly snapshotRepository: SnapshotRepository,
  ) {}

  async generateRecommendation(
    budget: number,
    profileId?: number,
  ): Promise<RecommendationResult> {
    const { data, trace } = await this.evaluate(budget, profileId);
    const snapshot = await this.snapshotRepository.createSnapshot(data);
    return { ...snapshot, trace };
  }

  async simulateRecommendation(budget: number, profileId: number, profileVersionId: number): Promise<RecommendationSimulation> {
    const { data, trace } = await this.evaluate(budget, profileId, profileVersionId);
    const { profileId: _profileId, profileVersionId: _versionId, ...result } = data;
    return { ...result, trace, source: "DATABASE", createdAt: new Date().toISOString() };
  }

  private async evaluate(budget: number, profileId?: number, expectedVersionId?: number) {
    if (!Number.isFinite(budget) || budget <= 0) {
      throw new RecommendationValidationError(
        "Budget must be a finite positive number",
      );
    }

    const activeProfiles = await this.profileRepository.listActiveProfiles();
    const profile = profileId === undefined
      ? activeProfiles[0]
      : activeProfiles.find((candidate) => candidate.id === profileId);
    if (!profile) {
      throw new ActiveProfileNotFoundError(
        profileId === undefined
          ? "No active profile is available"
          : `Active profile ${profileId} was not found`,
      );
    }
    if (expectedVersionId !== undefined && expectedVersionId !== profile.versionId) {
      throw new InvalidActiveProfileError("Versi aktif berubah. Muat ulang profil sebelum menghitung.");
    }
    const weights = toWeightArray(profile.weights);
    if (!profile.isValid || !Number.isFinite(profile.cr) || profile.cr < -TOL ||
        profile.cr > CR_LIMIT || !isValidSAWWeights(weights)) {
      throw new InvalidActiveProfileError(
        "The selected profile is inactive or inconsistent",
      );
    }

    const laptops = expectedVersionId === undefined
      ? (await this.laptopRepository.listActiveWithSources()).filter((laptop) => laptop.active)
      : await this.laptopRepository.listAllWithSources();
    const engineLaptops: LaptopAlternative[] = laptops.map((laptop) => ({
      laptopId: String(laptop.id),
      model: laptop.model,
      active: laptop.active,
      rawValues: laptop.values,
    }));
    const laptopsById = new Map(
      laptops.map((laptop) => [String(laptop.id), laptop]),
    );

    const result = calculateSAW(budget, true, profile.cr, weights, engineLaptops, {
      id: profile.id,
      versionId: profile.versionId,
      version: profile.version,
      weightingMethod: profile.weightingMethod ?? "COLUMN_MEAN",
    });
    const items: SnapshotItemDetail[] = result.items.map((item) => ({
      ...item,
      laptopId: laptopsById.get(item.laptopId)?.id ?? item.laptopId,
      sources: laptopsById.get(item.laptopId)?.sources ?? [],
    }));

    const data: NewResultSnapshot = {
      profileId: profile.id,
      profileVersionId: profile.versionId,
      budget,
      profileName: profile.name,
      profileVersion: profile.version,
      conversionVersion: profile.conversionVersion,
      weights: profile.weights,
      status: result.status,
      items,
    };
    return { data, trace: result.trace };
  }

  async getSnapshotDetail(snapshotId: string): Promise<ResultSnapshotDetail> {
    if (!snapshotId.trim()) {
      throw new RecommendationValidationError("Snapshot ID is required");
    }

    const snapshot = await this.snapshotRepository.findSnapshotById(snapshotId);
    if (!snapshot) {
      throw new SnapshotNotFoundError(`Snapshot ${snapshotId} was not found`);
    }
    return snapshot;
  }
}
