export const getThreshold = (item: { lowStockThreshold?: number }) => item.lowStockThreshold ?? 2;
export const refillQuantity = (item: { quantity: number; refillTarget?: number; lowStockThreshold?: number }) =>
  Math.max(0, Number(((item.refillTarget ?? Math.max(5, getThreshold(item) + 1)) - item.quantity).toFixed(6)));

export function expiryDays(date?: string, now = new Date()): number | null {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const [year, month, day] = date.split('-').map(Number);
  const expiry = Date.UTC(year, month - 1, day);
  const parsed = new Date(expiry);
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) return null;
  // Compare calendar dates so today stays today across midnight and DST boundaries.
  return Math.round((expiry - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
}

export function compatibleUnits(unit: string): string[] {
  const normalized = unit.toLowerCase();
  const group = ['kg', 'g', 'grams'].includes(normalized) ? ['kg', 'grams']
    : ['l', 'liters', 'ml'].includes(normalized) ? ['liters', 'ml'] : [];
  return [...new Set([unit, ...group])];
}
