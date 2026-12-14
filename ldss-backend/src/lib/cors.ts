import { NextResponse } from 'next/server';

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
];

export function getAllowedOrigins(): string[] {
  const raw =
    process.env.ALLOWED_ORIGINS ||
    process.env.FRONTEND_URL ||
    process.env.NEXT_PUBLIC_FRONTEND_URL ||
    '';

  const envOrigins = raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  return envOrigins.length > 0 ? envOrigins : DEFAULT_DEV_ORIGINS;
}

export function applyCorsHeaders(
  response: NextResponse,
  requestOrigin?: string | null,
): NextResponse {
  const allowedOrigins = getAllowedOrigins();
  const origin =
    requestOrigin && allowedOrigins.includes(requestOrigin)
      ? requestOrigin
      : allowedOrigins[0];

  if (origin) {
    response.headers.set('Access-Control-Allow-Origin', origin);
    response.headers.set('Vary', 'Origin');
  }

  response.headers.set('Access-Control-Allow-Credentials', 'true');
  response.headers.set(
    'Access-Control-Allow-Methods',
    'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  );
  response.headers.set(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-Requested-With',
  );

  return response;
}

export function handlePreflight(request: Request): NextResponse {
  const origin = request.headers.get('origin');
  const res = new NextResponse(null, { status: 204 });
  return applyCorsHeaders(res, origin);
}