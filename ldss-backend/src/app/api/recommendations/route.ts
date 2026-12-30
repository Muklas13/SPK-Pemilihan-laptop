import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { applyCorsHeaders, handlePreflight } from "@/lib/cors";
import {
  ActiveProfileNotFoundError,
  DecisionService,
  InvalidActiveProfileError,
  RecommendationValidationError,
} from "@/lib/decisionService";
import { SupabaseRepositories } from "@/lib/supabaseRepositories";
import type { CreateRecommendationPayload } from "@/types/ldss";

const repositories = new SupabaseRepositories();
const decisionService = new DecisionService(
  repositories,
  repositories,
  repositories,
);

export function OPTIONS(request: Request) {
  return handlePreflight(request);
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return applyCorsHeaders(
      NextResponse.json({ error: "Format request tidak valid" }, { status: 400 }),
      origin,
    );
  }

  if (typeof payload !== "object" || payload === null) {
    return applyCorsHeaders(
      NextResponse.json(
        { error: "Budget dan profileId wajib diisi" },
        { status: 400 },
      ),
      origin,
    );
  }

  const { budget, profileId, dryRun, profileVersionId } = payload as CreateRecommendationPayload;
  if (
    typeof budget !== "number" ||
    !Number.isFinite(budget) ||
    budget <= 0 ||
    typeof profileId !== "number" ||
    !Number.isInteger(profileId) ||
    profileId <= 0 ||
    (dryRun !== undefined && typeof dryRun !== "boolean")
  ) {
    return applyCorsHeaders(
      NextResponse.json(
        { error: "Budget harus positif dan profileId wajib valid" },
        { status: 400 },
      ),
      origin,
    );
  }

  try {
    if (dryRun === true) {
      if (!(await getAdminSession(request))) {
        return applyCorsHeaders(NextResponse.json({ error: "Sesi administrator diperlukan." }, { status: 401 }), origin);
      }
      if (typeof profileVersionId !== "number" || !Number.isInteger(profileVersionId) || profileVersionId <= 0) {
        return applyCorsHeaders(NextResponse.json({ error: "Versi profil wajib valid." }, { status: 400 }), origin);
      }
      const preview = await decisionService.simulateRecommendation(budget, profileId, profileVersionId);
      return applyCorsHeaders(NextResponse.json(preview), origin);
    }
    const snapshot = await decisionService.generateRecommendation(budget, profileId);
    return applyCorsHeaders(NextResponse.json(snapshot), origin);
  } catch (error) {
    if (error instanceof RecommendationValidationError) {
      return applyCorsHeaders(
        NextResponse.json({ error: error.message }, { status: 400 }),
        origin,
      );
    }
    if (error instanceof ActiveProfileNotFoundError) {
      return applyCorsHeaders(
        NextResponse.json({ error: error.message }, { status: 404 }),
        origin,
      );
    }
    if (error instanceof InvalidActiveProfileError) {
      return applyCorsHeaders(
        NextResponse.json({ error: error.message }, { status: 409 }),
        origin,
      );
    }
    console.error("Failed to generate recommendation", error);
    return applyCorsHeaders(
      NextResponse.json(
        { error: "Gagal membuat rekomendasi" },
        { status: 500 },
      ),
      origin,
    );
  }
}
