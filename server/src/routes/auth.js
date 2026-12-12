import express from 'express';
import authCtrl from '../controllers/authController.js';
import authMiddleware from '../middleware/auth.js';

const router = express.Router();

// Register a new user
router.post('/register', authCtrl.registerUser);

// Register user to a kitchen
router.post('/registerToKitchen', authCtrl.registerToKitchen);

// Verify OTP and complete signup
router.post('/verify-otp', authCtrl.verifyOtpAndRegister);

// Resend OTP
router.post('/resend-otp', authCtrl.resendOtp);

// Login user
router.post('/login', authCtrl.loginUser);

// Refresh access token
router.post('/refresh-token', authCtrl.refreshAccessToken);

// Get logged-in user's profile
router.get('/me', authMiddleware, authCtrl.getMe);
router.get('/expiry-reminders', authMiddleware, authCtrl.getExpiryReminders);
router.put('/expiry-reminders', authMiddleware, authCtrl.updateExpiryReminders);

// Logout user
router.post('/logout', authCtrl.logout);

export default router;
