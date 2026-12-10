import { NextResponse } from "next/server";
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

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ snapshotId: string }> },
) {
  const { snapshotId } = await params;
  try {
    return NextResponse.json(
      await decisionService.getSnapshotDetail(snapshotId),
    );
  } catch (error) {
    if (error instanceof RecommendationValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof SnapshotNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("Failed to fetch recommendation snapshot", error);
    return NextResponse.json(
      { error: "Gagal mengambil detail rekomendasi" },
      { status: 500 },
    );
  }
}
