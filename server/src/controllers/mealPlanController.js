import mongoose from 'mongoose';
import WeeklyPlan from '../models/WeeklyPlan.js';
import KitchenItem from '../models/KitchenItem.js';
import ShoppingItem from '../models/ShoppingItem.js';
import CookingSession from '../models/CookingSession.js';
import { getCatalogue, requestError as fail } from '../services/recipeCatalogue.js';
import { validWeek, validatePlacement, summarizeWeek } from '../services/mealPlanning.js';
import { parseServings, localDate, matchRecipes } from '../services/recipeMatcher.js';
import { coverShopping } from '../services/recipeShopping.js';
import { consumeRecipe } from '../services/recipeCooking.js';

const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
function zone(input) {
  const timeZone = input.timeZone ?? 'UTC';
  if (typeof timeZone !== 'string' || timeZone.length > 80) throw fail('Choose a valid timezone.');
  localDate(timeZone);
  return timeZone;
}
function handleError(error, res) {
  const conflict = error.name === 'VersionError' || error.code === 11000;
  if (conflict) return res.status(409).json({ isSuccess: false, message: 'The plan changed. Refresh the week and try again.' });
  if (error.status) return res.status(error.status).json({ isSuccess: false, message: error.message });
  console.error('Meal planner:', error);
  return res.status(503).json({ isSuccess: false, message: 'Could not save this action. Refresh the week before retrying.' });
}
function requireVersion(plan, version) {
  if (!Number.isInteger(version) || version !== plan.__v) throw fail('The plan changed. Refresh the week before editing.', 409);
}
async function findPlan(kitchenId, weekStart, session) {
  let query = WeeklyPlan.findOne({ kitchenId, weekStart });
  if (session) query = query.session(session);
  const plan = await query;
  if (!plan) throw fail('Weekly plan not found.', 404);
  return plan;
}

export async function getMealPlan(req, res) {
  try {
    const { kitchenId } = req.params;
    const weekStart = validWeek(req.params.weekStart);
    const timeZone = zone(req.query);
    const [plan, items, pending] = await Promise.all([
      WeeklyPlan.findOne({ kitchenId, weekStart }).lean(), KitchenItem.find({ kitchenId }).lean(), ShoppingItem.find({ kitchenId, isBought: false }).lean(),
    ]);
    const meals = plan?.meals || [];
    const publicMeals = meals.map(({ recipe, ...meal }) => ({ ...meal, recipeName: recipe.name, kind: recipe.kind, currentMatch: matchRecipes(items, { servings: meal.servings, timeZone }, [recipe])[0] }));
    return res.json({ isSuccess: true, data: { weekStart, version: plan?.__v ?? 0, meals: publicMeals, summary: summarizeWeek(meals, items, pending, timeZone) } });
  } catch (error) { return handleError(error, res); }
}

export async function addPlannedMeal(req, res) {
  try {
    const { kitchenId } = req.params;
    const weekStart = validWeek(req.params.weekStart);
    const input = req.body || {};
    validatePlacement(weekStart, input.date, input.slot);
    const servings = parseServings(input.servings);
    if (!uuid(input.id)) throw fail('A valid meal ID is required. Reopen the meal form.');
    const recipe = (await getCatalogue(kitchenId)).find(item => item.id === input.recipeId);
    if (!recipe) throw fail('Recipe not found in this kitchen.', 404);
    let plan = await WeeklyPlan.findOne({ kitchenId, weekStart });
    if (!plan) {
      try { plan = await WeeklyPlan.create({ kitchenId, weekStart }); }
      catch (error) { if (error.code !== 11000) throw error; plan = await findPlan(kitchenId, weekStart); }
    }
    const existing = plan.meals.find(meal => meal.id === input.id);
    if (existing) {
      if (existing.recipeId !== recipe.id || existing.servings !== servings || existing.date !== input.date || existing.slot !== input.slot || existing.createdBy !== req.user.Id) throw fail('This meal ID already belongs to a different plan entry.', 409);
      return res.json({ isSuccess: true, message: 'This meal is already in your plan.' });
    }
    requireVersion(plan, input.version);
    if (plan.meals.some(meal => meal.date === input.date && meal.slot === input.slot)) throw fail('This meal slot is already filled. Edit or remove that meal first.', 409);
    if (plan.meals.length >= 21) throw fail('This week is full.');
    plan.meals.push({ id: input.id, date: input.date, slot: input.slot, servings, recipeId: recipe.id, recipe, createdBy: req.user.Id });
    await plan.save();
    return res.status(201).json({ isSuccess: true, message: 'Meal added. Pantry stock is unchanged.' });
  } catch (error) { return handleError(error, res); }
}

