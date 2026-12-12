import { before, after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import authRoutes from '../src/routes/auth.js';
import kitchenRoutes from '../src/routes/kitchen.js';
import User from '../src/models/User.js';
import Kitchen from '../src/models/Kitchen.js';
import KitchenItem from '../src/models/KitchenItem.js';
import ShoppingItem from '../src/models/ShoppingItem.js';
import ItemLog from '../src/models/ItemLog.js';
import CookingSession from '../src/models/CookingSession.js';
import CustomRecipe from '../src/models/CustomRecipe.js';
import WeeklyPlan from '../src/models/WeeklyPlan.js';
import { randomUUID } from 'node:crypto';

// Never reads .env or accepts a database URI: every write goes to this disposable instance.
let database, server, base, user, otherUser, token;
process.env.JWT_SECRET = 'cooktrack-isolated-integration-test-secret';
const auth = () => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });
async function api(path, method = 'GET', body) {
  const response = await fetch(`${base}${path}`, { method, headers: auth(), body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: response.status, data: await response.json() };
}
async function stock(fields = {}) {
  const item = await KitchenItem.create({ kitchenId: 'TEST01', productName: 'Rice', quantity: 1, unit: 'kg', ...fields });
  await Kitchen.updateOne({ kitchenId: item.kitchenId }, { $push: { kitchenItemIds: item._id } });
  return item;
}
before(async () => {
  database = await MongoMemoryReplSet.create({ binary: { version: '7.0.24', downloadDir: fileURLToPath(new URL('../node_modules/.cache/mongodb-binaries', import.meta.url)) }, replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(database.getUri(), { dbName: 'cooktrack_isolated_integration' });
  await Promise.all([User.init(), Kitchen.init(), KitchenItem.init(), ShoppingItem.init(), ItemLog.init(), CookingSession.init(), CustomRecipe.init(), WeeklyPlan.init()]);
  const app = express();
  app.use(express.json()); app.use(cookieParser());
  app.use('/api/auth', authRoutes); app.use('/api/kitchen', kitchenRoutes);
  app.use((error, req, res, next) => { void next; res.status(error.status || 500).json({ message: error.message }); });
  server = app.listen(0, '127.0.0.1'); await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}`;
}, { timeout: 300000 });
after(async () => {
  if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
  await mongoose.disconnect();
  if (database) await database.stop();
});
beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Kitchen.deleteMany({}), KitchenItem.deleteMany({}), ShoppingItem.deleteMany({}), ItemLog.deleteMany({}), CookingSession.deleteMany({}), CustomRecipe.deleteMany({}), WeeklyPlan.deleteMany({})]);
  [user, otherUser] = await User.create([
    { userName: 'Test Cook', userEmail: 'cook@example.test', userPassword: 'unused-test-hash', phoneNumber: '0000000000', kitchenId: 'TEST01', role: 'KitchenAdmin' },
    { userName: 'Other Cook', userEmail: 'other@example.test', userPassword: 'unused-test-hash', phoneNumber: '0000000001', kitchenId: 'OTHER1' }
  ]);
  await Kitchen.create([{ kitchenId: 'TEST01', kitchenName: 'Test kitchen', members: [String(user._id)] }, { kitchenId: 'OTHER1', kitchenName: 'Other kitchen', members: [String(otherUser._id)] }]);
  token = jwt.sign({ Id: String(user._id), KitchenId: 'TEST01' }, process.env.JWT_SECRET, { expiresIn: '5m' });
});

test('reminder settings persist through HTTP and a fresh database read', async () => {
  assert.equal((await api('/api/auth/expiry-reminders', 'PUT', { enabled: false, daysAhead: 7 })).status, 200);
  assert.deepEqual((await api('/api/auth/expiry-reminders')).data.preferences, { enabled: false, daysAhead: 7 });
  assert.equal((await User.findById(user._id).lean()).expiryReminders.daysAhead, 7);
  assert.equal((await api('/api/auth/expiry-reminders', 'PUT', { enabled: true, daysAhead: 99 })).status, 400);
});

test('fractional usage executes the MongoDB update pipeline and writes one attributed log', async () => {
  const item = await stock();
  const result = await api(`/api/kitchen/item-action/TEST01/${item._id}`, 'POST', { action: 'consumed', quantityUsed: 250, unit: 'grams' });
  assert.equal(result.status, 200);
  assert.equal((await KitchenItem.findById(item._id)).quantity, 0.75);
  const logs = await ItemLog.find({ action: 'consumed' }).lean();
  assert.equal(logs.length, 1); assert.equal(logs[0].quantity, 0.25); assert.equal(logs[0].userId, String(user._id));
});

test('simultaneous consumption cannot overdraw stock or overstate logged usage', async () => {
  const item = await stock();
  const results = await Promise.all(Array.from({ length: 4 }, () => api(`/api/kitchen/item-action/TEST01/${item._id}`, 'POST', { action: 'consumed', quantityUsed: 0.75 })));
  assert.equal(results.filter(result => result.status === 200).length, 1);
  assert.ok(results.filter(result => result.status !== 200).every(result => result.status === 409));
  assert.equal((await KitchenItem.findById(item._id)).quantity, 0.25);
  assert.equal(await ItemLog.countDocuments({ action: 'consumed' }), 1);
});

test('linked restocking preserves settings and uses converted quantities in the database', async () => {
  const item = await stock({ quantity: 0, lowStockThreshold: 0.5, refillTarget: 3, expiryDate: '2026-01-01' });
  const result = await api('/api/kitchen/addItems/TEST01', 'POST', { restockItemId: String(item._id), productName: 'Rice', quantity: 500, unit: 'grams', expiryDate: '2030-01-01' });
  assert.equal(result.status, 200);
  const saved = await KitchenItem.findById(item._id);
  assert.equal(saved.quantity, 0.5); assert.equal(saved.refillTarget, 3); assert.equal(saved.lowStockThreshold, 0.5); assert.equal(saved.expiryDate, '2030-01-01');
  assert.equal(await KitchenItem.countDocuments(), 1);
});

test('cross-kitchen reads, updates, deletions and forged ownership are rejected', async () => {
  const otherItem = await stock({ kitchenId: 'OTHER1' });
  assert.equal((await api('/api/kitchen/kitchenItems/OTHER1')).status, 403);
  assert.equal((await api(`/api/kitchen/kitchen/TEST01/item/${otherItem._id}`, 'PUT', { quantity: 0 })).status, 404);
  assert.equal((await api(`/api/kitchen/kitchen/TEST01/item/${otherItem._id}`, 'DELETE')).status, 404);
  assert.equal((await KitchenItem.findById(otherItem._id)).quantity, 1);
  const shopping = await ShoppingItem.create({ kitchenId: 'OTHER1', name: 'Milk', neededQuantity: 1 });
  assert.equal((await api(`/api/kitchen/shoppingItem/TEST01/${shopping._id}`, 'DELETE')).status, 404);
  assert.ok(await ShoppingItem.exists({ _id: shopping._id }));
});

test('suspension and membership changes take effect with an already-issued token', async () => {
  await User.updateOne({ _id: user._id }, { $set: { kitchenId: 'OTHER1' } });
  assert.equal((await api('/api/kitchen/kitchenItems/TEST01')).status, 403);
  await User.updateOne({ _id: user._id }, { $set: { isSuspended: true } });
  assert.equal((await api('/api/kitchen/kitchenItems/OTHER1')).status, 403);
});

async function porridgeStock() {
  return Promise.all([
    stock({ productName: 'Rolled oats', quantity: 0.1, unit: 'kg' }),
    stock({ productName: 'Milk', quantity: 0.4, unit: 'liters', expiryDate: '2090-01-01' }),
    stock({ productName: 'Bananas', quantity: 2, unit: 'Pieces' })
  ]);
}
const cookPath = '/api/kitchen/recipes/TEST01/banana-oat-porridge/cook';
const meal = () => ({ servings: 2, timeZone: 'UTC', requestId: randomUUID() });

test('recipe reads are scoped, scaled, and reject invalid inputs', async () => {
  await porridgeStock();
  const response = await api('/api/kitchen/recipes/TEST01?servings=2&timeZone=UTC');
  assert.equal(response.status, 200);
  assert.equal(response.data.data.find(recipe => recipe.id === 'banana-oat-porridge').canCook, true);
  assert.equal((await api('/api/kitchen/recipes/OTHER1')).status, 403);
  assert.equal((await api('/api/kitchen/recipes/OTHER1/banana-oat-porridge/cook', 'POST', meal())).status, 403);
  assert.equal((await api('/api/kitchen/recipes/OTHER1/banana-oat-porridge/shopping', 'POST', { servings: 2 })).status, 403);
  assert.equal((await api('/api/kitchen/recipes/TEST01?servings=99')).status, 400);
  assert.equal((await api('/api/kitchen/recipes/TEST01?timeZone=invalid')).status, 400);
});

test('cooking commits all stock deductions and attributed logs in one transaction', async () => {
  const items = await porridgeStock();
  const result = await api(cookPath, 'POST', meal());
  assert.equal(result.status, 200);
  assert.equal(result.data.data.updatedItems.length, 3);
  for (const item of items) assert.equal((await KitchenItem.findById(item._id)).quantity, 0);
  assert.equal(await CookingSession.countDocuments({ kitchenId: 'TEST01' }), 1);
  const logs = await ItemLog.find({ action: 'consumed' }).lean();
  assert.equal(logs.length, 3); assert.ok(logs.every(log => log.userId === String(user._id)));
});

test('simultaneous meals cannot partially deduct or overdraw shared stock', async () => {
  const items = await porridgeStock();
  const results = await Promise.all([api(cookPath, 'POST', meal()), api(cookPath, 'POST', meal())]);
  assert.deepEqual(results.map(result => result.status).sort(), [200, 409]);
  assert.equal(await CookingSession.countDocuments(), 1);
  assert.equal(await ItemLog.countDocuments({ action: 'consumed' }), 3);
  for (const item of items) assert.equal((await KitchenItem.findById(item._id)).quantity, 0);
});

test('replaying a cooking request after stock reaches zero never deducts a second time', async () => {
  await porridgeStock();
  const body = meal();
  assert.equal((await api(cookPath, 'POST', body)).status, 200);
  const replay = await api(cookPath, 'POST', body);
  assert.equal(replay.status, 200); assert.equal(replay.data.data.replayed, true);
  assert.equal((await api(cookPath, 'POST', { ...body, servings: 1 })).status, 409);
  assert.equal(await ItemLog.countDocuments({ action: 'consumed' }), 3);
  assert.equal(await CookingSession.countDocuments(), 1);
});

test('two simultaneous copies of one cooking request commit once', async () => {
  await porridgeStock();
  const body = meal();
  const results = await Promise.all([api(cookPath, 'POST', body), api(cookPath, 'POST', body)]);
  assert.ok(results.every(result => result.status === 200));
  assert.equal(await ItemLog.countDocuments({ action: 'consumed' }), 3);
  assert.equal(await CookingSession.countDocuments(), 1);
});

test('failure to insert an activity log rolls back every ingredient deduction', async () => {
  const items = await porridgeStock();
  await mongoose.connection.db.command({ collMod: ItemLog.collection.name, validator: { $jsonSchema: { required: ['integrationBlocked'] } } });
  try {
    const result = await api(cookPath, 'POST', meal());
    assert.equal(result.status, 503);
    for (const item of items) assert.equal((await KitchenItem.findById(item._id)).quantity, item.quantity);
    assert.equal(await CookingSession.countDocuments(), 0);
    assert.equal(await ItemLog.countDocuments({ action: 'consumed' }), 0);
  } finally { await mongoose.connection.db.command({ collMod: ItemLog.collection.name, validator: {} }); }
});

test('shopping shortages account for compatible pending quantities and repeated clicks', async () => {
  await stock({ productName: 'Rolled oats', quantity: 0.1, unit: 'kg' });
  await stock({ productName: 'Milk', quantity: 0.1, unit: 'liters' });
  await ShoppingItem.create({ kitchenId: 'TEST01', name: 'Whole milk', neededQuantity: 0.1, unit: 'liters' });
  const path = '/api/kitchen/recipes/TEST01/banana-oat-porridge/shopping';
  const results = await Promise.all([api(path, 'POST', { servings: 2 }), api(path, 'POST', { servings: 2 })]);
  assert.ok(results.every(result => result.status === 200));
  const pending = await ShoppingItem.find({ kitchenId: 'TEST01', isBought: false }).lean();
  assert.equal(pending.length, 2);
  assert.ok(Math.abs(pending.find(item => item.name === 'Whole milk').neededQuantity - 0.3) < 0.000001);
  assert.equal(pending.find(item => item.name === 'Bananas').neededQuantity, 2);
  assert.equal((await api(path, 'POST', { servings: 2 })).data.data.length, 0);
});

test('expired ingredients cannot be used by direct cooking requests', async () => {
  const items = await porridgeStock();
  await KitchenItem.updateOne({ _id: items[1]._id }, { $set: { expiryDate: '2020-01-01' } });
  assert.equal((await api(cookPath, 'POST', meal())).status, 409);
  assert.equal((await KitchenItem.findById(items[0]._id)).quantity, 0.1);
  assert.equal(await CookingSession.countDocuments(), 0);
});

const weekPath = '/api/kitchen/meal-plans/TEST01/2026-12-14';
const planned = (version = 0, extra = {}) => ({ id: randomUUID(), recipeId: 'banana-oat-porridge', date: '2026-12-14', slot: 'breakfast', servings: 2, version, ...extra });
const savedRecipe = (quantity = 100) => ({ name: 'Our tofu bowl', subtitle: 'A family favourite', minutes: 15, servings: 2, kind: 'bowl', ingredients: [{ name: 'Firm tofu', quantity, unit: 'grams' }], steps: ['Cook and serve the tofu.'] });

test('saved recipes persist, match new ingredients, and remain scoped to the kitchen', async () => {
  const saved = await api('/api/kitchen/saved-recipes/TEST01', 'POST', savedRecipe());
  assert.equal(saved.status, 201);
  await stock({ productName: 'Firm tofu', quantity: 0.2, unit: 'kg' });
  const catalogue = await api('/api/kitchen/recipes/TEST01');
  const recipe = catalogue.data.data.find(recipe => recipe.id === saved.data.data.id);
  assert.equal(recipe.canCook, true); assert.equal(recipe.isCustom, true);
  assert.equal((await api(`/api/kitchen/saved-recipes/OTHER1/${recipe.id}`, 'PUT', { ...savedRecipe(), version: 0 })).status, 403);
  assert.equal((await api(`/api/kitchen/saved-recipes/TEST01/${recipe.id}`, 'PUT', { ...savedRecipe(200), version: 0 })).status, 200);
  assert.equal((await api(`/api/kitchen/saved-recipes/TEST01/${recipe.id}`, 'PUT', { ...savedRecipe(300), version: 0 })).status, 409);
});

test('planning, resizing, and removing meals never change pantry quantities', async () => {
  const items = await porridgeStock();
  const meal = planned();
  assert.equal((await api(`${weekPath}/meals`, 'POST', meal)).status, 201);
  assert.equal((await api(`${weekPath}/meals`, 'POST', meal)).status, 200);
  let plan = (await api(weekPath)).data.data;
  assert.equal(plan.meals.length, 1);
  assert.equal((await api(`${weekPath}/meals/${meal.id}`, 'PATCH', { version: plan.version, servings: 3 })).status, 200);
  plan = (await api(weekPath)).data.data;
  assert.equal(plan.meals[0].servings, 3);
  assert.equal((await api(`${weekPath}/meals/${meal.id}`, 'DELETE', { version: plan.version })).status, 200);
  for (const item of items) assert.equal((await KitchenItem.findById(item._id)).quantity, item.quantity);
  assert.equal(await CookingSession.countDocuments(), 0);
});

test('a planned recipe snapshot survives edits to the saved recipe', async () => {
  const saved = (await api('/api/kitchen/saved-recipes/TEST01', 'POST', savedRecipe(100))).data.data;
  const meal = planned(0, { recipeId: saved.id });
  assert.equal((await api(`${weekPath}/meals`, 'POST', meal)).status, 201);
  await api(`/api/kitchen/saved-recipes/TEST01/${saved.id}`, 'PUT', { ...savedRecipe(200), version: 0 });
  const plan = (await api(weekPath)).data.data;
  assert.equal(plan.meals[0].currentMatch.ingredients[0].requiredQuantity, 100);
});

test('weekly shopping accounts for all meals, existing stock, and pending purchases', async () => {
  await stock({ productName: 'Milk', quantity: 0.5, unit: 'liters' });
  await stock({ productName: 'Rolled oats', quantity: 200, unit: 'grams' });
  await stock({ productName: 'Bananas', quantity: 4, unit: 'Pieces' });
  await ShoppingItem.create({ kitchenId: 'TEST01', name: 'Whole milk', neededQuantity: 0.1, unit: 'liters' });
  await api(`${weekPath}/meals`, 'POST', planned());
  let plan = (await api(weekPath)).data.data;
  await api(`${weekPath}/meals`, 'POST', planned(plan.version, { date: '2026-12-15' }));
  plan = (await api(weekPath)).data.data;
  assert.equal(plan.summary.ingredients.find(row => row.id === 'milk').toBuyQuantity, 200);
  assert.equal((await api(`${weekPath}/shopping`, 'POST', { version: plan.version })).status, 200);
  plan = (await api(weekPath)).data.data;
  assert.equal((await api(`${weekPath}/shopping`, 'POST', { version: plan.version })).data.data.length, 0);
  const milk = await ShoppingItem.findOne({ kitchenId: 'TEST01', name: 'Whole milk' });
  assert.ok(Math.abs(milk.neededQuantity - 0.3) < 0.000001);
  assert.equal((await KitchenItem.findOne({ productName: 'Milk' })).quantity, 0.5);
});

test('simultaneous slot edits cannot create duplicate meals or overwrite a stale plan', async () => {
  const results = await Promise.all([api(`${weekPath}/meals`, 'POST', planned()), api(`${weekPath}/meals`, 'POST', planned())]);
  assert.deepEqual(results.map(result => result.status).sort(), [201, 409]);
  const plan = (await api(weekPath)).data.data;
  assert.equal(plan.meals.length, 1);
  assert.equal((await api(`${weekPath}/meals/${plan.meals[0].id}`, 'PATCH', { version: 0, servings: 4 })).status, 409);
  assert.equal((await api('/api/kitchen/meal-plans/OTHER1/2026-12-14')).status, 403);
});

test('cooking a planned meal commits once, including concurrent retries', async () => {
  await porridgeStock(); const meal = planned();
  await api(`${weekPath}/meals`, 'POST', meal);
  const results = await Promise.all([api(`${weekPath}/meals/${meal.id}/cook`, 'POST', { version: 1 }), api(`${weekPath}/meals/${meal.id}/cook`, 'POST', { version: 1 })]);
  assert.ok(results.every(result => result.status === 200));
  const plan = (await api(weekPath)).data.data;
  assert.equal(plan.meals[0].status, 'cooked'); assert.equal(plan.summary.plannedMeals, 0);
  assert.equal(await ItemLog.countDocuments({ action: 'consumed' }), 3);
  assert.equal(await CookingSession.countDocuments(), 1);
  assert.equal((await api(`${weekPath}/meals/${meal.id}`, 'PATCH', { version: plan.version, servings: 4 })).status, 409);
});

test('cooking rejects a stale serving confirmation without changing stock', async () => {
  const items = await porridgeStock(); const meal = planned();
  await api(`${weekPath}/meals`, 'POST', meal);
  await api(`${weekPath}/meals/${meal.id}`, 'PATCH', { version: 1, servings: 1 });
  assert.equal((await api(`${weekPath}/meals/${meal.id}/cook`, 'POST', { version: 1 })).status, 409);
  for (const item of items) assert.equal((await KitchenItem.findById(item._id)).quantity, item.quantity);
  assert.equal((await api(`${weekPath}/meals/${meal.id}/cook`, 'POST', { version: 2 })).status, 200);
  assert.equal((await KitchenItem.findById(items[1]._id)).quantity, 0.2);
});

test('a planned meal remains planned and preserves stock when activity logging fails', async () => {
  const items = await porridgeStock(); const meal = planned();
  await api(`${weekPath}/meals`, 'POST', meal);
  await mongoose.connection.db.command({ collMod: ItemLog.collection.name, validator: { $jsonSchema: { required: ['integrationBlocked'] } } });
  try {
    assert.equal((await api(`${weekPath}/meals/${meal.id}/cook`, 'POST', { version: 1 })).status, 503);
    assert.equal((await WeeklyPlan.findOne({ kitchenId: 'TEST01' })).meals[0].status, 'planned');
    assert.equal(await CookingSession.countDocuments(), 0);
    for (const item of items) assert.equal((await KitchenItem.findById(item._id)).quantity, item.quantity);
  } finally { await mongoose.connection.db.command({ collMod: ItemLog.collection.name, validator: {} }); }
});

test('a kitchen member can read shared recipes but cannot overwrite another author', async () => {
  const saved = (await api('/api/kitchen/saved-recipes/TEST01', 'POST', savedRecipe())).data.data;
  const member = await User.create({ userName: 'Member', userEmail: 'member@example.test', userPassword: 'unused-test-hash', phoneNumber: '0000000002', kitchenId: 'TEST01', role: 'User' });
  token = jwt.sign({ Id: String(member._id), KitchenId: 'TEST01' }, process.env.JWT_SECRET);
  assert.equal((await api('/api/kitchen/recipes/TEST01')).status, 200);
  assert.equal((await api(`/api/kitchen/saved-recipes/TEST01/${saved.id}`, 'PUT', { ...savedRecipe(200), version: 0 })).status, 403);
});
