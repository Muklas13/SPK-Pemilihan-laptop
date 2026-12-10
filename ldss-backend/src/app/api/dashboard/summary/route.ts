import { NextResponse } from 'next/server';
import { supabase } from '@/lib/db';
import { getAdminSession } from '@/lib/auth';

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const [laptopsRes, criteriaRes, profilesRes, snapshotsRes] = await Promise.all([
    supabase.from('laptops').select('id, active'),
    supabase.from('criteria').select('code', { count: 'exact', head: true }),
    supabase
      .from('profile_versions')
      .select('id, profile_id, version, cr, active, profiles(name)')
      .eq('active', true),
    supabase.from('result_snapshots').select('id', { count: 'exact', head: true }),
  ]);

  if (laptopsRes.error || criteriaRes.error || profilesRes.error || snapshotsRes.error) {
    return NextResponse.json(
      { error: 'Gagal mengambil ringkasan dashboard' },
      { status: 500 }
    );
  }

  const allLaptops = laptopsRes.data || [];
  const activeLaptopsCount = allLaptops.filter((l) => l.active).length;

  return NextResponse.json({
    total_laptops: allLaptops.length,
    active_laptops: activeLaptopsCount,
    total_criteria: criteriaRes.count || 0,
    active_profile_versions: profilesRes.data || [],
    total_snapshots: snapshotsRes.count || 0,
  });
}