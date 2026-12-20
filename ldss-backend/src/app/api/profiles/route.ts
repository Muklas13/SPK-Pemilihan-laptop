import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { applyCorsHeaders, handlePreflight } from "@/lib/cors";
import { ProfileService, ProfileValidationError } from "@/lib/profileService";
import { SupabaseRepositories } from "@/lib/supabaseRepositories";
import type { CreateProfilePayload } from "@/types/ldss";

const profileService = new ProfileService(new SupabaseRepositories());

export function OPTIONS(request: Request) {
  return handlePreflight(request);
}

export async function GET(request: Request) {
  const origin = request.headers.get("origin");
  try {
    return applyCorsHeaders(
      NextResponse.json(await profileService.getActiveProfiles()),
      origin,
    );
  } catch (error) {
    console.error("Failed to fetch active profiles", error);
    return applyCorsHeaders(
      NextResponse.json(
        { error: "Gagal mengambil daftar profil aktif" },
        { status: 500 },
      ),
      origin,
    );
  }
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const session = await getAdminSession(request);
  if (!session) {
    return applyCorsHeaders(
      NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      origin,
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return applyCorsHeaders(
      NextResponse.json({ error: "Format request tidak valid" }, { status: 400 }),
      origin,
    );
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    typeof (payload as CreateProfilePayload).name !== "string"
  ) {
    return applyCorsHeaders(
      NextResponse.json(
        { error: "Nama profil wajib berupa teks" },
        { status: 400 },
      ),
      origin,
    );
  }

  try {
    const profile = await profileService.createProfile(
      (payload as CreateProfilePayload).name,
    );
    return applyCorsHeaders(
      NextResponse.json({ profile }, { status: 201 }),
      origin,
    );
  } catch (error) {
    if (error instanceof ProfileValidationError) {
      return applyCorsHeaders(
        NextResponse.json({ error: error.message }, { status: 400 }),
        origin,
      );
    }
    console.error("Failed to create profile", error);
    return applyCorsHeaders(
      NextResponse.json(
        { error: "Gagal membuat profil" },
        { status: 500 },
      ),
      origin,
    );
  }
}