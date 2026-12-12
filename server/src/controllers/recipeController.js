import mongoose from 'mongoose';
import { ingredients } from '../data/recipes.js';
import { getCatalogue, validateRecipe, asRecipe, customId } from '../services/recipeCatalogue.js';
import CustomRecipe from '../models/CustomRecipe.js';
import { coverShopping } from '../services/recipeShopping.js';
import { consumeRecipe } from '../services/recipeCooking.js';
import { matchRecipes, parseServings } from '../services/recipeMatcher.js';
import Kitchen from '../models/Kitchen.js';
import KitchenItem from '../models/KitchenItem.js';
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
    const catalogue = await getCatalogue(req.params.kitchenId);
    return res.json({ isSuccess: true, data: matchRecipes(items, settings, catalogue), ingredientOptions: Object.values(ingredients).map(({ name, unit }) => ({ name, unit })) });
  } catch (error) { return handleError(error, res); }
}

export async function addMissingIngredients(req, res) {
  try {
    const settings = options(req.body || {});
    const { kitchenId, recipeId } = req.params;
    const added = await mongoose.connection.transaction(async session => {
      const kitchen = await Kitchen.findOne({ kitchenId }).session(session).lean();
      if (!kitchen) throw fail('Kitchen not found.', 404);
      const items = await KitchenItem.find({ kitchenId }).session(session).lean();
      const catalogue = await getCatalogue(kitchenId, session);
      const recipe = findRecipe(matchRecipes(items, settings, catalogue), recipeId);
      return coverShopping({ kitchenId, rows: recipe.ingredients, items, session, notes: `For ${recipe.name} (${settings.servings} servings)` });
    });
    return res.json({ isSuccess: true, data: added, message: added.length ? `Updated ${added.length} shopping ${added.length === 1 ? 'item' : 'items'}.` : 'Your pantry and pending shopping list already cover these ingredients.' });
  } catch (error) { return handleError(error, res); }
}

export async function cookRecipe(req, res) {
  const { kitchenId, recipeId } = req.params;
  const input = req.body || {};
  try {
    const settings = options(input);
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
        const catalogue = await getCatalogue(kitchenId, session);
        const recipe = findRecipe(matchRecipes(items, settings, catalogue), recipeId);
        if (!recipe.canCook) throw fail('Your pantry no longer has enough usable stock for this meal. Refresh the recipe and check the missing ingredients.', 409);
        return consumeRecipe({ kitchenId, recipe, items, session, user: req.user, requestId: input.requestId });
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

export async function saveCustomRecipe(req, res) {
  try {
    const data = validateRecipe(req.body || {});
    const { kitchenId, recipeId } = req.params;
    if (!recipeId) {
      if (await CustomRecipe.countDocuments({ kitchenId }) >= 100) throw fail('This kitchen already has 100 saved recipes. Edit an existing recipe instead.');
      const recipe = await CustomRecipe.create({ ...data, kitchenId, createdBy: req.user.Id });
      return res.status(201).json({ isSuccess: true, data: asRecipe(recipe), message: 'Recipe saved to your kitchen.' });
    }
    const existing = await CustomRecipe.findOne({ _id: customId(recipeId), kitchenId });
    if (!existing) throw fail('Saved recipe not found.', 404);
    if (existing.createdBy !== req.user.Id && !['KitchenAdmin', 'SuperAdmin'].includes(req.user.role)) throw fail('Only the recipe author or a kitchen admin can edit it.', 403);
    if (!Number.isInteger(req.body.version) || req.body.version !== existing.__v) throw fail('This recipe changed. Refresh it before editing.', 409);
    const updated = await CustomRecipe.findOneAndUpdate({ _id: existing._id, kitchenId, __v: req.body.version }, { $set: data, $inc: { __v: 1 } }, { returnDocument: 'after', runValidators: true });
    if (!updated) throw fail('This recipe changed. Refresh it before editing.', 409);
    return res.json({ isSuccess: true, data: asRecipe(updated), message: 'Recipe updated. Existing planned meals keep their saved version.' });
  } catch (error) { return handleError(error, res); }
}
