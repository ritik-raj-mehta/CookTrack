import { ingredients, recipes } from '../data/recipes.js';
import { convertQuantity } from '../utils/inventory.js';

export const roundQuantity = number => Math.round(number * 1e6) / 1e6;
export const normalizeName = value => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim();
const aliasIndex = new Map(Object.entries(ingredients).flatMap(([id, ingredient]) => [ingredient.name, ...ingredient.aliases].map(name => [normalizeName(name), id])));
export const ingredientIdFor = name => aliasIndex.get(normalizeName(name));
export const ingredientKeyFor = name => ingredientIdFor(name) || `custom:${normalizeName(name)}`;

export function localDate(timeZone = 'UTC', now = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
    const part = type => parts.find(entry => entry.type === type).value;
    return `${part('year')}-${part('month')}-${part('day')}`;
  } catch { throw Object.assign(new Error('Choose a valid timezone.'), { status: 400 }); }
}

export function parseServings(value = 2) {
  if (!['string', 'number'].includes(typeof value) || !/^\d+$/.test(String(value)) || !Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 12) {
    throw Object.assign(new Error('Choose between 1 and 12 servings.'), { status: 400 });
  }
  return Number(value);
}

export function amountInUnit(quantity, fromUnit, toUnit) {
  try { return convertQuantity(quantity, fromUnit, toUnit); }
  catch { return 0; }
}

export function buildPantryIndex(items, today) {
  const index = new Map();
  for (const item of items) {
    const id = ingredientKeyFor(item.productName);
    if (!id || !Number.isFinite(item.quantity) || item.quantity <= 0) continue;
    // Date-only fields compare lexicographically. Expired stock never counts toward meals.
    if (item.expiryDate && (!/^\d{4}-\d{2}-\d{2}$/.test(item.expiryDate) || item.expiryDate < today || Number.isNaN(Date.parse(item.expiryDate)) || new Date(item.expiryDate).toISOString().slice(0, 10) !== item.expiryDate)) continue;
    const bucket = index.get(id) || [];
    bucket.push({ item }); index.set(id, bucket);
  }
  for (const bucket of index.values()) bucket.sort((a, b) => (a.item.expiryDate || '9999').localeCompare(b.item.expiryDate || '9999') || String(a.item._id).localeCompare(String(b.item._id)));
  return index;
}

export function matchRecipe(recipe, index, servings, today) {
  const threeDays = new Date(`${today}T00:00:00Z`); threeDays.setUTCDate(threeDays.getUTCDate() + 3);
  const soon = threeDays.toISOString().slice(0, 10);
  const rows = recipe.ingredients.map(({ id, quantity, name, unit }) => {
    const ingredient = ingredients[id] || { name, unit };
    const requiredQuantity = roundQuantity(quantity * servings / recipe.servings);
    const candidates = (index.get(id) || []).map(candidate => ({ ...candidate, amount: amountInUnit(candidate.item.quantity, candidate.item.unit, ingredient.unit) }));
    const availableQuantity = roundQuantity(candidates.reduce((sum, candidate) => sum + candidate.amount, 0));
    let remaining = requiredQuantity;
    const allocations = [];
    for (const candidate of candidates) {
      const used = roundQuantity(Math.min(remaining, candidate.amount));
      if (used <= 0) continue;
      allocations.push({ itemId: String(candidate.item._id), productName: candidate.item.productName, quantity: amountInUnit(used, ingredient.unit, candidate.item.unit), unit: candidate.item.unit, expiryDate: candidate.item.expiryDate || null });
      remaining = roundQuantity(remaining - used);
      if (remaining === 0) break;
    }
    return { id, name: ingredient.name, unit: ingredient.unit, baseQuantity: quantity, requiredQuantity, availableQuantity, missingQuantity: Math.max(0, remaining), unitMismatch: candidates.some(candidate => candidate.amount === 0), usesExpiringSoon: allocations.some(allocation => allocation.expiryDate && allocation.expiryDate <= soon), allocations };
  });
  const missingCount = rows.filter(row => row.missingQuantity > 0).length;
  const coverage = rows.reduce((sum, row) => sum + Math.min(1, row.availableQuantity / row.requiredQuantity), 0) / rows.length;
  return { ...recipe, baseServings: recipe.servings, servings, ingredients: rows, canCook: missingCount === 0, missingCount, matchPercentage: missingCount === 0 ? 100 : Math.min(99, Math.round(coverage * 100)), expiringIngredientCount: rows.filter(row => row.usesExpiringSoon).length };
}

export function matchRecipes(items, { servings = 2, timeZone = 'UTC', now = new Date() } = {}, catalogue = recipes) {
  const count = parseServings(servings);
  const today = localDate(timeZone, now);
  const index = buildPantryIndex(items, today);
  return catalogue.map(recipe => matchRecipe(recipe, index, count, today)).sort((a, b) => Number(b.canCook) - Number(a.canCook) || b.expiringIngredientCount - a.expiringIngredientCount || b.matchPercentage - a.matchPercentage || a.minutes - b.minutes);
}
