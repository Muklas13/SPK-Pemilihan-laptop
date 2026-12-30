import { calculateAHP, criterionValues, type AHPResult, type WeightingMethod } from "./decisionEngine";
import type {
  ActiveProfile,
  AhpResult,
  PairInput,
  ProfileRecord,
} from "../types/ldss";

export interface ProfileVersionDraft {
  profileId: number;
  pairs: PairInput[];
  calculation: AHPResult;
  active: boolean;
}

export interface ProfileVersionHistoryItem {
  id: number;
  profileId: number;
  version: number;
  active: boolean;
  lambdaMax: number;
  ci: number;
  cr: number;
  isValid: boolean;
  weightingMethod: WeightingMethod;
  createdAt: string;
  weights: ActiveProfile["weights"];
  pairs: PairInput[];
}

export interface CreateProfileVersionOptions {
  dryRun?: boolean;
  weightingMethod?: WeightingMethod;
}

export interface ProfileRepository {
  listActiveProfiles(): Promise<ActiveProfile[]>;
  findProfileById(profileId: number): Promise<ProfileRecord | null>;
  createProfile(name: string): Promise<ProfileRecord>;
  listProfileVersions(profileId: number): Promise<ProfileVersionHistoryItem[]>;
  // Saving an active version must deactivate the prior active version first.
  saveProfileVersion(version: ProfileVersionDraft): Promise<void>;
}

export class ProfileValidationError extends Error {}

export class ProfileNotFoundError extends Error {}

export class ProfileVersionActivationError extends ProfileValidationError {
  constructor(readonly result: AhpResult) {
    super("An invalid or inconsistent profile cannot be activated");
  }
}

export class WeightingMethodPersistenceError extends Error {}

export class ProfileService {
  constructor(private readonly repository: ProfileRepository) {}

  getActiveProfiles(): Promise<ActiveProfile[]> {
    return this.repository.listActiveProfiles();
  }

  async createProfile(name: string): Promise<ProfileRecord> {
    const normalizedName = name.trim();
    if (!normalizedName) {
      throw new ProfileValidationError("Profile name is required");
    }

    return this.repository.createProfile(normalizedName);
  }

  async getProfileVersions(
    profileId: number,
  ): Promise<ProfileVersionHistoryItem[]> {
    if (!Number.isInteger(profileId) || profileId <= 0) {
      throw new ProfileValidationError("A valid profile ID is required");
    }
    if (!(await this.repository.findProfileById(profileId))) {
      throw new ProfileNotFoundError(`Profile ${profileId} was not found`);
    }

    return this.repository.listProfileVersions(profileId);
  }

  async createProfileVersion(
    profileId: number,
    pairs: PairInput[],
    activate: boolean,
    options?: CreateProfileVersionOptions,
  ): Promise<AhpResult> {
    if (!Number.isInteger(profileId) || profileId <= 0) {
      throw new ProfileValidationError("A valid profile ID is required");
    }
    if (!(await this.repository.findProfileById(profileId))) {
      throw new ProfileNotFoundError(`Profile ${profileId} was not found`);
    }

    let calculation: AHPResult;
    try {
      calculation = calculateAHP(pairs, options?.weightingMethod);
    } catch (error) {
      if (error instanceof Error) {
        throw new ProfileValidationError(error.message);
      }
      throw error;
    }
    const apiResult = { ...calculation, weights: criterionValues(calculation.weights) };

    if (options?.dryRun) {
      return apiResult;
    }

    if (activate && !calculation.isValid) {
      throw new ProfileVersionActivationError(apiResult);
    }
    if (calculation.weightingMethod === "GEOMETRIC_MEAN") {
      throw new WeightingMethodPersistenceError(
        "Geometric Mean belum dapat disimpan atau diaktifkan sampai skema versi profil mendukung penanda metode.",
      );
    }

    await this.repository.saveProfileVersion({
      profileId,
      pairs,
      calculation,
      active: activate,
    });

    return apiResult;
  }
}
