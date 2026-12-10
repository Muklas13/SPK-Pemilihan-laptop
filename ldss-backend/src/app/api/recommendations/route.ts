import { NextResponse } from "next/server";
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

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Format request tidak valid" }, { status: 400 });
  }

  if (typeof payload !== "object" || payload === null) {
    return NextResponse.json(
      { error: "Budget dan profileId wajib diisi" },
      { status: 400 },
    );
  }

  const { budget, profileId } = payload as CreateRecommendationPayload;
  if (
    typeof budget !== "number" ||
    !Number.isFinite(budget) ||
    budget <= 0 ||
    typeof profileId !== "number" ||
    !Number.isInteger(profileId) ||
    profileId <= 0
  ) {
    return NextResponse.json(
      { error: "Budget harus positif dan profileId wajib valid" },
      { status: 400 },
    );
  }

  try {
    const snapshot = await decisionService.generateRecommendation(
      budget,
      profileId,
    );
    return NextResponse.json(snapshot);
  } catch (error) {
    if (error instanceof RecommendationValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof ActiveProfileNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof InvalidActiveProfileError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("Failed to generate recommendation", error);
    return NextResponse.json(
      { error: "Gagal membuat rekomendasi" },
      { status: 500 },
    );
  }
}
