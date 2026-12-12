import mongoose from 'mongoose';
import { recipes, ingredients } from '../data/recipes.js';
import { matchRecipes, parseServings, ingredientIdFor, amountInUnit, roundQuantity } from '../services/recipeMatcher.js';
import Kitchen from '../models/Kitchen.js';
import KitchenItem from '../models/KitchenItem.js';
import ShoppingItem from '../models/ShoppingItem.js';
import ItemLog from '../models/ItemLog.js';
import CookingSession from '../models/CookingSession.js';

const fail = (message, status = 400) => Object.assign(new Error(message), { status });
function options(input) {
  const servings = parseServings(input.servings ?? 2);
  const timeZone = input.timeZone ?? 'UTC';
  if (typeof timeZone !== 'string' || timeZone.length > 80) throw fail('Choose a valid timezone.');
  return { servings, timeZone };
}
function findRecipe(matches, id) {
  const recipe = matches.find(entry => entry.id === id);
  if (!recipe) throw fail('Recipe not found.', 404);
  return recipe;
}
function handleError(error, res) {
  if (error.status) return res.status(error.status).json({ isSuccess: false, message: error.message });
  console.error('Recipe operation failed:', error);
  return res.status(503).json({ isSuccess: false, message: 'This action is temporarily unavailable. Refresh your pantry before retrying.' });
}

export async function getRecipes(req, res) {
  try {
    const settings = options(req.query);
    const items = await KitchenItem.find({ kitchenId: req.params.kitchenId }).select('productName quantity unit expiryDate category storageLocation').lean();
    return res.json({ isSuccess: true, data: matchRecipes(items, settings) });
  } catch (error) { return handleError(error, res); }
}

export async function addMissingIngredients(req, res) {
  try {
    const settings = options(req.body || {});
    const { kitchenId, recipeId } = req.params;
    if (!recipes.some(recipe => recipe.id === recipeId)) throw fail('Recipe not found.', 404);
    const added = await mongoose.connection.transaction(async session => {
      const kitchen = await Kitchen.findOne({ kitchenId }).session(session).lean();
      if (!kitchen) throw fail('Kitchen not found.', 404);
      const items = await KitchenItem.find({ kitchenId }).session(session).lean();
      const recipe = findRecipe(matchRecipes(items, settings), recipeId);
      const pending = await ShoppingItem.find({ kitchenId, isBought: false }).session(session).lean();
      const changed = [];
      const newIds = [];
      for (const row of recipe.ingredients.filter(ingredient => ingredient.missingQuantity > 0)) {
        const candidates = pending.filter(item => ingredientIdFor(item.name) === row.id && amountInUnit(item.neededQuantity, item.unit, row.unit) > 0);
        const alreadyPlanned = candidates.reduce((sum, item) => sum + amountInUnit(item.neededQuantity, item.unit, row.unit), 0);
        const deficit = roundQuantity(row.missingQuantity - alreadyPlanned);
        if (deficit <= 0) continue;
        if (candidates.length) {
          const existing = candidates[0];
          const updated = await ShoppingItem.findOneAndUpdate(
            { _id: existing._id, kitchenId, isBought: false },
            { $inc: { neededQuantity: amountInUnit(deficit, row.unit, existing.unit) } },
            { new: true, session, runValidators: true }
          );
          if (!updated) throw fail('Your shopping list changed. Try again.', 409);
          changed.push(updated);
        } else {
          const source = items.find(item => ingredientIdFor(item.productName) === row.id && amountInUnit(1, item.unit, row.unit) > 0);
          const [created] = await ShoppingItem.create([{
            kitchenId, name: ingredients[row.id].name, neededQuantity: deficit, unit: row.unit,
            pantryItemId: source?._id || null, notes: `For ${recipe.name} (${settings.servings} servings)`
          }], { session });
          newIds.push(created._id); changed.push(created);
        }
      }
      // Touch the shared kitchen when creating entries so simultaneous requests retry
      // against the newly committed list instead of creating duplicate ingredients.
      if (newIds.length) await Kitchen.updateOne({ kitchenId }, { $addToSet: { kitchenShoppingItemIds: { $each: newIds } } }, { session });
      return changed;
    });
    return res.json({ isSuccess: true, data: added, message: added.length ? `Updated ${added.length} shopping ${added.length === 1 ? 'item' : 'items'}.` : 'Your pantry and pending shopping list already cover these ingredients.' });
  } catch (error) { return handleError(error, res); }
}

