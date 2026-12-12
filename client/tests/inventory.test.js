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
