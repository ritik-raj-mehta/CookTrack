import express from 'express';
import { configureSecurity, apiErrorHandler } from './middleware/security.js';
import authRoutes from './routes/auth.js';
import kitchenRoutes from './routes/kitchen.js';
import superAdminRoutes, { getPublicAnnouncement } from './routes/superAdmin.js';

// The production app is also used by integration tests; no database connection or
// listening socket is created by importing it.
export function createApp(options) {
  const app = express();
  configureSecurity(app, options);
  app.use('/api/auth', authRoutes);
  app.use('/api/kitchen', kitchenRoutes);
  app.use('/api/superadmin', superAdminRoutes);
  app.get('/api/platform/announcement', getPublicAnnouncement);
  app.get('/', (req, res) => res.send('CookTrack MERN server is running'));
  app.use('/api', (req, res) => res.status(404).json({ isSuccess: false, message: 'API endpoint not found.' }));
  app.use(apiErrorHandler);
  return app;
}