export async function cookRecipe(req, res) {
  const { kitchenId, recipeId } = req.params;
  const input = req.body || {};
  try {
    const settings = options(input);
    if (!recipes.some(recipe => recipe.id === recipeId)) throw fail('Recipe not found.', 404);
    if (typeof input.requestId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.requestId)) throw fail('A valid cooking request ID is required. Reopen the recipe and try again.');
    let replayed = false;
    let cooking;
    const verifyReplay = existing => {
      if (existing.recipeId !== recipeId || existing.servings !== settings.servings || existing.userId !== req.user.Id) throw fail('This cooking request was already used for a different meal.', 409);
      return existing;
    };
    try {
      cooking = await mongoose.connection.transaction(async session => {
        const existing = await CookingSession.findOne({ kitchenId, requestId: input.requestId }).session(session);
        if (existing) { replayed = true; return verifyReplay(existing); }
        const items = await KitchenItem.find({ kitchenId }).session(session).lean();
        const recipe = findRecipe(matchRecipes(items, settings), recipeId);
        if (!recipe.canCook) throw fail('Your pantry no longer has enough usable stock for this meal. Refresh the recipe and check the missing ingredients.', 409);
        const allocations = recipe.ingredients.flatMap(row => row.allocations);
        // Ordered writes in one transaction: one shortage rolls back the whole meal.
        for (const allocation of allocations) {
          const updated = await KitchenItem.updateOne(
            { _id: allocation.itemId, kitchenId, quantity: { $gte: allocation.quantity } },
            [{ $set: { quantity: { $round: [{ $subtract: ['$quantity', allocation.quantity] }, 6] }, __v: { $add: [{ $ifNull: ['$__v', 0] }, 1] }, updatedAt: '$$NOW' } }],
            { session }
          );
          if (updated.modifiedCount !== 1) throw fail('Stock changed while this meal was being recorded. Refresh and try again.', 409);
        }
        await ItemLog.insertMany(allocations.map(allocation => ({
          kitchenId, userId: req.user.Id, userName: req.user.userName, itemId: allocation.itemId,
          productName: allocation.productName, quantity: allocation.quantity, unit: allocation.unit,
          category: items.find(item => String(item._id) === allocation.itemId)?.category || 'Pantry Items',
          action: 'consumed', notes: `Cooked ${recipe.name} · ${settings.servings} servings`
        })), { session });
        const [created] = await CookingSession.create([{
          kitchenId, userId: req.user.Id, requestId: input.requestId, recipeId,
          recipeName: recipe.name, servings: settings.servings, consumedItems: allocations
        }], { session });
        return created;
      });
    } catch (error) {
      // A simultaneous retry can reach the unique request index after the first commit.
      if (error.code !== 11000) throw error;
      const existing = await CookingSession.findOne({ kitchenId, requestId: input.requestId });
      if (!existing) throw error;
      cooking = verifyReplay(existing); replayed = true;
    }
    const updatedItems = await KitchenItem.find({ kitchenId, _id: { $in: cooking.consumedItems.map(item => item.itemId) } }).lean();
    return res.json({ isSuccess: true, message: replayed ? 'This meal was already recorded. Stock was not deducted again.' : `${cooking.recipeName} recorded. Enjoy your meal!`, data: { cooking, updatedItems, replayed } });
  } catch (error) { return handleError(error, res); }
}
