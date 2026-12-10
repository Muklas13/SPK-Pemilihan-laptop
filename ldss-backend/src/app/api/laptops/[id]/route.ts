import { NextResponse } from 'next/server';
import { supabase } from '../../../../lib/db';
import { getAdminSession } from '../../../../lib/auth';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data, error } = await supabase
    .from('laptops')
    .select('*, laptop_sources(*)')
    .eq('id', id)
    .single();

  if (error || !data) return NextResponse.json({ error: 'Laptop tidak ditemukan' }, { status: 404 });
  return NextResponse.json({ laptop: data });
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const body = await request.json();
  const { price, ram_gb, cpu_score, storage_gb, gpu_score, battery_wh } = body;

  const numericFields = [price, ram_gb, cpu_score, storage_gb, gpu_score, battery_wh];
  if (numericFields.some((val) => val !== undefined && (typeof val !== 'number' || val <= 0))) {
    return NextResponse.json({ error: 'Nilai kriteria harus lebih dari 0' }, { status: 400 });
  }

  const { data, error } = await supabase
    .from('laptops')
    .update({ ...body, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    if (error.code === '23505') return NextResponse.json({ error: 'SKU sudah digunakan laptop lain' }, { status: 409 });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ message: 'Data laptop diperbarui', laptop: data });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const { active } = await request.json();
  if (typeof active !== 'boolean') return NextResponse.json({ error: 'Status active harus boolean' }, { status: 400 });

  const { data, error } = await supabase
    .from('laptops')
    .update({ active, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ message: `Laptop ${active ? 'diaktifkan' : 'dinonaktifkan'}`, laptop: data });
}