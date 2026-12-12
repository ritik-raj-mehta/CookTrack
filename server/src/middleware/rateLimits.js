import { createHash } from 'node:crypto';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { MongoRateLimitStore } from '../services/rateLimitStore.js';

const minute = 60_000;
const unsafe = req => !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
const emailKey = req => createHash('sha256').update(String(req.body?.userEmail ?? req.body?.email ?? '').trim().toLowerCase()).digest('hex');
const userKey = req => req.user?.Id || req.user?.id || ipKeyGenerator(req.ip);

export function createLimiter(name, limit, windowMs, options = {}) {
  const store = process.env.NODE_ENV === 'production' ? new MongoRateLimitStore(name) : undefined;
  return rateLimit({
    windowMs, limit, store, standardHeaders: 'draft-8', legacyHeaders: false,
    skip: req => req.method === 'OPTIONS',
    handler: (req, res) => {
      const retryAfter = Math.max(1, Math.ceil(((req.rateLimit?.resetTime?.getTime() || Date.now() + windowMs) - Date.now()) / 1000));
      res.set('Retry-After', String(retryAfter));
      res.status(429).json({ isSuccess: false, code: 'RATE_LIMITED', message: `Too many requests. Please try again in ${retryAfter} seconds.`, retryAfter });
    },
    ...options,
  });
}

export function createAuthLimits() {
  const loginIP = createLimiter('login-ip', 20, 15 * minute);
  const loginAccount = createLimiter('login-account', 10, 15 * minute, { keyGenerator: emailKey, skipSuccessfulRequests: true });
  const sendIP = createLimiter('otp-send-ip', 10, 60 * minute);
  const sendAccount = createLimiter('otp-send-account', 3, 15 * minute, { keyGenerator: emailKey });
  const sendCooldown = createLimiter('otp-send-cooldown', 1, minute, { keyGenerator: emailKey });
  const verifyIP = createLimiter('otp-verify-ip', 20, 15 * minute);
  const verifyAccount = createLimiter('otp-verify-account', 10, 15 * minute, { keyGenerator: emailKey });
  const refresh = createLimiter('token-refresh-ip', 60, 15 * minute);
  return { login: [loginIP, loginAccount], send: [sendIP, sendAccount, sendCooldown], verify: [verifyIP, verifyAccount], refresh };
}

// These run only after the database-backed authentication middleware sets req.user.
export const writeLimiter = createLimiter('member-writes', 60, minute, { keyGenerator: userKey, skip: req => !unsafe(req) });
export const expensiveLimiter = createLimiter('member-expensive', 30, minute, { keyGenerator: userKey });
export const adminWriteLimiter = createLimiter('admin-writes', 10, minute, { keyGenerator: userKey, skip: req => !unsafe(req) });
