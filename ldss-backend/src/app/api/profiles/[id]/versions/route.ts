import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { SupabaseRepositories } from '@/lib/supabaseRepositories';

const repositories = new SupabaseRepositories();

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const profileId = Number(id);

  if (!Number.isInteger(profileId) || profileId <= 0) {
    return NextResponse.json({ error: 'ID profil tidak valid' }, { status: 400 });
  }

  try {
    const profile = await repositories.findProfileById(profileId);
    if (!profile) {
      return NextResponse.json({ error: 'Profil tidak ditemukan' }, { status: 404 });
    }

    const versions = await repositories.listProfileVersions(profileId);
    return NextResponse.json({ profile, versions });
  } catch (error) {
    console.error('Failed to fetch profile versions:', error);
    return NextResponse.json(
      { error: 'Gagal mengambil riwayat versi profil' },
      { status: 500 },
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const profileId = Number(id);
  if (!Number.isInteger(profileId) || profileId <= 0) {
    return NextResponse.json({ error: 'ID profil tidak valid' }, { status: 400 });
  }

  try {
    const profile = await repositories.findProfileById(profileId);
    if (!profile) {
      return NextResponse.json({ error: 'Profil tidak ditemukan' }, { status: 404 });
    }

    const body = await request.json();
    await repositories.saveProfileVersion({
      profileId,
      active: Boolean(body.active),
      pairs: Array.isArray(body.pairs) ? body.pairs : [],
      calculation: body.calculation,
    });

    return NextResponse.json(
      { message: 'Versi profil berhasil disimpan' },
      { status: 201 },
    );
  } catch (error) {
    console.error('Failed to save profile version:', error);
    return NextResponse.json(
      { error: 'Gagal menyimpan versi profil' },
      { status: 400 },
    );
  }
}