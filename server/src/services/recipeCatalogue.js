import mongoose from 'mongoose';
import CustomRecipe from '../models/CustomRecipe.js';
import { recipes, ingredients } from '../data/recipes.js';
import { ingredientKeyFor, ingredientIdFor, normalizeName, parseServings, amountInUnit } from './recipeMatcher.js';

export const requestError = (message, status = 400) => Object.assign(new Error(message), { status });
export const kinds = ['bowl', 'salad', 'skillet', 'pasta', 'oats', 'paneer', 'chickpea'];
const units = ['grams', 'kg', 'ml', 'liters', 'Pieces', 'cups', 'cans', 'bottles', 'package'];
const text = (value, limit, label, required = true) => {
  if (typeof value !== 'string' || value.trim().length > limit || (required && !value.trim())) throw requestError(`${label} must contain ${required ? '1–' : 'up to '}${limit} characters.`);
  return value.trim();
};
export function validateRecipe(input) {
  const name = text(input.name, 100, 'Recipe name');
  const subtitle = text(input.subtitle ?? '', 180, 'Description', false);
  const servings = parseServings(input.servings);
  if (!Number.isInteger(input.minutes) || input.minutes < 1 || input.minutes > 240) throw requestError('Cooking time must be a whole number from 1 to 240 minutes.');
  if (!kinds.includes(input.kind ?? 'bowl')) throw requestError('Choose a recipe illustration.');
  if (!Array.isArray(input.ingredients) || !input.ingredients.length || input.ingredients.length > 20) throw requestError('Add between 1 and 20 ingredients.');
  const rows = input.ingredients.map(row => {
    const rowName = text(row?.name, 100, 'Ingredient name');
    if (normalizeName(rowName).length === 0) throw requestError('Ingredient names need letters or numbers.');
    if (!units.includes(row.unit)) throw requestError('Choose a supported ingredient unit.');
    if (typeof row.quantity !== 'number' || !Number.isFinite(row.quantity) || row.quantity < 0.001 || row.quantity > 100000) throw requestError('Ingredient quantities must be between 0.001 and 100,000.');
    const known = ingredients[ingredientIdFor(rowName)];
    const unit = known?.unit || (row.unit === 'kg' ? 'grams' : row.unit === 'liters' ? 'ml' : row.unit);
    const quantity = amountInUnit(row.quantity, row.unit, unit);
    if (!quantity) throw requestError(`Use a compatible unit for ${rowName}: ${unit}.`);
    return { id: ingredientKeyFor(rowName), name: known?.name || rowName, quantity, unit, category: known?.category || 'Pantry Items' };
  });
  if (new Set(rows.map(row => row.id)).size !== rows.length) throw requestError('Combine duplicate ingredients into one row.');
  if (!Array.isArray(input.steps) || !input.steps.length || input.steps.length > 15) throw requestError('Add between 1 and 15 cooking steps.');
  return { name, subtitle, servings, minutes: input.minutes, kind: input.kind || 'bowl', tag: 'Family recipe', ingredients: rows, steps: input.steps.map(step => text(step, 1000, 'Each cooking step')) };
}
export function customId(value) {
  const id = typeof value === 'string' && value.startsWith('custom-') ? value.slice(7) : '';
  if (!mongoose.isValidObjectId(id)) throw requestError('Saved recipe not found.', 404);
  return id;
}
export function asRecipe(doc) {
  return { id: `custom-${doc._id}`, name: doc.name, subtitle: doc.subtitle, minutes: doc.minutes, servings: doc.servings, kind: doc.kind, tag: doc.tag, ingredients: doc.ingredients, steps: doc.steps, isCustom: true, createdBy: doc.createdBy, version: doc.__v };
}
export async function getCatalogue(kitchenId, session) {
  let query = CustomRecipe.find({ kitchenId }).sort({ updatedAt: -1 }).lean();
  if (session) query = query.session(session);
  const saved = await query;
  return [...recipes, ...saved.map(asRecipe)];
}
