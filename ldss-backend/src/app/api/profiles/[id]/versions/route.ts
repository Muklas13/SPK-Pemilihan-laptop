import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { applyCorsHeaders, handlePreflight } from '@/lib/cors';
import {
  ProfileNotFoundError,
  ProfileService,
  ProfileValidationError,
  ProfileVersionActivationError,
  ProfileVersionConflictError,
  WeightingMethodPersistenceError,
} from '@/lib/profileService';
import { SupabaseRepositories } from '@/lib/supabaseRepositories';

const repositories = new SupabaseRepositories();
const profileService = new ProfileService(repositories);

export function OPTIONS(request: Request) {
  return handlePreflight(request);
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const origin = request.headers.get('origin');
  const session = await getAdminSession(request);
  if (!session) {
    return applyCorsHeaders(
      NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
      origin,
    );
  }

  const { id } = await params;
  const profileId = Number(id);

  if (!Number.isInteger(profileId) || profileId <= 0) {
    return applyCorsHeaders(
      NextResponse.json({ error: 'ID profil tidak valid' }, { status: 400 }),
      origin,
    );
  }

  try {
    const profile = await repositories.findProfileById(profileId);
    if (!profile) {
      return applyCorsHeaders(
        NextResponse.json({ error: 'Profil tidak ditemukan' }, { status: 404 }),
        origin,
      );
    }

    const versions =
      typeof profileService.getProfileVersions === 'function'
        ? await profileService.getProfileVersions(profileId)
        : await repositories.listProfileVersions(profileId);

    return applyCorsHeaders(
      NextResponse.json({ profile, versions }),
      origin,
    );
  } catch (error) {
    console.error('Failed to fetch profile versions:', error);
    return applyCorsHeaders(
      NextResponse.json(
        { error: 'Gagal mengambil riwayat versi profil' },
        { status: 500 },
      ),
      origin,
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const origin = request.headers.get('origin');
  const session = await getAdminSession(request);
  if (!session) {
    return applyCorsHeaders(
      NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
      origin,
    );
  }

  const { id } = await params;
  const profileId = Number(id);
  if (!Number.isInteger(profileId) || profileId <= 0) {
    return applyCorsHeaders(
      NextResponse.json({ error: 'ID profil tidak valid' }, { status: 400 }),
      origin,
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return applyCorsHeaders(
      NextResponse.json({ error: 'Body JSON tidak valid' }, { status: 400 }),
      origin,
    );
  }

  try {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new ProfileValidationError('Body harus berupa objek JSON.');
    }
    const { dryRun, activate, active, pairs, weightingMethod, expectedActiveVersionId } = payload as Record<string, unknown>;
    if ([dryRun, activate, active].some((flag) => flag !== undefined && typeof flag !== 'boolean')) {
      throw new ProfileValidationError('dryRun dan activate harus berupa boolean.');
    }
    if (weightingMethod !== undefined && weightingMethod !== 'COLUMN_MEAN' &&
        weightingMethod !== 'GEOMETRIC_MEAN') {
      throw new ProfileValidationError('Metode pembobotan tidak dikenali.');
    }
    if (
      expectedActiveVersionId !== undefined &&
      expectedActiveVersionId !== null &&
      (!Number.isInteger(expectedActiveVersionId) || (expectedActiveVersionId as number) <= 0)
    ) {
      throw new ProfileValidationError('expectedActiveVersionId harus berupa integer positif atau null.');
    }

    const result = await profileService.createProfileVersion(
      profileId,
      Array.isArray(pairs) ? pairs : [],
      (activate ?? active) === true,
      {
        dryRun: dryRun === true,
        weightingMethod,
        expectedActiveVersionId: expectedActiveVersionId as number | null | undefined,
      },
    );

    return applyCorsHeaders(
      NextResponse.json(result, { status: dryRun ? 200 : 201 }),
      origin,
    );
  } catch (error) {
    if (
      error instanceof WeightingMethodPersistenceError ||
      error instanceof ProfileVersionConflictError
    ) {
      return applyCorsHeaders(
        NextResponse.json({ error: error.message }, { status: 409 }),
        origin,
      );
    }
    if (error instanceof ProfileVersionActivationError) {
      return applyCorsHeaders(
        NextResponse.json(
          { error: error.message, ...error.result },
          { status: 400 },
        ),
        origin,
      );
    }
    if (error instanceof ProfileNotFoundError) {
      return applyCorsHeaders(
        NextResponse.json({ error: error.message }, { status: 404 }),
        origin,
      );
    }
    if (error instanceof ProfileValidationError) {
      return applyCorsHeaders(
        NextResponse.json({ error: error.message }, { status: 400 }),
        origin,
      );
    }
    console.error('Failed to create profile version:', error);
    return applyCorsHeaders(
      NextResponse.json(
        { error: 'Gagal menyimpan versi profil' },
        { status: 500 },
      ),
      origin,
    );
  }
}
