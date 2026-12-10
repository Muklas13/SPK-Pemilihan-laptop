import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import {
  ProfileNotFoundError,
  ProfileService,
  ProfileValidationError,
  ProfileVersionActivationError,
} from "@/lib/profileService";
import { SupabaseRepositories } from "@/lib/supabaseRepositories";
import type { CriterionCode, PairInput } from "@/types/ldss";

const profileService = new ProfileService(new SupabaseRepositories());
const CRITERIA = new Set<CriterionCode>(["C1", "C2", "C3", "C4", "C5", "C6"]);

function isPairInput(value: unknown): value is PairInput {
  if (typeof value !== "object" || value === null) return false;
  const pair = value as Record<string, unknown>;
  return (
    typeof pair.criterionI === "string" &&
    CRITERIA.has(pair.criterionI as CriterionCode) &&
    typeof pair.criterionJ === "string" &&
    CRITERIA.has(pair.criterionJ as CriterionCode) &&
    typeof pair.value === "number"
  );
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const profileId = Number(id);
  if (!Number.isInteger(profileId) || profileId <= 0) {
    return NextResponse.json({ error: "ID profil tidak valid" }, { status: 400 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Format request tidak valid" }, { status: 400 });
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    !Array.isArray((payload as { pairs?: unknown }).pairs) ||
    !(payload as { pairs: unknown[] }).pairs.every(isPairInput) ||
    typeof (payload as { activate?: unknown }).activate !== "boolean"
  ) {
    return NextResponse.json(
      { error: "Request harus berisi 15 pasangan dan flag activate" },
      { status: 400 },
    );
  }

  try {
    const result = await profileService.createProfileVersion(
      profileId,
      (payload as { pairs: PairInput[] }).pairs,
      (payload as { activate: boolean }).activate,
    );
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof ProfileVersionActivationError) {
      return NextResponse.json(
        { error: error.message, ...error.result },
        { status: 400 },
      );
    }
    if (error instanceof ProfileNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof ProfileValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Failed to create profile version", error);
    return NextResponse.json(
      { error: "Gagal menyimpan versi profil" },
      { status: 500 },
    );
  }
}