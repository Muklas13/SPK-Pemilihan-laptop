import { NextResponse } from 'next/server';
import { supabase } from '@/lib/db';

export async function GET() {
  try {
    const [
      { count: totalLaptops, error: errLaptop },
      { count: totalCriteria, error: errCriteria },
      { count: totalProfiles, error: errProfile },
    ] = await Promise.all([
      // Sesuaikan nama tabel ('laptops', 'criteria', 'profile_versions') dengan skema Supabase kamu
      supabase.from('laptops').select('*', { count: 'exact', head: true }),
      supabase.from('criteria').select('*', { count: 'exact', head: true }),
      supabase.from('profile_versions').select('*', { count: 'exact', head: true }),
    ]);

    if (errLaptop || errCriteria || errProfile) {
      throw new Error(
        errLaptop?.message || errCriteria?.message || errProfile?.message
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        totalLaptops: totalLaptops ?? 0,
        totalCriteria: totalCriteria ?? 0,
        totalProfiles: totalProfiles ?? 0,
      },
    });
  } catch (error) {
    console.error('Error fetching dashboard summary:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal mengambil ringkasan dashboard' },
      { status: 500 }
    );
  }
}