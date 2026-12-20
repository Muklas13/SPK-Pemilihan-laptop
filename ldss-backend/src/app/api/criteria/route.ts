import { NextResponse } from 'next/server';
import { supabase } from '@/lib/db';
import { getAdminSession } from '@/lib/auth';
import { applyCorsHeaders, handlePreflight } from '@/lib/cors';

export function OPTIONS(request: Request) {
  return handlePreflight(request);
}

export async function GET(request: Request) {
  const origin = request.headers.get('origin');
  const { data, error } = await supabase.from('criteria').select('*').order('code', { ascending: true });
  if (error) {
    return applyCorsHeaders(
      NextResponse.json({ error: error.message }, { status: 500 }),
      origin,
    );
  }
  return applyCorsHeaders(NextResponse.json({ criteria: data }), origin);
}

export async function PUT(request: Request) {
  const origin = request.headers.get('origin');
  const session = await getAdminSession(request);
  if (!session) {
    return applyCorsHeaders(
      NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
      origin,
    );
  }

  try {
    const { code, name, unit, conversion_version } = await request.json();
    if (!code) {
      return applyCorsHeaders(
        NextResponse.json({ error: 'Kode kriteria (C1-C6) wajib diisi' }, { status: 400 }),
        origin,
      );
    }

    const { data, error } = await supabase
      .from('criteria')
      .update({ name, unit, conversion_version })
      .eq('code', code)
      .select()
      .single();

    if (error) {
      return applyCorsHeaders(
        NextResponse.json({ error: error.message }, { status: 500 }),
        origin,
      );
    }
    return applyCorsHeaders(
      NextResponse.json({ message: 'Kriteria diperbarui', criterion: data }),
      origin,
    );
  } catch {
    return applyCorsHeaders(
      NextResponse.json({ error: 'Format request tidak valid' }, { status: 400 }),
      origin,
    );
  }
}