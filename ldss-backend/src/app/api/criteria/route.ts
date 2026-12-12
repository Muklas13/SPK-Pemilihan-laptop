import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/db';
import { getAdminSession } from '../../../lib/auth';

export async function GET() {
  const { data, error } = await supabase.from('criteria').select('*').order('code', { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ criteria: data });
}

export async function PUT(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { code, name, unit, conversion_version } = await request.json();
    if (!code) return NextResponse.json({ error: 'Kode kriteria (C1-C6) wajib diisi' }, { status: 400 });

    const { data, error } = await supabase
      .from('criteria')
      .update({ name, unit, conversion_version })
      .eq('code', code)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ message: 'Kriteria diperbarui', criterion: data });
  } catch {
    return NextResponse.json({ error: 'Format request tidak valid' }, { status: 400 });
  }
}