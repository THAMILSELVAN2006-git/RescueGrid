const Notification = require('../models/Notification');
const User = require('../models/User');
const { ROLES, VERIFICATION_STATUS } = require('../utils/constants');
const { AppError } = require('../middleware/errorHandler');

async function createAndEmitNotification({
  io,
  userId,
  type,
  title,
  message,
  link = '',
}) {
  const notification = await Notification.create({
    user: userId,
    type,
    title,
    message,
    link,
  });

  if (io) {
    io.to(`user:${String(userId)}`).emit('notification:new', notification);
  }
  return notification;
}

async function notifyAdmins({ io, type, title, message, link = '' }) {
  const admins = await User.find({
    role: ROLES.ADMIN,
    isActive: true,
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
  }).select('_id');

  if (!admins.length) return [];

  const notifications = await Notification.insertMany(
    admins.map((admin) => ({
      user: admin._id,
      type,
      title,
      message,
      link,
    }))
  );

  if (io) {
    notifications.forEach((n) => {
      io.to(`user:${String(n.user)}`).emit('notification:new', n);
    });
  }

  return notifications;
}

function emitEmergencyEvent({ io, event, emergency }) {
  if (!io || !emergency) return;

  const emergencyId = String(emergency._id);
  const reporterId = emergency.reportedBy?._id
    ? String(emergency.reportedBy._id)
    : String(emergency.reportedBy);

  io.to(`role:${ROLES.ADMIN}`).emit(event, emergency);
  if (reporterId) {
    io.to(`user:${reporterId}`).emit(event, emergency);
  }
  io.to(`emergency:${emergencyId}`).emit(event, emergency);
}

async function listMyNotifications(userId, query = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const filter = { user: userId };
  if (query.unreadOnly === 'true') {
    filter.isRead = false;
  }

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: userId, isRead: false }),
  ]);

  return {
    items,
    unreadCount,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  };
}

async function markAsRead(notificationId, userId) {
  const notification = await Notification.findById(notificationId);
  if (!notification) {
    throw new AppError('Notification not found', 404);
  }
  if (String(notification.user) !== String(userId)) {
    throw new AppError('Forbidden: you cannot update another user notification', 403);
  }
  notification.isRead = true;
  await notification.save();
  return notification;
}

async function markAllAsRead(userId) {
  const result = await Notification.updateMany(
    { user: userId, isRead: false },
    { $set: { isRead: true } }
  );
  return { modifiedCount: result.modifiedCount };
}

module.exports = {
  createAndEmitNotification,
  notifyAdmins,
  emitEmergencyEvent,
  listMyNotifications,
  markAsRead,
  markAllAsRead,
};
