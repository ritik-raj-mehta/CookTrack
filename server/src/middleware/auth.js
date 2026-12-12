import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const authMiddleware = async (req, res, next) => {
  try {
    let token = req.cookies?.accessToken || req.cookies?.jwt;
    if (!token && req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        isSuccess: false,
        message: 'Not authenticated'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });

    // attach user data to req.user
    const user = await User.findById(decoded.Id || decoded.id).select('kitchenId role isSuspended userName').lean();
    if (!user || user.isSuspended) return res.status(403).json({ isSuccess: false, message: 'Your account is no longer active. Please sign in again.' });
    req.user = { ...decoded, Id: user._id.toString(), KitchenId: user.kitchenId, role: user.role, userName: user.userName };

    next();
  } catch (err) {
    return res.status(401).json({
      isSuccess: false,
      message: 'Token expired or invalid',
      isTokenExpired: err.name === 'TokenExpiredError'
    });
  }
};

/**
 * Ensures authenticated user belongs to the kitchen referenced in route parameters
 * Prevents Broken Object-Level Authorization (BOLA / IDOR)
 */
export const verifyKitchenAccess = (req, res, next) => {
  try {
    const routeKitchenId = req.params.kitchenId;
    const userKitchenId = req.user?.KitchenId || req.user?.kitchenId;

    if (!routeKitchenId) {
      return next();
    }

    if (routeKitchenId !== userKitchenId) {
      return res.status(403).json({
        isSuccess: false,
        message: 'Access denied: You do not belong to this kitchen.'
      });
    }

    next();
  } catch (err) {
    return res.status(500).json({
      isSuccess: false,
      message: 'Authorization check failed: ' + err.message
    });
  }
};

export default authMiddleware;
