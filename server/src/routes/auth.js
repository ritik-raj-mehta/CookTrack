import express from 'express';
import authCtrl from '../controllers/authController.js';
import authMiddleware from '../middleware/auth.js';
import { createAuthLimits } from '../middleware/rateLimits.js';
import { validateAuthInput } from '../middleware/authInput.js';

const router = express.Router();
const limits = createAuthLimits();
router.use(validateAuthInput);

// Register a new user
router.post('/register', ...limits.send, authCtrl.registerUser);

// Register user to a kitchen
router.post('/registerToKitchen', ...limits.send, authCtrl.registerToKitchen);

// Verify OTP and complete signup
router.post('/verify-otp', ...limits.verify, authCtrl.verifyOtpAndRegister);

// Resend OTP
router.post('/resend-otp', ...limits.send, authCtrl.resendOtp);

// Login user
router.post('/login', ...limits.login, authCtrl.loginUser);

// Refresh access token
router.post('/refresh-token', limits.refresh, authCtrl.refreshAccessToken);

// Get logged-in user's profile
router.get('/me', authMiddleware, authCtrl.getMe);
router.get('/expiry-reminders', authMiddleware, authCtrl.getExpiryReminders);
router.put('/expiry-reminders', authMiddleware, authCtrl.updateExpiryReminders);

// Logout user
router.post('/logout', authCtrl.logout);

export default router;
