import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';

export const COOKIE_NAME = 'ldss_admin_session';

export interface AdminSessionPayload {
  id: number;
  username: string;
}

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.trim().length < 16) {
    throw new Error('AUTH_SECRET is not configured or too weak');
  }
  return secret;
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function createSessionToken(payload: AdminSessionPayload): string {
  const secret = getAuthSecret();
  const data = Buffer.from(
    JSON.stringify({ ...payload, exp: Date.now() + 86400_000 }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string): AdminSessionPayload | null {
  const [data, sig] = token.split('.');
  if (!data || !sig) return null;

  try {
    const secret = getAuthSecret();
    const expected = crypto.createHmac('sha256', secret).update(data).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expected);
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString());
    if (typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    if (typeof parsed.id !== 'number' || typeof parsed.username !== 'string') return null;

    return { id: parsed.id, username: parsed.username };
  } catch {
    return null;
  }
}

export async function getAdminSession(request?: Request): Promise<AdminSessionPayload | null> {
  const authHeader = request?.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken) {
      const verified = verifySessionToken(bearerToken);
      if (verified) return verified;
    }
  }

  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(COOKIE_NAME)?.value;
  if (!cookieToken) return null;
  return verifySessionToken(cookieToken);
}