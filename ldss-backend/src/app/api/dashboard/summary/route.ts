import { NextResponse } from "next/server";
import { SupabaseRepositories } from "@/lib/supabaseRepositories";

export async function GET() {
  try {
    const repo = new SupabaseRepositories();
    const [activeLaptops, activeProfiles] = await Promise.all([
      repo.listActiveWithSources(),
      repo.listActiveProfiles(),
    ]);

    const validProfiles = activeProfiles.filter((profile) => profile.isValid);

    return NextResponse.json({
      activeLaptops,
      validProfiles,
    });
  } catch (error) {
    return NextResponse.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "Failed to load dashboard summary",
      },
      { status: 500 },
    );
  }
}