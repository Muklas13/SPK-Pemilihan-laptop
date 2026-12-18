import { NextResponse } from 'next/server';
import { supabase } from '@/lib/db';
import { verifyPassword, createSessionToken, COOKIE_NAME } from '@/lib/auth';
import { applyCorsHeaders, handlePreflight } from '@/lib/cors';

export function OPTIONS(request: Request) {
  return handlePreflight(request);
}

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  try {
    const { username, password } = await request.json();
    if (!username || !password) {
      return applyCorsHeaders(
        NextResponse.json(
          { error: 'Username dan password wajib diisi' },
          { status: 400 },
        ),
        origin,
      );
    }

    const { data: admin, error } = await supabase
      .from('admins')
      .select('*')
      .eq('username', username)
      .eq('active', true)
      .single();

    if (error || !admin || !(await verifyPassword(password, admin.password_hash))) {
      return applyCorsHeaders(
        NextResponse.json(
          { error: 'Username atau password salah' },
          { status: 401 },
        ),
        origin,
      );
    }

    const isProd = process.env.NODE_ENV === 'production';
    const token = createSessionToken({ id: admin.id, username: admin.username });
    const response = NextResponse.json({
      message: 'Login berhasil',
      token,
      admin: { id: admin.id, username: admin.username },
    });

    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: isProd ? 'none' : 'lax',
      secure: isProd,
      path: '/',
      maxAge: 86400,
    });

    return applyCorsHeaders(response, origin);
  } catch {
    return applyCorsHeaders(
      NextResponse.json(
        { error: 'Terjadi kesalahan pada server' },
        { status: 500 },
      ),
      origin,
    );
  }
}