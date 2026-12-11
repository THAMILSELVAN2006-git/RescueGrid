const User = require('../models/User');
const Hospital = require('../models/Hospital');
const Ambulance = require('../models/Ambulance');
const Volunteer = require('../models/Volunteer');
const Notification = require('../models/Notification');
const { AppError } = require('../middleware/errorHandler');
const { logAudit } = require('./auditService');
const {
  VERIFICATION_STATUS,
  AMBULANCE_STATUS,
} = require('../utils/constants');

async function listUsers(query = {}) {
  const {
    role,
    verificationStatus,
    isActive,
    district,
    search,
    page = 1,
    limit = 20,
  } = query;

  const filter = {};
  if (role) filter.role = role;
  if (verificationStatus) filter.verificationStatus = verificationStatus;
  if (isActive !== undefined && isActive !== '') {
    filter.isActive = isActive === true || isActive === 'true';
  }
  if (district) filter.district = district;
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    User.find(filter)
      .populate('organizationRef')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    User.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  };
}

async function verifyUser({ userId, status, reason = '', actor, ip = '' }) {
  if (![VERIFICATION_STATUS.VERIFIED, VERIFICATION_STATUS.REJECTED].includes(status)) {
    throw new AppError('Verification status must be VERIFIED or REJECTED', 400);
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  const previousStatus = user.verificationStatus;
  user.verificationStatus = status;
  await user.save();

  // Sync linked organization record if applicable
  if (user.organizationRef && user.organizationModel === 'Hospital') {
    await Hospital.findByIdAndUpdate(user.organizationRef, {
      verificationStatus: status,
    });
  } else if (user.organizationRef && user.organizationModel === 'Volunteer') {
    await Volunteer.findByIdAndUpdate(user.organizationRef, {
      verificationStatus: status,
      isAvailable: status === VERIFICATION_STATUS.VERIFIED,
    });
  } else if (user.organizationRef && user.organizationModel === 'Ambulance') {
    if (status === VERIFICATION_STATUS.VERIFIED) {
      await Ambulance.findOneAndUpdate(
        { _id: user.organizationRef, status: AMBULANCE_STATUS.OUT_OF_SERVICE },
        { status: AMBULANCE_STATUS.AVAILABLE }
      );
    } else {
      await Ambulance.findByIdAndUpdate(user.organizationRef, {
        status: AMBULANCE_STATUS.OUT_OF_SERVICE,
      });
    }
  }

  await Notification.create({
    user: user._id,
    type: 'SYSTEM',
    title:
      status === VERIFICATION_STATUS.VERIFIED
        ? 'Organization Account Verified'
        : 'Organization Verification Rejected',
    message:
      status === VERIFICATION_STATUS.VERIFIED
        ? 'Your RescueGrid organization account has been verified by an administrator.'
        : `Your verification request was rejected.${reason ? ` Reason: ${reason}` : ''}`,
    link: '/profile',
  });

  await logAudit({
    actor: actor._id,
    role: actor.role,
    action:
      status === VERIFICATION_STATUS.VERIFIED
        ? 'USER_ORG_VERIFIED'
        : 'USER_ORG_REJECTED',
    entityType: 'User',
    entityId: user._id,
    metadata: {
      targetRole: user.role,
      previousStatus,
      newStatus: status,
      reason,
    },
    ip,
  });

  return User.findById(user._id).populate('organizationRef');
}

async function updateUserStatus({ userId, isActive, actor, ip = '' }) {
  if (String(userId) === String(actor._id) && isActive === false) {
    throw new AppError('Administrators cannot deactivate their own account', 400);
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  user.isActive = Boolean(isActive);
  await user.save();

  await logAudit({
    actor: actor._id,
    role: actor.role,
    action: user.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    entityType: 'User',
    entityId: user._id,
    metadata: { targetRole: user.role, isActive: user.isActive },
    ip,
  });

  return User.findById(user._id).populate('organizationRef');
}

module.exports = {
  listUsers,
  verifyUser,
  updateUserStatus,
};
