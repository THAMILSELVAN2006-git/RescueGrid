const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const Hospital = require('../models/Hospital');
const Ambulance = require('../models/Ambulance');
const Volunteer = require('../models/Volunteer');
const Notification = require('../models/Notification');
const { AppError } = require('../middleware/errorHandler');
const { logAudit } = require('./auditService');
const {
  ROLES,
  VERIFICATION_STATUS,
  AMBULANCE_STATUS,
} = require('../utils/constants');

const BCRYPT_COST = 10;

function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function sanitizeUser(userDoc) {
  if (!userDoc) return null;
  const obj = typeof userDoc.toObject === 'function' ? userDoc.toObject() : { ...userDoc };
  delete obj.passwordHash;
  return obj;
}

async function registerCitizen(payload, ip = '') {
  const email = payload.email.toLowerCase().trim();
  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('An account with this email already exists', 409);
  }

  const passwordHash = await bcrypt.hash(payload.password, BCRYPT_COST);

  // Public self-registration is strictly restricted to CITIZEN
  const user = await User.create({
    name: payload.name,
    email,
    phone: payload.phone,
    passwordHash,
    role: ROLES.CITIZEN,
    district: payload.district || 'Coimbatore',
    address: payload.address || '',
    isActive: true,
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    lastLoginAt: new Date(),
  });

  await logAudit({
    actor: user._id,
    role: user.role,
    action: 'CITIZEN_REGISTERED',
    entityType: 'User',
    entityId: user._id,
    metadata: { email: user.email, district: user.district },
    ip,
  });

  const token = signToken(user);
  return { token, user: sanitizeUser(user) };
}

async function loginUser({ email, password }, ip = '') {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!user) {
    await logAudit({
      role: 'ANONYMOUS',
      action: 'LOGIN_FAILED',
      entityType: 'User',
      metadata: { email: normalizedEmail, reason: 'User not found' },
      ip,
    });
    throw new AppError('Invalid email or password', 401);
  }

  if (!user.isActive) {
    throw new AppError('Account is deactivated. Contact an administrator.', 403);
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    await logAudit({
      actor: user._id,
      role: user.role,
      action: 'LOGIN_FAILED',
      entityType: 'User',
      entityId: user._id,
      metadata: { email: normalizedEmail, reason: 'Invalid password' },
      ip,
    });
    throw new AppError('Invalid email or password', 401);
  }

  user.lastLoginAt = new Date();
  await user.save();

  await logAudit({
    actor: user._id,
    role: user.role,
    action: 'USER_LOGIN',
    entityType: 'User',
    entityId: user._id,
    metadata: { verificationStatus: user.verificationStatus },
    ip,
  });

  const populated = await getMe(user._id);
  const token = signToken(user);
  return { token, user: populated };
}

async function getMe(userId) {
  const user = await User.findById(userId).populate('organizationRef');
  if (!user) {
    throw new AppError('User not found', 404);
  }
  return sanitizeUser(user);
}

