import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { applyCorsHeaders, handlePreflight } from "@/lib/cors";
import { SupabaseRepositories } from "@/lib/supabaseRepositories";

export async function OPTIONS(request: Request) {
  return handlePreflight(request);
}

export async function GET(request: Request) {
  const origin = request.headers.get("origin");
  const session = await getAdminSession(request);
  if (!session) {
    return applyCorsHeaders(
      NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      origin,
    );
  }

  try {
    const repo = new SupabaseRepositories();
    const [activeLaptops, activeProfiles] = await Promise.all([
      repo.listActiveWithSources(),
      repo.listActiveProfiles(),
    ]);

    const validProfiles = activeProfiles.filter((profile) => profile.isValid);

    return applyCorsHeaders(
      NextResponse.json({
        activeLaptops: activeLaptops.length,
        validProfiles: validProfiles.length,
      }),
      origin,
    );
  } catch (error) {
    return applyCorsHeaders(
      NextResponse.json(
        {
          message:
            error instanceof Error
              ? error.message
              : "Failed to load dashboard summary",
        },
        { status: 500 },
      ),
      origin,
    );
  }
}