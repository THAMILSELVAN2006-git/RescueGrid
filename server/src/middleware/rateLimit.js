const rateLimit = require('express-rate-limit');

const rateLimitMessage = (message) => ({
  success: false,
  message,
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: rateLimitMessage('Too many requests, please try again later.'),
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: rateLimitMessage('Too many authentication attempts, please try again later.'),
});

const emergencySubmitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: rateLimitMessage('Too many emergency submissions from this IP, please wait before retrying.'),
});

module.exports = {
  apiLimiter,
  authLimiter,
  emergencySubmitLimiter,
};
