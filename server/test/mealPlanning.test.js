import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeWeek, validWeek, validatePlacement } from '../src/services/mealPlanning.js';
import { validateRecipe } from '../src/services/recipeCatalogue.js';
import { recipes } from '../src/data/recipes.js';
import { matchRecipes } from '../src/services/recipeMatcher.js';

const recipe = recipes.find(recipe => recipe.id === 'banana-oat-porridge');
const now = new Date('2026-12-14T12:00:00Z');
const meals = [0, 1].map(index => ({ id: String(index), date: `2026-12-${14 + index}`, slot: 'breakfast', servings: 2, recipe, status: 'planned' }));
const pantry = () => [{ _id: 'milk', productName: 'Milk', quantity: 0.5, unit: 'liters' }, { _id: 'oats', productName: 'Oats', quantity: 200, unit: 'grams' }, { _id: 'banana', productName: 'Bananas', quantity: 4, unit: 'Pieces' }];

test('weekly totals share stock across meals instead of counting it twice', () => {
  const summary = summarizeWeek(meals, pantry(), [], 'UTC', now);
  const milk = summary.ingredients.find(row => row.id === 'milk');
  assert.equal(milk.requiredQuantity, 800); assert.equal(milk.pantryQuantity, 500); assert.equal(milk.toBuyQuantity, 300);
  assert.equal(summary.plannedMeals, 2); assert.equal(summary.totalServings, 4);
});
test('pending shopping is allocated once across the whole week', () => {
  const result = summarizeWeek(meals, pantry(), [{ name: 'Whole milk', neededQuantity: 0.1, unit: 'liters', isBought: false }], 'UTC', now);
  const milk = result.ingredients.find(row => row.id === 'milk');
  assert.equal(milk.pendingQuantity, 100); assert.equal(milk.toBuyQuantity, 200);
});
test('pantry expiry on the planned meal day and cooked meals affect the forecast', () => {
  const items = pantry(); items[0].quantity = 1; items[0].expiryDate = '2026-12-14';
  assert.equal(summarizeWeek(meals, items, [], 'UTC', now).ingredients.find(row => row.id === 'milk').toBuyQuantity, 400);
  const completed = summarizeWeek(meals.map(meal => ({ ...meal, status: 'cooked' })), items, [], 'UTC', now);
  assert.equal(completed.plannedMeals, 0); assert.equal(completed.cookedMeals, 2); assert.equal(completed.ingredients.length, 0);
});
test('week and slot validation reject invalid dates and out-of-week meals', () => {
  assert.equal(validWeek('2026-12-14'), '2026-12-14');
  assert.throws(() => validWeek('2026-12-15')); assert.throws(() => validWeek('2026-02-30'));
  assert.throws(() => validatePlacement('2026-12-14', '2026-12-21', 'dinner'));
  assert.throws(() => validatePlacement('2026-12-14', '2026-12-14', 'snack'));
});
test('custom recipes normalize units, support new ingredients, and reject duplicates', () => {
  const custom = validateRecipe({ name: 'My tofu bowl', minutes: 10, servings: 2, ingredients: [{ name: 'Firm tofu', quantity: 0.2, unit: 'kg' }], steps: ['Cook the tofu and serve.'] });
  assert.equal(custom.ingredients[0].quantity, 200); assert.equal(custom.ingredients[0].unit, 'grams');
  const matched = matchRecipes([{ _id: 'tofu', productName: 'Firm tofu', quantity: 250, unit: 'grams' }], { servings: 2, now }, [{ ...custom, id: 'mine' }])[0];
  assert.equal(matched.canCook, true); assert.equal(matched.ingredients[0].baseQuantity, 200);
  assert.throws(() => validateRecipe({ ...custom, ingredients: [{ name: 'Milk', quantity: 1, unit: 'grams' }] }));
  assert.throws(() => validateRecipe({ ...custom, ingredients: [{ name: 'Milk', quantity: 1, unit: 'ml' }, { name: 'Whole milk', quantity: 2, unit: 'ml' }] }));
  assert.throws(() => validateRecipe({ ...custom, steps: [] }));
});
