import { NextResponse } from "next/server";
import { applyCorsHeaders, handlePreflight } from "@/lib/cors";
import {
  DecisionService,
  RecommendationValidationError,
  SnapshotNotFoundError,
} from "@/lib/decisionService";
import { SupabaseRepositories } from "@/lib/supabaseRepositories";

const repositories = new SupabaseRepositories();
const decisionService = new DecisionService(
  repositories,
  repositories,
  repositories,
);

export function OPTIONS(request: Request) {
  return handlePreflight(request);
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ snapshotId: string }> },
) {
  const origin = request.headers.get("origin");
  const { snapshotId } = await params;
  try {
    return applyCorsHeaders(
      NextResponse.json(await decisionService.getSnapshotDetail(snapshotId)),
      origin,
    );
  } catch (error) {
    if (error instanceof RecommendationValidationError) {
      return applyCorsHeaders(
        NextResponse.json({ error: error.message }, { status: 400 }),
        origin,
      );
    }
    if (error instanceof SnapshotNotFoundError) {
      return applyCorsHeaders(
        NextResponse.json({ error: error.message }, { status: 404 }),
        origin,
      );
    }
    console.error("Failed to fetch recommendation snapshot", error);
    return applyCorsHeaders(
      NextResponse.json(
        { error: "Gagal mengambil detail rekomendasi" },
        { status: 500 },
      ),
      origin,
    );
  }
}