export async function updatePlannedMeal(req, res) {
  try {
    const { kitchenId, mealId } = req.params;
    const weekStart = validWeek(req.params.weekStart);
    const plan = await findPlan(kitchenId, weekStart);
    requireVersion(plan, req.body?.version);
    const meal = plan.meals.find(item => item.id === mealId);
    if (!meal) throw fail('Planned meal not found.', 404);
    if (meal.status === 'cooked') throw fail('Cooked meals stay in the plan as a record of what was used.', 409);
    if (req.method === 'DELETE') plan.meals = plan.meals.filter(item => item.id !== mealId);
    else {
      const { date = meal.date, slot = meal.slot, servings = meal.servings } = req.body || {};
      validatePlacement(weekStart, date, slot);
      if (plan.meals.some(item => item.id !== mealId && item.date === date && item.slot === slot)) throw fail('That meal slot is already filled.', 409);
      meal.date = date; meal.slot = slot; meal.servings = parseServings(servings);
    }
    await plan.save();
    return res.json({ isSuccess: true, message: req.method === 'DELETE' ? 'Meal removed. Pantry stock is unchanged.' : 'Meal updated. Pantry stock is unchanged.' });
  } catch (error) { return handleError(error, res); }
}

export async function shopForWeek(req, res) {
  try {
    const { kitchenId } = req.params;
    const weekStart = validWeek(req.params.weekStart);
    const timeZone = zone(req.body || {});
    const added = await mongoose.connection.transaction(async session => {
      const plan = await findPlan(kitchenId, weekStart, session);
      requireVersion(plan, req.body?.version);
      const items = await KitchenItem.find({ kitchenId }).session(session).lean();
      const summary = summarizeWeek(plan.meals.map(meal => meal.toObject()), items, [], timeZone);
      // Lock the week against concurrent edits while committing its shopping requirements.
      const locked = await WeeklyPlan.updateOne({ _id: plan._id, __v: plan.__v }, { $set: { updatedAt: new Date() } }, { session });
      if (locked.matchedCount !== 1) throw fail('The plan changed. Refresh the week.', 409);
      return coverShopping({ kitchenId, rows: summary.ingredients, items, session, notes: `Weekly meal plan · ${weekStart}` });
    });
    return res.json({ isSuccess: true, data: added, message: added.length ? `Updated ${added.length} shopping ${added.length === 1 ? 'item' : 'items'} for the week.` : 'Your pantry and pending list already cover this week.' });
  } catch (error) { return handleError(error, res); }
}

export async function cookPlannedMeal(req, res) {
  try {
    const { kitchenId, mealId } = req.params;
    const weekStart = validWeek(req.params.weekStart);
    const timeZone = zone(req.body || {});
    let replayed = false;
    const cooking = await mongoose.connection.transaction(async session => {
      const plan = await findPlan(kitchenId, weekStart, session);
      const meal = plan.meals.find(item => item.id === mealId);
      if (!meal) throw fail('Planned meal not found.', 404);
      if (meal.status === 'cooked') { replayed = true; return CookingSession.findById(meal.cookingSessionId).session(session); }
      requireVersion(plan, req.body?.version);
      const items = await KitchenItem.find({ kitchenId }).session(session).lean();
      const recipe = matchRecipes(items, { servings: meal.servings, timeZone }, [meal.recipe])[0];
      if (!recipe.canCook) throw fail('Not enough usable stock for this meal. Refresh the plan and check the ingredients.', 409);
      const result = await consumeRecipe({ kitchenId, recipe, items, session, user: req.user, requestId: `plan-${mealId}` });
      meal.status = 'cooked'; meal.cookedAt = new Date(); meal.cookingSessionId = result._id;
      await plan.save({ session });
      return result;
    });
    if (!cooking) throw fail('Cooking record unavailable. Refresh the plan.', 409);
    const updatedItems = await KitchenItem.find({ kitchenId, _id: { $in: cooking.consumedItems.map(item => item.itemId) } }).lean();
    return res.json({ isSuccess: true, data: { updatedItems, replayed }, message: replayed ? 'This planned meal was already recorded. Stock was not deducted again.' : 'Meal recorded as cooked. Your pantry and insights are updated.' });
  } catch (error) { return handleError(error, res); }
}
