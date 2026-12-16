import { NextResponse } from 'next/server';
import { COOKIE_NAME } from '@/lib/auth';
import { applyCorsHeaders, handlePreflight } from '@/lib/cors';

export function OPTIONS(request: Request) {
  return handlePreflight(request);
}

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  const isProd = process.env.NODE_ENV === 'production';
  const response = NextResponse.json({ message: 'Logout berhasil' });

  response.cookies.set(COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    path: '/',
    maxAge: 0,
  });

  return applyCorsHeaders(response, origin);
}