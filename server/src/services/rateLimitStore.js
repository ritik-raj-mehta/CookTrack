import { createHash } from 'node:crypto';
import RateLimit from '../models/RateLimit.js';

// Shared counters survive restarts and work across API instances. TTL only cleans up;
// increment itself resets expired windows, so delayed TTL deletion cannot extend a ban.
export class MongoRateLimitStore {
  localKeys = false;
  constructor(namespace) { this.namespace = namespace; this.prefix = `${namespace}:`; }
  init({ windowMs }) { this.windowMs = windowMs; }
  id(key) { return `${this.prefix}${createHash('sha256').update(key).digest('hex')}`; }
  async increment(key) {
    const now = new Date();
    const expired = { $lte: [{ $ifNull: ['$resetTime', new Date(0)] }, now] };
    const pipeline = [{ $set: {
      totalHits: { $cond: [expired, 1, { $add: ['$totalHits', 1] }] },
      resetTime: { $cond: [expired, new Date(now.getTime() + this.windowMs), '$resetTime'] },
    } }];
    const update = () => RateLimit.findOneAndUpdate({ _id: this.id(key) }, pipeline, { upsert: true, updatePipeline: true, returnDocument: 'after', setDefaultsOnInsert: false }).lean();
    let record;
    try { record = await update(); }
    catch (error) { if (error.code !== 11000) throw error; record = await update(); }
    return { totalHits: record.totalHits, resetTime: record.resetTime };
  }
  async decrement(key) {
    await RateLimit.updateOne({ _id: this.id(key), totalHits: { $gt: 0 } }, { $inc: { totalHits: -1 } });
  }
  async resetKey(key) { await RateLimit.deleteOne({ _id: this.id(key) }); }
}
