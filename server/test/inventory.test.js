import test, { afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { convertQuantity, validateStockInput } from '../src/utils/inventory.js';
import controller from '../src/controllers/kitchenController.js';
import KitchenItem from '../src/models/KitchenItem.js';
import Kitchen from '../src/models/Kitchen.js';
import ShoppingItem from '../src/models/ShoppingItem.js';
import ItemLog from '../src/models/ItemLog.js';
import User from '../src/models/User.js';
import jwt from 'jsonwebtoken';
import authController from '../src/controllers/authController.js';
import { authMiddleware } from '../src/middleware/auth.js';

afterEach(() => mock.restoreAll());
const request = body => ({ params: { kitchenId: 'HOME01', itemId: 'item-id' }, user: { Id: 'member-id', userName: 'Alex' }, body });
const response = () => ({ statusCode: 200, body: null, status(value) { this.statusCode = value; return this; }, json(value) { this.body = value; return this; } });
const item = { _id: 'item-id', kitchenId: 'HOME01', productName: 'Rice', quantity: 1, unit: 'kg', __v: 0 };

test('converts fractional mass and volume without crossing measurement families', () => {
  assert.equal(convertQuantity(250, 'grams', 'kg'), 0.25);
  assert.equal(convertQuantity(0.25, 'kg', 'grams'), 250);
  assert.equal(convertQuantity(250, 'ml', 'liters'), 0.25);
  assert.equal(convertQuantity(0.1, 'kg', 'kg'), 0.1);
  assert.throws(() => convertQuantity(1, 'kg', 'ml'));
  assert.throws(() => convertQuantity(1, 'cups', 'grams'));
  for (const value of [0, -1, NaN, Infinity, 'bad', null, true, [], 0.00000001]) assert.throws(() => convertQuantity(value, 'kg', 'kg'));
});

test('stock validation rejects invalid quantities, thresholds and calendar dates', () => {
  assert.deepEqual(validateStockInput({ productName: 'Rice', quantity: 0.25, lowStockThreshold: 0, refillTarget: 2, expiryDate: '2028-02-29' }), []);
  for (const input of [{ productName: '' }, { quantity: -1 }, { quantity: null }, { lowStockThreshold: 'bad' }, { refillTarget: Infinity }, { expiryDate: '2026-02-30' }, { expiryDate: '2026-99-99' }]) assert.ok(validateStockInput(input).length);
});

test('pantry deletion scopes the supplied item ID to the authenticated kitchen', async () => {
  mock.method(Kitchen, 'findOne', async () => ({ kitchenItemIds: [], save: async () => {} }));
  const deletion = mock.method(KitchenItem, 'findOneAndDelete', async () => null);
  const res = response();
  await controller.deleteKitchenItem(request({}), res);
  assert.deepEqual(deletion.mock.calls[0].arguments[0], { _id: 'item-id', kitchenId: 'HOME01' });
  assert.equal(res.statusCode, 404);
});

test('shopping deletion never mutates kitchen references for another kitchen’s item', async () => {
  const deletion = mock.method(ShoppingItem, 'findOneAndDelete', async () => null);
  const kitchen = mock.method(Kitchen, 'findOne', async () => { throw new Error('Must not touch kitchen'); });
  const res = response();
  await controller.deleteShoppingItem(request({}), res);
  assert.deepEqual(deletion.mock.calls[0].arguments[0], { _id: 'item-id', kitchenId: 'HOME01' });
  assert.equal(kitchen.mock.callCount(), 0);
  assert.equal(res.statusCode, 404);
});

test('partial usage deducts converted stock, preserves zero-stock entries, and attributes the actor', async () => {
  mock.method(KitchenItem, 'findOne', async () => item);
  const update = mock.method(KitchenItem, 'findOneAndUpdate', async () => ({ ...item, quantity: 0.75 }));
  const log = mock.method(ItemLog, 'create', async value => value);
  const res = response();
  await controller.logItemAction(request({ action: 'consumed', quantityUsed: 250, unit: 'grams' }), res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.remainingQuantity, 0.75);
  assert.equal(res.body.itemRemoved, false);
  assert.equal(log.mock.calls[0].arguments[0].quantity, 0.25);
  assert.equal(log.mock.calls[0].arguments[0].userId, 'member-id');
  assert.equal(update.mock.calls[0].arguments[0].quantity.$gte, 0.25);
  assert.equal(update.mock.calls[0].arguments[0].__v, 0);
});

test('overdraw or concurrent edits produce a conflict without a false usage log', async () => {
  mock.method(KitchenItem, 'findOne', async () => item);
  mock.method(KitchenItem, 'findOneAndUpdate', async () => null);
  const log = mock.method(ItemLog, 'create', async () => {});
  const res = response();
  await controller.logItemAction(request({ action: 'wasted', quantityUsed: 2, unit: 'kg' }), res);
  assert.equal(res.statusCode, 409);
  assert.equal(log.mock.callCount(), 0);
});

test('invalid quantity is rejected before any stock mutation', async () => {
  mock.method(KitchenItem, 'findOne', async () => item);
  const update = mock.method(KitchenItem, 'findOneAndUpdate', async () => {});
  const res = response();
  await controller.logItemAction(request({ action: 'consumed', quantityUsed: -1 }), res);
  assert.equal(res.statusCode, 400);
  assert.equal(update.mock.callCount(), 0);
});

test('a failed activity write restores the reserved quantity', async () => {
  mock.method(KitchenItem, 'findOne', async () => item);
  mock.method(KitchenItem, 'findOneAndUpdate', async () => ({ ...item, quantity: 0.75 }));
  mock.method(ItemLog, 'create', async () => { throw new Error('Simulated database failure'); });
  mock.method(console, 'error', () => {});
  const rollback = mock.method(KitchenItem, 'updateOne', async () => ({}));
  const res = response();
  await controller.logItemAction(request({ action: 'consumed', quantityUsed: 0.25 }), res);
  assert.equal(res.statusCode, 500);
  assert.deepEqual(rollback.mock.calls[0].arguments[1], { $inc: { quantity: 0.25, __v: 1 } });
});

test('linked restocking retains refill settings and the earliest expiry when stock remains', async () => {
  mock.method(Kitchen, 'findOne', async () => ({ kitchenItemIds: [] }));
  const source = { ...item, expiryDate: '2026-12-14', lowStockThreshold: 0.2, refillTarget: 3 };
  mock.method(KitchenItem, 'findOne', async () => source);
  const update = mock.method(KitchenItem, 'findOneAndUpdate', async () => ({ ...source, quantity: 1.5 }));
  const log = mock.method(ItemLog, 'create', async value => value);
  const res = response();
  await controller.addItemsToKitchen(request({ productName: 'Rice', quantity: 500, unit: 'grams', restockItemId: 'item-id', expiryDate: '2026-12-20' }), res);
  assert.equal(res.statusCode, 200);
  const changes = update.mock.calls[0].arguments[1];
  assert.equal(changes.$inc.quantity, 0.5);
  assert.equal(changes.$set.expiryDate, '2026-12-14');
  assert.equal(changes.$set.lowStockThreshold, undefined);
  assert.equal(log.mock.calls[0].arguments[0].quantity, 0.5);
});

test('invalid reminder preferences cannot reach the database', async () => {
  const update = mock.method(User, 'findByIdAndUpdate', () => { throw new Error('Must not write'); });
  const res = response();
  await authController.updateExpiryReminders(request({ enabled: true, daysAhead: 30 }), res, () => {});
  assert.equal(res.statusCode, 400);
  assert.equal(update.mock.callCount(), 0);
});

test('reminder preferences are written only to the authenticated account', async () => {
  const preferences = { enabled: false, daysAhead: 7 };
  const update = mock.method(User, 'findByIdAndUpdate', () => ({ select: async () => ({ expiryReminders: preferences }) }));
  const res = response();
  await authController.updateExpiryReminders(request({ ...preferences, userId: 'other-member' }), res, () => {});
  assert.equal(update.mock.calls[0].arguments[0], 'member-id');
  assert.deepEqual(res.body.preferences, preferences);
});

test('a suspended account is blocked even when its access token is still valid', async () => {
  mock.method(jwt, 'verify', () => ({ Id: 'member-id', KitchenId: 'HOME01' }));
  mock.method(User, 'findById', () => ({ select: () => ({ lean: async () => ({ ...item, isSuspended: true }) }) }));
  const res = response();
  let allowed = false;
  await authMiddleware({ cookies: { accessToken: 'test-token' } }, res, () => { allowed = true; });
  assert.equal(res.statusCode, 403);
  assert.equal(allowed, false);
});
