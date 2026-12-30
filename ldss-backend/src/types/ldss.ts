import type { AHPResult, SAWTrace, WeightingMethod } from "../lib/decisionEngine";

export type EntityId = string | number;

export type CriterionCode = "C1" | "C2" | "C3" | "C4" | "C5" | "C6";
export type CriterionValues = Record<CriterionCode, number>;

export interface AdminRecord {
  id: number;
  username: string;
  passwordHash: string;
  createdAt: string;
}

export interface CriterionRecord {
  code: CriterionCode;
  name: string;
  attribute: "cost" | "benefit";
  unit: string;
  conversionVersion: string;
}

export interface LaptopRecord {
  id: EntityId;
  brand: string;
  model: string;
  sku: string;
  availability: string;
  active: boolean;
  cpuModel: string;
  storageType: string;
  gpuModel: string;
  values: CriterionValues;
}

export interface LaptopSource {
  kind: "spec" | "price" | "cpu" | "gpu";
  url: string;
  collectedAt: string;
}

export interface LaptopSourceRecord extends LaptopSource {
  id: number;
  laptopId: EntityId;
}

export interface ProfileRecord {
  id: number;
  name: string;
  createdAt: string;
}

export interface ProfileVersionRecord {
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
}

export interface PairComparisonInput {
  criterionI: CriterionCode;
  criterionJ: CriterionCode;
  value: number;
}

export interface PairComparisonRecord extends PairComparisonInput {
  id: number;
  profileVersionId: number;
}

export interface CriterionWeightRecord {
  id: number;
  profileVersionId: number;
  criterionCode: CriterionCode;
  weight: number;
}

export type SnapshotStatus = "OK" | "NO_ALTERNATIVE";

export interface ResultSnapshotRecord {
  id: string;
  budget: number;
  profileId: number;
  profileVersionId: number;
  profileName: string;
  profileVersion: number;
  conversionVersion: string;
  createdAt: string;
  weights: CriterionValues;
  status: SnapshotStatus;
}

export interface ResultItemRecord {
  id: EntityId;
  snapshotId: string;
  laptopId: EntityId;
  model?: string;
  rawValues: CriterionValues;
  normalizedValues: CriterionValues;
  contributions: CriterionValues;
  score: number;
  scoreDisplay: string;
  rank: number;
}

export interface Profile {
  id: number;
  name: string;
  versionId: number;
  version: number;
  cr: number;
  weightingMethod?: WeightingMethod;
}

export interface ActiveProfile extends Profile {
  weights: CriterionValues;
  lambdaMax: number;
  ci: number;
  isValid: boolean;
  conversionVersion: string;
}

export type PairInput = PairComparisonInput;

export interface AhpResult extends Omit<AHPResult, "weights"> {
  weights: CriterionValues;
}

export interface SawItem {
  laptopId: EntityId;
  model?: string;
  rawValues: CriterionValues;
  normalizedValues: CriterionValues;
  contributions: CriterionValues;
  score: number;
  scoreDisplay: string;
  rank: number;
}

export interface Snapshot {
  id: string;
  budget: number;
  profileName: string;
  profileVersion: number;
  conversionVersion: string;
  createdAt: string;
  weights: CriterionValues;
  status: SnapshotStatus;
  items: SawItem[];
}

export interface SnapshotItemDetail extends SawItem {
  sources: LaptopSource[];
}

export interface ResultSnapshotDetail extends Omit<Snapshot, "items"> {
  items: SnapshotItemDetail[];
}

export interface RecommendationResult extends ResultSnapshotDetail {
  trace: SAWTrace;
}

export interface RecommendationSimulation extends Omit<RecommendationResult, "id"> {
  source: "DATABASE" | "FIXTURE";
  ahp?: AhpResult;
}

export interface CreateProfilePayload {
  name: string;
}

export interface CreateProfileVersionPayload {
  pairs: PairInput[];
  activate: boolean;
  dryRun?: boolean;
  weightingMethod?: WeightingMethod;
}

export interface CreateRecommendationPayload {
  budget: number;
  profileId?: number;
  dryRun?: boolean;
  profileVersionId?: number;
}

export interface NewResultSnapshot extends Omit<ResultSnapshotDetail, "id" | "createdAt"> {
  profileId: number;
  profileVersionId: number;
}
