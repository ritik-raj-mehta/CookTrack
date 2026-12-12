import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createLimiter } from './rateLimits.js';

export function trustedOrigins(env = process.env) {
  const defaults = env.NODE_ENV === 'production' ? [] : [3000, 5173, 5174, 5175, 5176].flatMap(port => [`http://localhost:${port}`, `http://127.0.0.1:${port}`]);
  return new Set([...defaults, ...(env.CLIENT_URL || '').split(',').map(value => value.trim()).filter(Boolean)].map(value => {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw new Error('CLIENT_URL must contain exact HTTP(S) origins.');
    return url.origin;
  }));
}

export function proxyTrust(value) {
  if (!value || value === 'false' || value === '0') return false;
  if (value === 'true') throw new Error('TRUST_PROXY must specify proxy hops or trusted proxy addresses, never true.');
  return /^\d+$/.test(value) ? Number(value) : value.split(',').map(part => part.trim());
}

function safeKeys(value, depth = 0) {
  if (depth > 20) return false;
  if (!value || typeof value !== 'object') return true;
  return Object.entries(value).every(([key, nested]) => !key.startsWith('$') && !key.includes('.') && !['__proto__', 'constructor', 'prototype'].includes(key) && safeKeys(nested, depth + 1));
}

export function configureSecurity(app, { env = process.env, apiLimiter } = {}) {
  const origins = trustedOrigins(env);
  app.disable('x-powered-by');
  app.set('trust proxy', proxyTrust(env.TRUST_PROXY));
  app.use(helmet());
  app.use(compression());
  // Reject untrusted origins rather than merely hiding the response. This also
  // protects SameSite=None authentication cookies against cross-site writes.
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const origin = req.get('Origin');
    if ((origin && !origins.has(origin)) || req.get('Sec-Fetch-Site') === 'cross-site' && !origin) return res.status(403).json({ isSuccess: false, message: 'Request origin is not allowed.' });
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !origin && /(?:^|;\s*)(?:accessToken|jwt|refreshToken)=/.test(req.get('Cookie') || '')) return res.status(403).json({ isSuccess: false, message: 'An allowed Origin header is required for cookie-authenticated changes.' });
    next();
  });
  app.use(cors({
    origin: (origin, callback) => callback(null, !origin || origins.has(origin)), credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-Requested-With'],
    exposedHeaders: ['Retry-After', 'RateLimit', 'RateLimit-Policy'], maxAge: 600,
  }));
  app.use('/api', apiLimiter || createLimiter('api-ip', 600, 15 * 60_000));
  app.use(express.json({ limit: '128kb' }));
  app.use(cookieParser());
  app.use('/api', (req, res, next) => {
    if (!safeKeys(req.body) || !safeKeys(req.query)) return res.status(400).json({ isSuccess: false, message: 'Request contains unsupported fields or excessive nesting.' });
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && (req.get('Content-Length') || req.get('Transfer-Encoding')) && !req.is('application/json')) return res.status(415).json({ isSuccess: false, message: 'Use application/json for API request bodies.' });
    next();
  });
}

export function apiErrorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.too.large') return res.status(413).json({ isSuccess: false, message: 'Request body is too large.' });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ isSuccess: false, message: 'Request body must contain valid JSON.' });
  console.error('Unhandled API error:', error);
  return res.status(500).json({ isSuccess: false, message: 'Unable to complete this request. Please try again.' });
}
