import { mondayOf, shiftDate } from '../src/utils/mealDates.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { expiryDays, refillQuantity, getThreshold } from '../src/utils/inventory.ts';

test('expiry uses whole local calendar days, including month and year boundaries', () => {
  const lateEvening = new Date(2026, 11, 31, 23, 59);
  assert.equal(expiryDays('2026-12-31', lateEvening), 0);
  assert.equal(expiryDays('2027-01-01', lateEvening), 1);
  assert.equal(expiryDays('2026-12-30', lateEvening), -1);
  assert.equal(expiryDays('2026-02-30', lateEvening), null);
  assert.equal(expiryDays('', lateEvening), null);
});

test('refill respects zero thresholds and fractional targets without negative purchases', () => {
  assert.equal(getThreshold({ lowStockThreshold: 0 }), 0);
  assert.equal(refillQuantity({ quantity: 0.2, refillTarget: 0.5 }), 0.3);
  assert.equal(refillQuantity({ quantity: 6, refillTarget: 5 }), 0);
  assert.equal(refillQuantity({ quantity: 0 }), 5);
});


test('planner weeks begin on Monday across month and year boundaries', () => {
  assert.equal(mondayOf(new Date(2027, 0, 3, 23, 30)), '2026-12-28');
  assert.equal(mondayOf(new Date(2026, 11, 14, 0, 1)), '2026-12-14');
  assert.equal(shiftDate('2026-12-28', 6), '2027-01-03');
});
