import { supabase } from "./db";
import type {
  ActiveProfile,
  CriterionCode,
  CriterionValues,
  EntityId,
  LaptopSource,
  NewResultSnapshot,
  PairInput,
  ProfileRecord,
  ResultSnapshotDetail,
  SnapshotStatus,
} from "../types/ldss";
import type {
  LaptopForDecision,
  LaptopRepository,
  SnapshotRepository,
} from "./decisionService";
import {
  ProfileNotFoundError,
  ProfileValidationError,
  ProfileVersionConflictError,
  WeightingMethodPersistenceError,
  type ProfileRepository,
  type ProfileVersionDraft,
  type ProfileVersionHistoryItem,
} from "./profileService";
import { criterionValues, type WeightingMethod } from "./decisionEngine";

const CRITERIA: readonly CriterionCode[] = ["C1", "C2", "C3", "C4", "C5", "C6"];

interface ProfileVersionRow {
  id: number;
  profile_id: number;
  version: number;
  active?: boolean;
  weighting_method?: WeightingMethod | null;
  lambda_max: number;
  ci: number;
  cr: number;
  is_valid: boolean;
  created_at?: string;
}

interface ProfileRow {
  id: number;
  name: string;
  created_at: string;
}

interface CriterionWeightRow {
  profile_version_id: number;
  criterion_code: CriterionCode;
  weight: number;
}

interface PairComparisonRow {
  profile_version_id: number;
  criterion_i: CriterionCode;
  criterion_j: CriterionCode;
  value: number;
}

interface CriteriaVersionRow {
  conversion_version: string | null;
}

interface LaptopSourceRow {
  laptop_id: EntityId;
  kind: string;
  url: string;
  collected_at: string;
}

interface LaptopRow {
  id: EntityId;
  model: string;
  active: boolean;
  price: number | string | null;
  ram_gb: number | string | null;
  cpu_score: number | string | null;
  storage_gb: number | string | null;
  gpu_score: number | string | null;
  battery_wh: number | string | null;
  laptop_sources: LaptopSourceRow[] | null;
}

interface SnapshotRow {
  id: string;
  budget: number;
  profile_id: number;
  profile_version_id: number;
  profile_name: string;
  profile_version: number;
  conversion_version: string;
  created_at: string;
  weights: unknown;
  status: SnapshotStatus;
}

interface ResultItemRow {
  id: EntityId;
  snapshot_id: string;
  laptop_id: EntityId;
  model: string | null;
  raw_values: unknown;
  normalized_values: unknown;
  contributions: unknown;
  score: number;
  score_display: string;
  rank: number;
}

function normalizeWeightingMethod(
  raw: string | null | undefined,
): WeightingMethod {
  return raw === "GEOMETRIC_MEAN" ? "GEOMETRIC_MEAN" : "COLUMN_MEAN";
}

function throwMappedRpcError(
  error: { code?: string; message: string } | null,
  operation: string,
): void {
  if (!error) return;
  if (error.code === "40001") {
    throw new ProfileVersionConflictError(
      "Versi profil aktif berubah secara bersamaan; muat ulang sebelum mengaktifkan.",
    );
  }
  if (error.code === "23514" || error.code === "22023") {
    throw new ProfileValidationError(error.message);
  }
  if (error.code === "P0002") {
    throw new ProfileNotFoundError(error.message);
  }
  if (error.code === "42883") {
    throw new WeightingMethodPersistenceError(
      "Fungsi penyimpanan versi profil belum tersedia pada database. Perbarui skema database terlebih dahulu.",
    );
  }
  throw new Error(`${operation}: ${error.message}`);
}

function throwOnDatabaseError(
  error: { message: string } | null,
  operation: string,
): void {
  if (error) {
    throw new Error(`${operation}: ${error.message}`);
  }
}

