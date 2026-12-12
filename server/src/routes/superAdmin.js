import { adminWriteLimiter, expensiveLimiter } from '../middleware/rateLimits.js';
import express from 'express';
import { superAdminAuth } from '../middleware/superAdminAuth.js';
import {
  getPlatformStats,
  getAllKitchens,
  inspectKitchen,
  deleteKitchenAsSuperAdmin,
  getAllUsers,
  toggleUserSuspension,
  updateUserRole,
  getAuditLogs,
  getPlatformSettings,
  updatePlatformSettings,
  triggerSystemCleanup,
  getPublicAnnouncement,
} from '../controllers/superAdminController.js';

const router = express.Router();

// Public announcement route (no auth)
router.get('/announcement/public', getPublicAnnouncement);

// Protected routes (Super Admin only)
router.use(superAdminAuth);
router.use(adminWriteLimiter, expensiveLimiter);
router.use((req, res, next) => {
  for (const [key, max] of [['page', 10000], ['limit', 100]]) {
    if (req.query[key] !== undefined && (typeof req.query[key] !== 'string' || !/^\d+$/.test(req.query[key]) || Number(req.query[key]) < 1 || Number(req.query[key]) > max)) return res.status(400).json({ isSuccess: false, message: `Choose a valid ${key}.` });
  }
  if (req.query.search !== undefined && (typeof req.query.search !== 'string' || req.query.search.length > 100)) return res.status(400).json({ isSuccess: false, message: 'Search must be up to 100 characters.' });
  next();
});

router.get('/stats', getPlatformStats);
router.get('/kitchens', getAllKitchens);
router.get('/kitchens/:kitchenId', inspectKitchen);
router.delete('/kitchens/:kitchenId', deleteKitchenAsSuperAdmin);

router.get('/users', getAllUsers);
router.patch('/users/:userId/suspend', toggleUserSuspension);
router.patch('/users/:userId/role', updateUserRole);

router.get('/logs', getAuditLogs);
router.get('/settings', getPlatformSettings);
router.put('/settings', updatePlatformSettings);
router.post('/cleanup', triggerSystemCleanup);

export { getPublicAnnouncement };
export default router;
