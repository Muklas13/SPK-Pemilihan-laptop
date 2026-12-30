// PostgreSQL SERIAL (INT4) positive primary key bounds for laptops.id
export const PG_INT4_MAX = 2_147_483_647;

export function parseLaptopId(raw: string): number | null {
  if (!/^[1-9]\d*$/.test(raw)) {
    return null;
  }
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > PG_INT4_MAX) {
    return null;
  }
  return parsed;
}

export function isInvalidPositiveNumber(val: unknown): boolean {
  return (
    val !== undefined &&
    (typeof val !== 'number' || !Number.isFinite(val) || val <= 0)
  );
}
