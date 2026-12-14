import { NextResponse } from 'next/server';
import { supabase } from '@/lib/db';
import { verifyPassword, createSessionToken, COOKIE_NAME } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const { username, password } = await request.json();
    if (!username || !password) {
      return NextResponse.json(
        { error: 'Username dan password wajib diisi' },
        { status: 400 },
      );
    }

    const { data: admin, error } = await supabase
      .from('admins')
      .select('*')
      .eq('username', username)
      .eq('active', true)
      .single();

    if (error || !admin || !(await verifyPassword(password, admin.password_hash))) {
      return NextResponse.json(
        { error: 'Username atau password salah' },
        { status: 401 },
      );
    }

    const isProd = process.env.NODE_ENV === 'production';
    const token = createSessionToken({ id: admin.id, username: admin.username });
    const response = NextResponse.json({
      message: 'Login berhasil',
      admin: { id: admin.id, username: admin.username },
    });

    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: isProd ? 'none' : 'lax',
      secure: isProd,
      path: '/',
      maxAge: 86400,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server' },
      { status: 500 },
    );
  }
}