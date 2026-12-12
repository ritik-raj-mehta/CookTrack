import test from 'node:test';
import assert from 'node:assert/strict';
import { recipes, ingredients } from '../src/data/recipes.js';
import { matchRecipes, ingredientIdFor, localDate, parseServings } from '../src/services/recipeMatcher.js';

const now = new Date('2026-12-12T12:00:00Z');
const match = (items, servings = 2, id = 'banana-oat-porridge') => matchRecipes(items, { now, servings }).find(recipe => recipe.id === id);
const porridge = () => [
  { _id: 'oats', productName: 'Rolled oats', quantity: 0.1, unit: 'kg', expiryDate: '2027-01-01' },
  { _id: 'milk', productName: 'Organic whole milk', quantity: 0.4, unit: 'liters', expiryDate: '2026-12-13' },
  { _id: 'banana', productName: 'Bananas', quantity: 2, unit: 'Pieces' },
];

test('catalogue has unique IDs, explicit positive quantities and supported ingredient definitions', () => {
  assert.equal(new Set(recipes.map(recipe => recipe.id)).size, recipes.length);
  for (const recipe of recipes) {
    assert.equal(new Set(recipe.ingredients.map(row => row.id)).size, recipe.ingredients.length);
    assert.ok(recipe.minutes > 0 && recipe.servings > 0 && recipe.steps.length > 0);
    for (const row of recipe.ingredients) { assert.ok(ingredients[row.id]); assert.ok(row.quantity > 0); }
  }
});

test('matching uses quantities and compatible units, then scales servings', () => {
  const full = match(porridge());
  assert.equal(full.canCook, true); assert.equal(full.matchPercentage, 100);
  assert.equal(full.ingredients.find(row => row.id === 'milk').allocations[0].quantity, 0.4);
  const larger = match(porridge(), 4);
  assert.equal(larger.canCook, false); assert.equal(larger.missingCount, 3); assert.equal(larger.matchPercentage, 50);
  assert.equal(larger.ingredients.find(row => row.id === 'milk').missingQuantity, 400);
});

test('aliases do not confuse dairy with coconut milk or cooked and raw ingredients', () => {
  assert.equal(ingredientIdFor('Organic Whole Milk'), 'milk');
  assert.equal(ingredientIdFor('coconut milk'), undefined);
  assert.equal(ingredientIdFor('dry chickpeas'), undefined);
  assert.equal(ingredientIdFor('cooked chickpeas'), 'chickpea');
  assert.equal(ingredientIdFor('garlic powder'), undefined);
  assert.equal(ingredientIdFor('cooked rice'), undefined);
});

test('expired and malformed dates are excluded, while expiry today remains usable', () => {
  const items = porridge();
  items[1].expiryDate = '2026-12-11'; assert.equal(match(items).canCook, false);
  items[1].expiryDate = '2026-12-12'; assert.equal(match(items).canCook, true);
  items[1].expiryDate = '2027-02-30'; assert.equal(match(items).canCook, false);
});

test('allocation combines compatible lots and consumes earliest expiry first', () => {
  const items = porridge().filter(item => item._id !== 'milk');
  items.push({ _id: 'later', productName: 'Milk', quantity: 0.3, unit: 'liters', expiryDate: '2026-12-15' }, { _id: 'first', productName: 'Whole milk', quantity: 200, unit: 'ml', expiryDate: '2026-12-12' });
  const milk = match(items).ingredients.find(row => row.id === 'milk');
  assert.equal(milk.missingQuantity, 0);
  assert.deepEqual(milk.allocations.map(row => [row.itemId, row.quantity]), [['first', 200], ['later', 0.2]]);
  assert.equal(milk.usesExpiringSoon, true);
});

test('pieces and cups are never guessed as grams or ml', () => {
  const items = porridge(); items[1].unit = 'cups'; items[1].quantity = 2;
  const milk = match(items).ingredients.find(row => row.id === 'milk');
  assert.equal(milk.availableQuantity, 0); assert.equal(milk.unitMismatch, true);
  assert.equal(match(items).canCook, false);
});

test('timezone boundaries and invalid serving inputs are handled explicitly', () => {
  assert.equal(localDate('Asia/Calcutta', new Date('2026-12-12T20:00:00Z')), '2026-12-13');
  assert.equal(localDate('UTC', new Date('2026-12-12T20:00:00Z')), '2026-12-12');
  assert.throws(() => localDate('not-a-timezone'));
  for (const value of [0, 13, 1.5, true, null, [], '2abc']) assert.throws(() => parseServings(value));
});

test('zero stock does not count, and a tiny shortage never displays a 100% match', () => {
  const items = porridge(); items[1].quantity = 0;
  assert.equal(match(items).ingredients.find(row => row.id === 'milk').availableQuantity, 0);
  items[1].quantity = 0.399999;
  assert.equal(match(items).canCook, false); assert.ok(match(items).matchPercentage < 100);
});
