import { localDate, matchRecipes, ingredientKeyFor, amountInUnit, roundQuantity } from './recipeMatcher.js';
import { requestError } from './recipeCatalogue.js';

export const slots = ['breakfast', 'lunch', 'dinner'];
export function validDate(value) {
  if (typeof value !== 'string' || !/^(20\d{2})-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) throw requestError('Choose a valid calendar date.');
  return value;
}
export function addDays(value, count) {
  const date = new Date(`${value}T00:00:00Z`); date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}
export function validWeek(value) {
  validDate(value);
  if (new Date(`${value}T00:00:00Z`).getUTCDay() !== 1) throw requestError('The planning week must start on a Monday.');
  return value;
}
export function validatePlacement(week, date, slot) {
  validDate(date);
  if (date < week || date > addDays(week, 6) || !slots.includes(slot)) throw requestError('Choose a day in this week and breakfast, lunch, or dinner.');
}
export function summarizeWeek(meals, pantry, shopping, timeZone = 'UTC', now = new Date()) {
  const today = localDate(timeZone, now);
  const remaining = pantry.map(item => ({ ...item }));
  const pending = shopping.filter(item => !item.isBought).map(item => ({ ...item }));
  const totals = new Map();
  const planned = meals.filter(meal => meal.status === 'planned').sort((a, b) => a.date.localeCompare(b.date) || slots.indexOf(a.slot) - slots.indexOf(b.slot));
  for (const meal of planned) {
    // Forecast in calendar order; food expiring before the meal cannot cover it.
    const asOf = meal.date > today ? meal.date : today;
    const match = matchRecipes(remaining, { servings: meal.servings, timeZone: 'UTC', now: new Date(`${asOf}T12:00:00Z`) }, [meal.recipe])[0];
    for (const row of match.ingredients) {
      for (const allocation of row.allocations) {
        const source = remaining.find(item => String(item._id) === allocation.itemId);
        source.quantity = Math.max(0, roundQuantity(source.quantity - allocation.quantity));
      }
      let uncovered = row.missingQuantity;
      for (const item of pending) {
        if (ingredientKeyFor(item.name) !== row.id) continue;
        const quantity = amountInUnit(item.neededQuantity, item.unit, row.unit);
        const used = roundQuantity(Math.min(uncovered, quantity));
        if (!used) continue;
        item.neededQuantity = Math.max(0, roundQuantity(item.neededQuantity - amountInUnit(used, row.unit, item.unit)));
        uncovered = roundQuantity(uncovered - used);
        if (uncovered === 0) break;
      }
      const key = `${row.id}:${row.unit}`;
      const total = totals.get(key) || { id: row.id, name: row.name, unit: row.unit, requiredQuantity: 0, pantryQuantity: 0, pendingQuantity: 0, missingQuantity: 0, toBuyQuantity: 0 };
      total.requiredQuantity = roundQuantity(total.requiredQuantity + row.requiredQuantity);
      total.pantryQuantity = roundQuantity(total.pantryQuantity + row.requiredQuantity - row.missingQuantity);
      total.pendingQuantity = roundQuantity(total.pendingQuantity + row.missingQuantity - uncovered);
      total.missingQuantity = roundQuantity(total.missingQuantity + row.missingQuantity);
      total.toBuyQuantity = roundQuantity(total.toBuyQuantity + uncovered);
      totals.set(key, total);
    }
  }
  return { plannedMeals: planned.length, cookedMeals: meals.filter(meal => meal.status === 'cooked').length, totalServings: planned.reduce((sum, meal) => sum + meal.servings, 0), ingredients: [...totals.values()].sort((a, b) => b.toBuyQuantity > 0 && a.toBuyQuantity === 0 ? 1 : a.toBuyQuantity > 0 && b.toBuyQuantity === 0 ? -1 : a.name.localeCompare(b.name)) };
}
