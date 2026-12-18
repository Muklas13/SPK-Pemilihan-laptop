import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { applyCorsHeaders, handlePreflight } from '@/lib/cors';

export function OPTIONS(request: Request) {
  return handlePreflight(request);
}

export async function GET(request: Request) {
  const origin = request.headers.get('origin');
  const session = await getAdminSession(request);
  if (!session) {
    return applyCorsHeaders(
      NextResponse.json(
        { authenticated: false, user: null, error: 'Unauthorized' },
        { status: 401 },
      ),
      origin,
    );
  }

  return applyCorsHeaders(
    NextResponse.json({
      authenticated: true,
      user: {
        id: session.id,
        username: session.username,
      },
    }),
    origin,
  );
}