async function submitOnboardingRequest(payload, ip = '') {
  const allowedOrgRoles = [
    ROLES.AMBULANCE,
    ROLES.HOSPITAL,
    ROLES.VOLUNTEER,
    ROLES.RESOURCE_MANAGER,
  ];
  if (!allowedOrgRoles.includes(payload.role)) {
    throw new AppError(
      'Invalid onboarding role. Citizens must use /api/auth/register.',
      400
    );
  }

  const email = payload.email.toLowerCase().trim();
  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('An account with this email already exists', 409);
  }

  const passwordHash = await bcrypt.hash(payload.password, BCRYPT_COST);

  const user = await User.create({
    name: payload.name,
    email,
    phone: payload.phone,
    passwordHash,
    role: payload.role,
    district: payload.district || 'Coimbatore',
    address: payload.address || '',
    isActive: true,
    verificationStatus: VERIFICATION_STATUS.PENDING,
    organizationDetails: payload.organizationDetails || null,
  });

  try {
    if (payload.role === ROLES.HOSPITAL) {
      const coords =
        Array.isArray(payload.coordinates) && payload.coordinates.length === 2
          ? payload.coordinates
          : [76.9558, 11.0168];
      const hospital = await Hospital.create({
        name: payload.organizationName || payload.name,
        registrationNumber: payload.registrationNumber,
        district: payload.district || 'Coimbatore',
        address: payload.address || 'Coimbatore',
        phone: payload.phone,
        verificationStatus: VERIFICATION_STATUS.PENDING,
        location: { type: 'Point', coordinates: coords },
        isLocationSimulated: payload.isLocationSimulated !== false,
        capacity: {
          totalBeds: Number(payload.totalBeds || 0),
          availableBeds: Number(payload.availableBeds || 0),
          icuAvailable: Number(payload.icuAvailable || 0),
          emergencyBeds: Number(payload.emergencyBeds || 0),
        },
        capacityUpdatedAt: new Date(),
        owner: user._id,
      });
      user.organizationRef = hospital._id;
      user.organizationModel = 'Hospital';
      await user.save();
    } else if (payload.role === ROLES.AMBULANCE) {
      const coords =
        Array.isArray(payload.coordinates) && payload.coordinates.length === 2
          ? payload.coordinates
          : [76.9558, 11.0168];
      const ambulance = await Ambulance.create({
        unitId: payload.unitId,
        registrationNumber: payload.registrationNumber,
        serviceArea: payload.serviceArea || payload.district || 'Coimbatore',
        district: payload.district || 'Coimbatore',
        team: Array.isArray(payload.team)
          ? payload.team
          : [{ name: payload.name, phone: payload.phone, role: 'Lead' }],
        status: AMBULANCE_STATUS.OUT_OF_SERVICE,
        location: { type: 'Point', coordinates: coords },
        isLocationSimulated: payload.isLocationSimulated !== false,
        locationUpdatedAt: new Date(),
        owner: user._id,
      });
      user.organizationRef = ambulance._id;
      user.organizationModel = 'Ambulance';
      await user.save();
    } else if (payload.role === ROLES.VOLUNTEER) {
      const volunteer = await Volunteer.create({
        user: user._id,
        district: payload.district || 'Coimbatore',
        serviceArea: payload.serviceArea || payload.district || 'Coimbatore',
        skills: Array.isArray(payload.skills) ? payload.skills : [],
        verificationStatus: VERIFICATION_STATUS.PENDING,
        isAvailable: false,
      });
      user.organizationRef = volunteer._id;
      user.organizationModel = 'Volunteer';
      await user.save();
    } else if (payload.role === ROLES.RESOURCE_MANAGER) {
      user.organizationDetails = {
        organizationName: payload.organizationName || 'Relief Depot',
        storageLocation: payload.storageLocation || payload.address || 'Coimbatore',
      };
      await user.save();
    }
  } catch (err) {
    // Rollback user if linked org creation failed (e.g. duplicate registrationNumber or unitId)
    await User.deleteOne({ _id: user._id });
    throw err;
  }

  // Notify active Admins of pending verification
  const admins = await User.find({ role: ROLES.ADMIN, isActive: true }).select('_id');
  if (admins.length > 0) {
    await Notification.insertMany(
      admins.map((admin) => ({
        user: admin._id,
        type: 'SYSTEM',
        title: `New ${payload.role} Onboarding Request`,
        message: `${user.name} (${user.email}) requested verification for ${user.district}.`,
        link: '/admin/users',
      }))
    );
  }

  await logAudit({
    actor: user._id,
    role: user.role,
    action: 'ONBOARDING_REQUEST_SUBMITTED',
    entityType: 'User',
    entityId: user._id,
    metadata: {
      role: user.role,
      district: user.district,
      organizationModel: user.organizationModel,
    },
    ip,
  });

  const populated = await getMe(user._id);
  return {
    user: populated,
    message:
      'Onboarding request submitted and pending admin verification. Operational access is enabled after approval.',
  };
}

module.exports = {
  registerCitizen,
  loginUser,
  getMe,
  submitOnboardingRequest,
  sanitizeUser,
};
