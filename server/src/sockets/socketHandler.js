const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const { VERIFICATION_STATUS } = require('../utils/constants');

function initSocketHandlers(io) {
  io.use(async (socket, next) => {
    try {
      const rawToken =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');

      if (!rawToken) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(rawToken, env.jwtSecret);
      const user = await User.findById(decoded.sub).select(
        '_id role isActive verificationStatus'
      );

      if (!user || !user.isActive) {
        return next(new Error('User unauthorized or inactive'));
      }

      socket.user = {
        id: user._id.toString(),
        role: user.role,
        verificationStatus: user.verificationStatus,
      };
      return next();
    } catch {
      return next(new Error('Invalid authentication token'));
    }
  });

  io.on('connection', (socket) => {
    const { id, role, verificationStatus } = socket.user;
    socket.join(`user:${id}`);

    if (verificationStatus === VERIFICATION_STATUS.VERIFIED) {
      socket.join(`role:${role}`);
    }

    socket.on('emergency:join', (emergencyId) => {
      if (typeof emergencyId === 'string' && emergencyId.trim()) {
        socket.join(`emergency:${emergencyId.trim()}`);
      }
    });

    socket.on('emergency:leave', (emergencyId) => {
      if (typeof emergencyId === 'string' && emergencyId.trim()) {
        socket.leave(`emergency:${emergencyId.trim()}`);
      }
    });
  });
}

module.exports = { initSocketHandlers };
