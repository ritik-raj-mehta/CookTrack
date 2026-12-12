import KitchenItem from '../models/KitchenItem.js';
import ItemLog from '../models/ItemLog.js';
import CookingSession from '../models/CookingSession.js';
import { requestError as fail } from './recipeCatalogue.js';

export async function consumeRecipe({ kitchenId, recipe, items, session, user, requestId }) {
  const allocations = recipe.ingredients.flatMap(row => row.allocations);
  // Ordered writes in one transaction: one shortage rolls back the whole meal.
  for (const allocation of allocations) {
    const updated = await KitchenItem.updateOne(
      { _id: allocation.itemId, kitchenId, quantity: { $gte: allocation.quantity } },
      [{ $set: { quantity: { $round: [{ $subtract: ['$quantity', allocation.quantity] }, 6] }, __v: { $add: [{ $ifNull: ['$__v', 0] }, 1] }, updatedAt: '$$NOW' } }],
      { session, updatePipeline: true }
    );
    if (updated.modifiedCount !== 1) throw fail('Stock changed while this meal was being recorded. Refresh and try again.', 409);
  }
  await ItemLog.insertMany(allocations.map(allocation => ({
    kitchenId, userId: user.Id, userName: user.userName, itemId: allocation.itemId,
    productName: allocation.productName, quantity: allocation.quantity, unit: allocation.unit,
    category: items.find(item => String(item._id) === allocation.itemId)?.category || 'Pantry Items',
    action: 'consumed', notes: `Cooked ${recipe.name} · ${recipe.servings} servings`
  })), { session });
  const [created] = await CookingSession.create([{
    kitchenId, userId: user.Id, requestId, recipeId: recipe.id,
    recipeName: recipe.name, servings: recipe.servings, consumedItems: allocations
  }], { session });
  return created;
}
