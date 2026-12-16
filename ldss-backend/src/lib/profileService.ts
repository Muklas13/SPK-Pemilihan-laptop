import { calculateAHP, type AHPResult } from "./decisionEngine";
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
  createdAt: string;
  weights: ActiveProfile["weights"];
  pairs: PairInput[];
}

export interface CreateProfileVersionOptions {
  dryRun?: boolean;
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

const CR_LIMIT = 0.1;
const CRITERIA = ["C1", "C2", "C3", "C4", "C5", "C6"] as const;

function toCriterionValues(weights: number[]): ActiveProfile["weights"] {
  if (
    weights.length !== CRITERIA.length ||
    weights.some((weight) => !Number.isFinite(weight) || weight <= 0)
  ) {
    throw new Error("AHP must return six finite positive criterion weights");
  }

  return {
    C1: weights[0],
    C2: weights[1],
    C3: weights[2],
    C4: weights[3],
    C5: weights[4],
    C6: weights[5],
  };
}

function toApiResult(result: AHPResult): AhpResult {
  return {
    weights: toCriterionValues(result.weights),
    lambdaMax: result.lambdaMax,
    ci: result.ci,
    cr: result.cr,
    isValid: result.isValid,
  };
}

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
      calculation = calculateAHP(pairs);
    } catch (error) {
      if (error instanceof Error) {
        throw new ProfileValidationError(error.message);
      }
      throw error;
    }
    if (
      !Number.isFinite(calculation.lambdaMax) ||
      !Number.isFinite(calculation.ci) ||
      !Number.isFinite(calculation.cr)
    ) {
      throw new Error("AHP calculation produced non-finite results");
    }
    toCriterionValues(calculation.weights);

    const apiResult = toApiResult(calculation);

    if (options?.dryRun) {
      return apiResult;
    }

    if (activate && (calculation.cr > CR_LIMIT || !calculation.isValid)) {
      throw new ProfileVersionActivationError(apiResult);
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