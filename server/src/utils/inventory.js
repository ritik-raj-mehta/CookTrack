const units = {
  kg: ['mass', 1000], g: ['mass', 1], grams: ['mass', 1],
  l: ['volume', 1000], liters: ['volume', 1000], ml: ['volume', 1],
  pcs: ['count', 1], pieces: ['count', 1],
};

export function convertQuantity(quantity, fromUnit, toUnit) {
  const value = Number(quantity);
  if (!['string', 'number'].includes(typeof quantity) || String(quantity).trim() === '' || !Number.isFinite(value) || value <= 0 || value > 1e9) {
    throw new Error('Enter a positive quantity, no greater than 1 billion.');
  }
  const from = String(fromUnit).trim().toLowerCase();
  const to = String(toUnit).trim().toLowerCase();
  let result = value;
  if (from !== to) {
    if (!units[from] || !units[to] || units[from][0] !== units[to][0]) {
      throw new Error('Choose a unit compatible with this item.');
    }
    result = value * units[from][1] / units[to][1];
  }
  result = Math.round(result * 1e6) / 1e6;
  if (result <= 0) throw new Error('Quantity is too small. Use at least 0.000001 stock units.');
  return result;
}

export function validateStockInput(body) {
  const errors = [];
  if (body.productName !== undefined && (typeof body.productName !== 'string' || !body.productName.trim() || body.productName.length > 150)) errors.push('Product name must contain 1–150 characters.');
  for (const field of ['quantity', 'lowStockThreshold', 'refillTarget']) {
    if (body[field] !== undefined && (!['number', 'string'].includes(typeof body[field]) || String(body[field]).trim() === '' || !Number.isFinite(Number(body[field])) || Number(body[field]) < 0 || Number(body[field]) > 1e9)) errors.push(`${field} must be a number between 0 and 1 billion.`);
  }
  if (body.expiryDate && (typeof body.expiryDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.expiryDate) || (!Number.isFinite(Date.parse(body.expiryDate)) || new Date(body.expiryDate).toISOString().slice(0, 10) !== body.expiryDate))) errors.push('Choose a valid expiry date.');
  return errors;
}
