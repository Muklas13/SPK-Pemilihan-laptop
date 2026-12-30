import { NextResponse } from 'next/server';
import { supabase } from '@/lib/db';
import { getAdminSession } from '@/lib/auth';
import { applyCorsHeaders, handlePreflight } from '@/lib/cors';
import { isInvalidPositiveNumber, parseLaptopId } from '@/lib/laptopValidation';

const ALLOWED_UPDATE_FIELDS = [
  'sku',
  'brand',
  'model',
  'price',
  'ram_gb',
  'cpu_score',
  'storage_gb',
  'gpu_score',
  'battery_wh',
  'active',
] as const;

export function OPTIONS(request: Request) {
  return handlePreflight(request);
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const origin = request.headers.get('origin');
  const { id: rawId } = await params;
  const id = parseLaptopId(rawId);
  if (id === null) {
    return applyCorsHeaders(
      NextResponse.json({ error: 'ID laptop tidak valid' }, { status: 400 }),
      origin,
    );
  }
  const session = await getAdminSession(request);

  let query = supabase
    .from('laptops')
    .select('*, laptop_sources(*)')
    .eq('id', id);

  if (!session) {
    query = query.eq('active', true);
  }

  const { data, error } = await query.single();

  if (error || !data) {
    return applyCorsHeaders(
      NextResponse.json({ error: 'Laptop tidak ditemukan' }, { status: 404 }),
      origin,
    );
  }

  return applyCorsHeaders(NextResponse.json({ laptop: data }), origin);
}

export async function PUT(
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

  const { id: rawId } = await params;
  const id = parseLaptopId(rawId);
  if (id === null) {
    return applyCorsHeaders(
      NextResponse.json({ error: 'ID laptop tidak valid' }, { status: 400 }),
      origin,
    );
  }
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return applyCorsHeaders(
      NextResponse.json({ error: 'Body JSON tidak valid' }, { status: 400 }),
      origin,
    );
  }

  const numericFields = [
    body.price,
    body.ram_gb,
    body.cpu_score,
    body.storage_gb,
    body.gpu_score,
    body.battery_wh,
  ];
  if (numericFields.some(isInvalidPositiveNumber)) {
    return applyCorsHeaders(
      NextResponse.json(
        { error: 'Nilai kriteria harus berupa angka lebih dari 0' },
        { status: 400 },
      ),
      origin,
    );
  }

  if (body.active !== undefined && typeof body.active !== 'boolean') {
    return applyCorsHeaders(
      NextResponse.json({ error: 'Status active harus boolean' }, { status: 400 }),
      origin,
    );
  }

  const updatePayload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  for (const field of ALLOWED_UPDATE_FIELDS) {
    if (body[field] !== undefined) {
      updatePayload[field] = body[field];
    }
  }

  const { data, error } = await supabase
    .from('laptops')
    .update(updatePayload)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    if (error.code === '23505') {
      return applyCorsHeaders(
        NextResponse.json({ error: 'SKU sudah digunakan laptop lain' }, { status: 409 }),
        origin,
      );
    }
    return applyCorsHeaders(
      NextResponse.json({ error: error.message }, { status: 500 }),
      origin,
    );
  }

  return applyCorsHeaders(
    NextResponse.json({ message: 'Data laptop diperbarui', laptop: data }),
    origin,
  );
}

export async function PATCH(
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

  const { id: rawId } = await params;
  const id = parseLaptopId(rawId);
  if (id === null) {
    return applyCorsHeaders(
      NextResponse.json({ error: 'ID laptop tidak valid' }, { status: 400 }),
      origin,
    );
  }
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return applyCorsHeaders(
      NextResponse.json({ error: 'Body JSON tidak valid' }, { status: 400 }),
      origin,
    );
  }

  const { active } = body;
  if (typeof active !== 'boolean') {
    return applyCorsHeaders(
      NextResponse.json({ error: 'Status active harus boolean' }, { status: 400 }),
      origin,
    );
  }

  const { data, error } = await supabase
    .from('laptops')
    .update({ active, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    return applyCorsHeaders(
      NextResponse.json({ error: error.message }, { status: 500 }),
      origin,
    );
  }

  return applyCorsHeaders(
    NextResponse.json({
      message: `Laptop ${active ? 'diaktifkan' : 'dinonaktifkan'}`,
      laptop: data,
    }),
    origin,
  );
}