import { NextResponse } from 'next/server';
import { supabase } from '@/lib/db';
import { getAdminSession } from '@/lib/auth';
import { applyCorsHeaders, handlePreflight } from '@/lib/cors';

export function OPTIONS(request: Request) {
  return handlePreflight(request);
}

export async function GET(request: Request) {
  const origin = request.headers.get('origin');
  const { searchParams } = new URL(request.url);
  const includeInactive = searchParams.get('all') === 'true';

  if (includeInactive) {
    const session = await getAdminSession(request);
    if (!session) {
      return applyCorsHeaders(
        NextResponse.json(
          { error: 'Unauthorized: Akses semua data laptop hanya untuk admin' },
          { status: 401 },
        ),
        origin,
      );
    }
  }

  let query = supabase
    .from('laptops')
    .select('*, laptop_sources(*)')
    .order('id', { ascending: true });

  if (!includeInactive) {
    query = query.eq('active', true);
  }

  const { data, error } = await query;
  if (error) {
    return applyCorsHeaders(
      NextResponse.json({ error: error.message }, { status: 500 }),
      origin,
    );
  }
  return applyCorsHeaders(NextResponse.json({ laptops: data }), origin);
}

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  const session = await getAdminSession(request);
  if (!session) {
    return applyCorsHeaders(
      NextResponse.json(
        { error: 'Unauthorized: Silakan login admin terlebih dahulu' },
        { status: 401 },
      ),
      origin,
    );
  }

  try {
    const body = await request.json();
    const {
      brand,
      model,
      sku,
      price,
      ram_gb,
      cpu_model,
      cpu_score,
      storage_type,
      storage_gb,
      gpu_model,
      gpu_score,
      battery_wh,
      availability = 'Tersedia',
      active = true,
      sources = [],
    } = body;

    if (
      !brand?.trim() ||
      !model?.trim() ||
      !sku?.trim() ||
      !cpu_model?.trim() ||
      !storage_type?.trim() ||
      !gpu_model?.trim()
    ) {
      return applyCorsHeaders(
        NextResponse.json({ error: 'Semua kolom teks wajib diisi' }, { status: 400 }),
        origin,
      );
    }

    const numericFields = [price, ram_gb, cpu_score, storage_gb, gpu_score, battery_wh];
    if (
      numericFields.some(
        (val) => typeof val !== 'number' || !Number.isFinite(val) || val <= 0,
      )
    ) {
      return applyCorsHeaders(
        NextResponse.json(
          { error: 'Seluruh nilai kriteria harus lebih dari 0' },
          { status: 400 },
        ),
        origin,
      );
    }

    const { data: laptop, error } = await supabase
      .from('laptops')
      .insert({
        brand: brand.trim(),
        model: model.trim(),
        sku: sku.trim(),
        price,
        ram_gb,
        cpu_model: cpu_model.trim(),
        cpu_score,
        storage_type: storage_type.trim(),
        storage_gb,
        gpu_model: gpu_model.trim(),
        gpu_score,
        battery_wh,
        availability,
        active,
      })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        return applyCorsHeaders(
          NextResponse.json(
            { error: 'SKU laptop sudah terdaftar (duplikat)' },
            { status: 409 },
          ),
          origin,
        );
      }
      return applyCorsHeaders(
        NextResponse.json({ error: error.message }, { status: 500 }),
        origin,
      );
    }

    if (Array.isArray(sources) && sources.length > 0) {
      const sourceRows = sources.map(
        (s: { kind: string; url: string; collected_at: string; availability?: string }) => ({
          laptop_id: laptop.id,
          kind: s.kind,
          url: s.url,
          collected_at: s.collected_at,
          availability: s.availability || availability,
        }),
      );

      const { error: sourceError } = await supabase
        .from('laptop_sources')
        .insert(sourceRows);

      if (sourceError) {
        await supabase.from('laptops').delete().eq('id', laptop.id);
        return applyCorsHeaders(
          NextResponse.json(
            { error: `Gagal menyimpan sumber laptop: ${sourceError.message}` },
            { status: 500 },
          ),
          origin,
        );
      }
    }

    return applyCorsHeaders(
      NextResponse.json(
        { message: 'Laptop berhasil ditambahkan', laptop },
        { status: 201 },
      ),
      origin,
    );
  } catch {
    return applyCorsHeaders(
      NextResponse.json({ error: 'Format data tidak valid' }, { status: 400 }),
      origin,
    );
  }
}