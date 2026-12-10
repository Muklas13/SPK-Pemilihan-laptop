import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { ProfileService, ProfileValidationError } from "@/lib/profileService";
import { SupabaseRepositories } from "@/lib/supabaseRepositories";
import type { CreateProfilePayload } from "@/types/ldss";

const profileService = new ProfileService(new SupabaseRepositories());

export async function GET() {
  try {
    return NextResponse.json(await profileService.getActiveProfiles());
  } catch (error) {
    console.error("Failed to fetch active profiles", error);
    return NextResponse.json(
      { error: "Gagal mengambil daftar profil aktif" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
    typeof (payload as CreateProfilePayload).name !== "string"
  ) {
    return NextResponse.json(
      { error: "Nama profil wajib berupa teks" },
      { status: 400 },
    );
  }

  try {
    const profile = await profileService.createProfile(
      (payload as CreateProfilePayload).name,
    );
    return NextResponse.json({ profile }, { status: 201 });
  } catch (error) {
    if (error instanceof ProfileValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Failed to create profile", error);
    return NextResponse.json(
      { error: "Gagal membuat profil" },
      { status: 500 },
    );
  }
}