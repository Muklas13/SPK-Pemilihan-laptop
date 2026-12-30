import { afterEach, describe, expect, it } from 'vitest';
import { applyCorsHeaders, getAllowedOrigins, handlePreflight } from '../src/lib/cors';
import {
  PG_INT4_MAX,
  isInvalidPositiveNumber,
  parseLaptopId,
} from '../src/lib/laptopValidation';

describe('Dynamic CORS allowlist', () => {
  const originalAllowedOrigins = process.env.ALLOWED_ORIGINS;

  afterEach(() => {
    if (originalAllowedOrigins === undefined) {
      delete process.env.ALLOWED_ORIGINS;
    } else {
      process.env.ALLOWED_ORIGINS = originalAllowedOrigins;
    }
  });

  it('matches individual origins from a multi-origin allowlist without returning comma-separated values', () => {
    process.env.ALLOWED_ORIGINS =
      'https://spk-pemilihan-laptop.netlify.app, https://ldss-staging.example.test';

    const res = handlePreflight(
      new Request('http://127.0.0.1/api/laptops', {
        method: 'OPTIONS',
        headers: { origin: 'https://ldss-staging.example.test' },
      }),
    );

    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(
      'https://ldss-staging.example.test',
    );
    expect(res.headers.get('Access-Control-Allow-Credentials')).toBe('true');
    expect(res.headers.get('Vary')).toBe('Origin');
  });

  it('rejects disallowed origins and never emits wildcard origin with credentials', () => {
    process.env.ALLOWED_ORIGINS = '*, https://spk-pemilihan-laptop.netlify.app';

    expect(getAllowedOrigins()).toEqual(['https://spk-pemilihan-laptop.netlify.app']);

    const disallowed = applyCorsHeaders(
      new Response(null, { status: 200 }),
      'https://evil.example.test',
    );
    expect(disallowed.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect(disallowed.headers.get('Access-Control-Allow-Credentials')).toBeNull();

    const wildcardAttempt = applyCorsHeaders(new Response(null, { status: 200 }), '*');
    expect(wildcardAttempt.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect(wildcardAttempt.headers.get('Access-Control-Allow-Credentials')).toBeNull();
  });
});

describe('Laptop ID and numeric validation', () => {
  it('accepts valid positive PostgreSQL INT4 IDs and rejects invalid or out-of-range IDs', () => {
    expect(parseLaptopId('1')).toBe(1);
    expect(parseLaptopId(String(PG_INT4_MAX))).toBe(PG_INT4_MAX);

    expect(parseLaptopId('0')).toBeNull();
    expect(parseLaptopId('-5')).toBeNull();
    expect(parseLaptopId('01')).toBeNull();
    expect(parseLaptopId('1.5')).toBeNull();
    expect(parseLaptopId('abc')).toBeNull();
    expect(parseLaptopId('1; DROP TABLE laptops')).toBeNull();
    expect(parseLaptopId(String(PG_INT4_MAX + 1))).toBeNull();
    expect(parseLaptopId('99999999999999999999')).toBeNull();
  });

  it('rejects NaN, Infinity, non-numbers, and non-positive values', () => {
    expect(isInvalidPositiveNumber(undefined)).toBe(false);
    expect(isInvalidPositiveNumber(4999000)).toBe(false);
    expect(isInvalidPositiveNumber(0.5)).toBe(false);

    expect(isInvalidPositiveNumber(0)).toBe(true);
    expect(isInvalidPositiveNumber(-100)).toBe(true);
    expect(isInvalidPositiveNumber(Number.NaN)).toBe(true);
    expect(isInvalidPositiveNumber(Number.POSITIVE_INFINITY)).toBe(true);
    expect(isInvalidPositiveNumber(Number.NEGATIVE_INFINITY)).toBe(true);
    expect(isInvalidPositiveNumber('5000000')).toBe(true);
  });
});
