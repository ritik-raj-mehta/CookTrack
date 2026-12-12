import ShoppingItem from '../models/ShoppingItem.js';
import Kitchen from '../models/Kitchen.js';
import { ingredientKeyFor, amountInUnit, roundQuantity } from './recipeMatcher.js';
import { requestError as fail } from './recipeCatalogue.js';

export async function coverShopping({ kitchenId, rows, items, session, notes }) {
  const pending = await ShoppingItem.find({ kitchenId, isBought: false }).session(session).lean();
  const changed = [];
  const newIds = [];
  for (const row of rows.filter(ingredient => ingredient.missingQuantity > 0)) {
    const candidates = pending.filter(item => ingredientKeyFor(item.name) === row.id && amountInUnit(item.neededQuantity, item.unit, row.unit) > 0);
    const alreadyPlanned = candidates.reduce((sum, item) => sum + amountInUnit(item.neededQuantity, item.unit, row.unit), 0);
    const deficit = roundQuantity(row.missingQuantity - alreadyPlanned);
    if (deficit <= 0) continue;
    if (candidates.length) {
      const existing = candidates[0];
      const updated = await ShoppingItem.findOneAndUpdate(
        { _id: existing._id, kitchenId, isBought: false },
        { $inc: { neededQuantity: amountInUnit(deficit, row.unit, existing.unit) } },
        { returnDocument: 'after', session, runValidators: true }
      );
      if (!updated) throw fail('Your shopping list changed. Try again.', 409);
      changed.push(updated);
    } else {
      // Reuse a depleted entry's refill settings, but keep purchases separate from
      // remaining older stock whose expiry may not cover the planned meal.
      const source = items.find(item => item.quantity === 0 && ingredientKeyFor(item.productName) === row.id && amountInUnit(1, item.unit, row.unit) > 0);
      const [created] = await ShoppingItem.create([{
        kitchenId, name: row.name, neededQuantity: deficit, unit: row.unit,
        pantryItemId: source?._id || null, notes
      }], { session });
      newIds.push(created._id); changed.push(created);
    }
  }
  // Touch the shared kitchen when creating entries so simultaneous requests retry
  // against the newly committed list instead of creating duplicate ingredients.
  if (newIds.length) await Kitchen.updateOne({ kitchenId }, { $addToSet: { kitchenShoppingItemIds: { $each: newIds } } }, { session });
  return changed;
}
