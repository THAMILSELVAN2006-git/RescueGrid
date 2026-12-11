const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const { VERIFICATION_STATUS } = require('../utils/constants');
const { AppError } = require('./errorHandler');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Verifies Bearer JWT token and loads active user onto req.user.
 */
const authenticate = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication required', 401);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Authentication token missing', 401);
  }

  const decoded = jwt.verify(token, env.jwtSecret);
  const user = await User.findById(decoded.sub);

  if (!user) {
    throw new AppError('Authenticated user no longer exists', 401);
  }

  if (!user.isActive) {
    throw new AppError('Account is deactivated. Contact an administrator.', 403);
  }

  req.user = user;
  next();
});

/**
 * Enforces role-based access AND verified account status for operational endpoints.
 */
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }

    if (req.user.verificationStatus !== VERIFICATION_STATUS.VERIFIED) {
      const msg =
        req.user.verificationStatus === VERIFICATION_STATUS.REJECTED
          ? 'Account verification was rejected. Operational access is denied.'
          : 'Account is pending admin verification. Operational access is restricted.';
      return next(new AppError(msg, 403));
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(req.user.role)) {
      return next(
        new AppError('Forbidden: insufficient permissions for this resource', 403)
      );
    }

    return next();
  };
}

module.exports = {
  authenticate,
  authorize,
};