function toFiniteNumber(
  raw: number | string | null | undefined,
  fieldLabel: string,
  laptopId: EntityId,
): number {
  if (raw === null || raw === undefined || raw === "") {
    throw new Error(`Missing numeric value for ${fieldLabel} on laptop ${String(laptopId)}`);
  }
  const parsed = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Invalid numeric value for ${fieldLabel} on laptop ${String(laptopId)}`);
  }
  return parsed;
}

function mapWeights(rows: CriterionWeightRow[]): CriterionValues {
  const weights = new Map(
    rows.map((row) => [row.criterion_code, Number(row.weight)]),
  );
  const missing = CRITERIA.find((criterion) => !weights.has(criterion));
  if (missing) {
    throw new Error(`Missing active profile weight for ${missing}`);
  }

  const values = CRITERIA.map((criterion) => weights.get(criterion));
  if (values.some((weight) => weight === undefined || !Number.isFinite(weight))) {
    throw new Error("Active profile contains invalid criterion weights");
  }

  return {
    C1: values[0]!,
    C2: values[1]!,
    C3: values[2]!,
    C4: values[3]!,
    C5: values[4]!,
    C6: values[5]!,
  };
}

function readCriterionValues(value: unknown, field: string): CriterionValues {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`Snapshot ${field} must contain C1-C6 values`);
  }

  const record = value as Record<string, unknown>;
  const values = CRITERIA.map((criterion) => record[criterion]);
  if (values.some((item) => typeof item !== "number" || !Number.isFinite(item))) {
    throw new Error(`Snapshot ${field} must contain finite C1-C6 values`);
  }

  return {
    C1: values[0] as number,
    C2: values[1] as number,
    C3: values[2] as number,
    C4: values[3] as number,
    C5: values[4] as number,
    C6: values[5] as number,
  };
}

function mapLaptopSource(row: LaptopSourceRow): LaptopSource {
  if (!["spec", "price", "cpu", "gpu"].includes(row.kind)) {
    throw new Error(`Unsupported laptop source kind: ${row.kind}`);
  }

  return {
    kind: row.kind as LaptopSource["kind"],
    url: row.url,
    collectedAt: row.collected_at,
  };
}

function mapPair(pair: PairInput, profileVersionId: number) {
  return {
    profile_version_id: profileVersionId,
    criterion_i: pair.criterionI,
    criterion_j: pair.criterionJ,
    value: pair.value,
  };
}

function mapCriterionWeights(
  weights: number[],
  profileVersionId: number,
): CriterionWeightRow[] {
  return CRITERIA.map((criterion, index) => ({
    profile_version_id: profileVersionId,
    criterion_code: criterion,
    weight: weights[index],
  }));
}

export class SupabaseRepositories
  implements ProfileRepository, LaptopRepository, SnapshotRepository
{
  private async getActiveConversionVersion(): Promise<string> {
    const { data, error } = await supabase
      .from("criteria")
      .select("conversion_version")
      .not("conversion_version", "is", null)
      .limit(1)
      .maybeSingle();
    throwOnDatabaseError(error, "Failed to fetch conversion version from criteria");

    const version = (data as CriteriaVersionRow | null)?.conversion_version?.trim();
    if (!version) {
      throw new Error("Active conversion_version not found in criteria table");
    }

    return version;
  }

  readonly supportsWeightingMethodPersistence = true;

  async listActiveProfiles(): Promise<ActiveProfile[]> {
    const { data: versionData, error: versionError } = await supabase
      .from("profile_versions")
      .select("id, profile_id, version, weighting_method, lambda_max, ci, cr, is_valid")
      .eq("active", true)
      .order("profile_id", { ascending: true });
    throwOnDatabaseError(versionError, "Failed to fetch active profile versions");

    const versions = (versionData ?? []) as ProfileVersionRow[];
    if (versions.length === 0) return [];

    const profileIds = [...new Set(versions.map((version) => version.profile_id))];
    const versionIds = versions.map((version) => version.id);
    const [
      { data: profileData, error: profileError },
      { data: weightData, error: weightError },
      conversionVersion,
    ] = await Promise.all([
      supabase.from("profiles").select("id, name, created_at").in("id", profileIds),
      supabase
        .from("criterion_weights")
        .select("profile_version_id, criterion_code, weight")
        .in("profile_version_id", versionIds),
      this.getActiveConversionVersion(),
    ]);
    throwOnDatabaseError(profileError, "Failed to fetch active profiles");
    throwOnDatabaseError(weightError, "Failed to fetch active profile weights");

    const profiles = new Map(
      ((profileData ?? []) as ProfileRow[]).map((profile) => [
        profile.id,
        profile,
      ]),
    );
    const weightsByVersion = new Map<number, CriterionWeightRow[]>();
    for (const weight of (weightData ?? []) as CriterionWeightRow[]) {
      const current = weightsByVersion.get(weight.profile_version_id) ?? [];
      current.push(weight);
      weightsByVersion.set(weight.profile_version_id, current);
    }

    return versions.map((version) => {
      const profile = profiles.get(version.profile_id);
      if (!profile) {
        throw new Error(`Profile ${version.profile_id} for active version was not found`);
      }

      return {
        id: profile.id,
        name: profile.name,
        versionId: version.id,
        version: version.version,
        weightingMethod: normalizeWeightingMethod(version.weighting_method),
        cr: Number(version.cr),
        weights: mapWeights(weightsByVersion.get(version.id) ?? []),
        lambdaMax: Number(version.lambda_max),
        ci: Number(version.ci),
        isValid: version.is_valid,
        conversionVersion,
      };
    });
  }

  async listProfileVersions(
    profileId: number,
  ): Promise<ProfileVersionHistoryItem[]> {
    const { data: versionData, error: versionError } = await supabase
      .from("profile_versions")
      .select(
        "id, profile_id, version, active, weighting_method, lambda_max, ci, cr, is_valid, created_at",
      )
      .eq("profile_id", profileId)
      .order("version", { ascending: false });
    throwOnDatabaseError(versionError, "Failed to fetch profile versions");

    const versions = (versionData ?? []) as ProfileVersionRow[];
    if (versions.length === 0) return [];

    const versionIds = versions.map((version) => version.id);
    const [
      { data: pairData, error: pairError },
      { data: weightData, error: weightError },
    ] = await Promise.all([
      supabase
        .from("pair_comparisons")
        .select("profile_version_id, criterion_i, criterion_j, value")
        .in("profile_version_id", versionIds),
      supabase
        .from("criterion_weights")
        .select("profile_version_id, criterion_code, weight")
        .in("profile_version_id", versionIds),
    ]);
    throwOnDatabaseError(pairError, "Failed to fetch profile pair comparisons");
    throwOnDatabaseError(weightError, "Failed to fetch profile version weights");

    const pairsByVersion = new Map<number, PairInput[]>();
    for (const row of (pairData ?? []) as PairComparisonRow[]) {
      const current = pairsByVersion.get(row.profile_version_id) ?? [];
      current.push({
        criterionI: row.criterion_i,
        criterionJ: row.criterion_j,
        value: Number(row.value),
      });
      pairsByVersion.set(row.profile_version_id, current);
    }

    const weightsByVersion = new Map<number, CriterionWeightRow[]>();
    for (const row of (weightData ?? []) as CriterionWeightRow[]) {
      const current = weightsByVersion.get(row.profile_version_id) ?? [];
      current.push(row);
      weightsByVersion.set(row.profile_version_id, current);
    }

    return versions.map((version) => ({
      id: version.id,
      profileId: version.profile_id,
      version: version.version,
      weightingMethod: normalizeWeightingMethod(version.weighting_method),
      active: Boolean(version.active),
      lambdaMax: Number(version.lambda_max),
      ci: Number(version.ci),
      cr: Number(version.cr),
      isValid: Boolean(version.is_valid),
      createdAt: version.created_at ?? "",
      weights: mapWeights(weightsByVersion.get(version.id) ?? []),
      pairs: pairsByVersion.get(version.id) ?? [],
    })) as ProfileVersionHistoryItem[];
  }

  async findProfileById(profileId: number): Promise<ProfileRecord | null> {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, name, created_at")
      .eq("id", profileId)
      .maybeSingle();
    throwOnDatabaseError(error, "Failed to find profile");
    if (!data) return null;

    const profile = data as ProfileRow;
    return {
      id: profile.id,
      name: profile.name,
      createdAt: profile.created_at,
    };
  }

  async createProfile(name: string): Promise<ProfileRecord> {
    const { data, error } = await supabase
      .from("profiles")
      .insert({ name })
      .select("id, name, created_at")
      .single();
    throwOnDatabaseError(error, "Failed to create profile");
    if (!data) throw new Error("Profile insert returned no row");

    const profile = data as ProfileRow;
    return {
      id: profile.id,
      name: profile.name,
      createdAt: profile.created_at,
    };
  }

  async saveProfileVersion(input: ProfileVersionDraft): Promise<number> {
    const pairsPayload = input.pairs.map((pair) => ({
      criterion_i: pair.criterionI,
      criterion_j: pair.criterionJ,
      value: pair.value,
    }));
    const weightsPayload = criterionValues(input.calculation.weights);

    const { data: createdId, error: draftError } = await supabase.rpc(
      "ldss_save_profile_draft",
      {
        p_profile_id: input.profileId,
        p_method: input.calculation.weightingMethod,
        p_lambda_max: input.calculation.lambdaMax,
        p_ci: input.calculation.ci,
        p_cr: input.calculation.cr,
        p_is_valid: input.calculation.isValid,
        p_pairs: pairsPayload,
        p_weights: weightsPayload,
      },
    );
    throwMappedRpcError(draftError, "Failed to save profile draft via RPC");

    const newVersionId = Number(createdId);
    if (!Number.isInteger(newVersionId) || newVersionId <= 0) {
      throw new Error("RPC ldss_save_profile_draft did not return a valid version ID");
    }

    if (!input.active) {
      return newVersionId;
    }

    let expectedActiveVersionId: number | null;
    if (input.expectedActiveVersionId !== undefined) {
      expectedActiveVersionId = input.expectedActiveVersionId;
    } else {
      const { data: currentActive, error: activeError } = await supabase
        .from("profile_versions")
        .select("id")
        .eq("profile_id", input.profileId)
        .eq("active", true)
        .maybeSingle();
      throwOnDatabaseError(activeError, "Failed to read current active version");
      expectedActiveVersionId = currentActive ? Number((currentActive as { id: number }).id) : null;
    }

    return this.activateProfileVersion(
      input.profileId,
      newVersionId,
      expectedActiveVersionId,
    );
  }

  async activateProfileVersion(
    profileId: number,
    targetVersionId: number,
    expectedActiveVersionId: number | null,
  ): Promise<number> {
    const { data: activatedId, error: activateError } = await supabase.rpc(
      "ldss_activate_profile_version",
      {
        p_profile_id: profileId,
        p_target_version_id: targetVersionId,
        p_expected_active_version_id: expectedActiveVersionId,
      },
    );
    throwMappedRpcError(activateError, "Failed to activate profile version via RPC");

    const versionId = Number(activatedId);
    if (!Number.isInteger(versionId) || versionId <= 0) {
      throw new Error("RPC ldss_activate_profile_version did not return a valid version ID");
    }
    return versionId;
  }

  listActiveWithSources(): Promise<LaptopForDecision[]> {
    return this.listDecisionLaptops(true);
  }

  listAllWithSources(): Promise<LaptopForDecision[]> {
    return this.listDecisionLaptops(false);
  }

  private async listDecisionLaptops(activeOnly: boolean): Promise<LaptopForDecision[]> {
    const query = supabase
      .from("laptops")
      .select(
        "id, model, active, price, ram_gb, cpu_score, storage_gb, gpu_score, battery_wh, laptop_sources(laptop_id, kind, url, collected_at)",
      );
    const { data, error } = await (activeOnly ? query.eq("active", true) : query)
      .order("id", { ascending: true });
    throwOnDatabaseError(error, "Failed to fetch decision laptops");

    const rawNumber = (value: number | string | null): number | null => {
      if (value == null || value === "") return null;
      const number = Number(value);
      return Number.isFinite(number) ? number : null;
    };
    return ((data ?? []) as LaptopRow[]).map((laptop) => ({
      id: laptop.id,
      model: laptop.model,
      active: laptop.active,
      values: {
        C1: rawNumber(laptop.price),
        C2: rawNumber(laptop.ram_gb),
        C3: rawNumber(laptop.cpu_score),
        C4: rawNumber(laptop.storage_gb),
        C5: rawNumber(laptop.gpu_score),
        C6: rawNumber(laptop.battery_wh),
      },
      sources: (laptop.laptop_sources ?? []).map(mapLaptopSource),
    }));
  }

  async createSnapshot(snapshot: NewResultSnapshot): Promise<ResultSnapshotDetail> {
    const { data: snapshotData, error: snapshotError } = await supabase
      .from("result_snapshots")
      .insert({
        budget: snapshot.budget,
        profile_id: snapshot.profileId,
        profile_version_id: snapshot.profileVersionId,
        profile_name: snapshot.profileName,
        profile_version: snapshot.profileVersion,
        conversion_version: snapshot.conversionVersion,
        weights: snapshot.weights,
        status: snapshot.status,
      })
      .select("id, created_at")
      .single();
    throwOnDatabaseError(snapshotError, "Failed to create recommendation snapshot");
    if (!snapshotData) throw new Error("Snapshot insert returned no row");

    const snapshotId = String((snapshotData as { id: EntityId }).id);
    const itemRows = snapshot.items.map((item) => ({
      snapshot_id: snapshotId,
      laptop_id: item.laptopId,
      model: item.model ?? null,
      raw_values: item.rawValues,
      normalized_values: item.normalizedValues,
      contributions: item.contributions,
      score: item.score,
      score_display: item.scoreDisplay,
      rank: item.rank,
    }));
    if (itemRows.length > 0) {
      const { error: itemsError } = await supabase
        .from("result_items")
        .insert(itemRows);
      throwOnDatabaseError(itemsError, "Failed to save recommendation items");
    }

    return {
      id: snapshotId,
      budget: snapshot.budget,
      profileName: snapshot.profileName,
      profileVersion: snapshot.profileVersion,
      conversionVersion: snapshot.conversionVersion,
      createdAt: (snapshotData as { created_at: string }).created_at,
      weights: snapshot.weights,
      status: snapshot.status,
      items: snapshot.items,
    };
  }

  async findSnapshotById(snapshotId: string): Promise<ResultSnapshotDetail | null> {
    const { data: snapshotData, error: snapshotError } = await supabase
      .from("result_snapshots")
      .select(
        "id, budget, profile_id, profile_version_id, profile_name, profile_version, conversion_version, created_at, weights, status",
      )
      .eq("id", snapshotId)
      .maybeSingle();
    throwOnDatabaseError(snapshotError, "Failed to find recommendation snapshot");
    if (!snapshotData) return null;

    const snapshot = snapshotData as SnapshotRow;
    const { data: itemData, error: itemError } = await supabase
      .from("result_items")
      .select(
        "id, snapshot_id, laptop_id, model, raw_values, normalized_values, contributions, score, score_display, rank",
      )
      .eq("snapshot_id", snapshotId)
      .order("rank", { ascending: true });
    throwOnDatabaseError(itemError, "Failed to fetch recommendation items");

    const itemRows = (itemData ?? []) as ResultItemRow[];
    const laptopIds = [...new Set(itemRows.map((item) => item.laptop_id))];
    const sourcesByLaptop = new Map<string, LaptopSource[]>();
    if (laptopIds.length > 0) {
      const { data: sourceData, error: sourceError } = await supabase
        .from("laptop_sources")
        .select("laptop_id, kind, url, collected_at")
        .in("laptop_id", laptopIds);
      throwOnDatabaseError(sourceError, "Failed to fetch recommendation sources");

      for (const source of (sourceData ?? []) as LaptopSourceRow[]) {
        const key = String(source.laptop_id);
        const current = sourcesByLaptop.get(key) ?? [];
        current.push(mapLaptopSource(source));
        sourcesByLaptop.set(key, current);
      }
    }

    return {
      id: String(snapshot.id),
      budget: Number(snapshot.budget),
      profileName: snapshot.profile_name,
      profileVersion: Number(snapshot.profile_version),
      conversionVersion: snapshot.conversion_version,
      createdAt: snapshot.created_at,
      weights: readCriterionValues(snapshot.weights, "weights"),
      status: snapshot.status,
      items: itemRows.map((item) => ({
        laptopId: item.laptop_id,
        model: item.model ?? undefined,
        rawValues: readCriterionValues(item.raw_values, "raw_values"),
        normalizedValues: readCriterionValues(
          item.normalized_values,
          "normalized_values",
        ),
        contributions: readCriterionValues(item.contributions, "contributions"),
        score: Number(item.score),
        scoreDisplay: item.score_display,
        rank: Number(item.rank),
        sources: sourcesByLaptop.get(String(item.laptop_id)) ?? [],
      })),
    };
  }
}
