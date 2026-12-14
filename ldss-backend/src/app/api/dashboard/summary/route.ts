import { NextResponse } from "next/server";
import { supabase } from "@/lib/db";

export async function GET() {
  try {
    const [
      { count: totalLaptops, error: laptopErr },
      { count: activeLaptops, error: activeLaptopErr },
      { count: totalCriteria, error: criteriaErr },
      { count: totalProfiles, error: profileErr },
      { count: totalSnapshots, error: snapshotErr },
    ] = await Promise.all([
      supabase.from("laptops").select("*", { count: "exact", head: true }),
      supabase.from("laptops").select("*", { count: "exact", head: true }).eq("active", true),
      supabase.from("criteria").select("*", { count: "exact", head: true }),
      supabase.from("profiles").select("*", { count: "exact", head: true }),
      supabase.from("result_snapshots").select("*", { count: "exact", head: true }),
    ]);

    const firstError = laptopErr || activeLaptopErr || criteriaErr || profileErr || snapshotErr;
    if (firstError) {
      return NextResponse.json({ message: firstError.message }, { status: 500 });
    }

    return NextResponse.json({
      totalLaptops: totalLaptops ?? 0,
      activeLaptops: activeLaptops ?? 0,
      totalCriteria: totalCriteria ?? 0,
      totalProfiles: totalProfiles ?? 0,
      totalSnapshots: totalSnapshots ?? 0,
    });
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Failed to load dashboard summary" },
      { status: 500 }
    );
  }
}