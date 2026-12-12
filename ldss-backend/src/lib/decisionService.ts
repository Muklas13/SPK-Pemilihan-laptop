import { calculateSAW, type LaptopAlternative } from "./decisionEngine";
import type { ProfileRepository } from "./profileService";
import type {
  CriterionValues,
  EntityId,
  LaptopSource,
  NewResultSnapshot,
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
const CR_LIMIT = 0.1;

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
  ): Promise<ResultSnapshotDetail> {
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
    if (!profile.isValid || !Number.isFinite(profile.cr) || profile.cr > CR_LIMIT) {
      throw new InvalidActiveProfileError(
        "The selected profile is inactive or inconsistent",
      );
    }

    const weights = toWeightArray(profile.weights);
    const laptops = await this.laptopRepository.listActiveWithSources();
    const activeLaptops = laptops.filter((laptop) => laptop.active);
    const engineLaptops: LaptopAlternative[] = activeLaptops.map((laptop) => ({
      laptopId: String(laptop.id),
      model: laptop.model,
      active: laptop.active,
      rawValues: laptop.values,
    }));
    const laptopsById = new Map(
      activeLaptops.map((laptop) => [String(laptop.id), laptop]),
    );

    const result = calculateSAW(budget, true, profile.cr, weights, engineLaptops);
    const items: SnapshotItemDetail[] = result.items.map((item) => ({
      ...item,
      laptopId: laptopsById.get(item.laptopId)?.id ?? item.laptopId,
      sources: laptopsById.get(item.laptopId)?.sources ?? [],
    }));

    return this.snapshotRepository.createSnapshot({
      profileId: profile.id,
      profileVersionId: profile.versionId,
      budget,
      profileName: profile.name,
      profileVersion: profile.version,
      conversionVersion: profile.conversionVersion,
      weights: profile.weights,
      status: result.status,
      items,
    });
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
