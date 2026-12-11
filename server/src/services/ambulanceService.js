const Ambulance = require('../models/Ambulance');
const Assignment = require('../models/Assignment');
const { AppError } = require('../middleware/errorHandler');
const { logAudit } = require('./auditService');
const {
  ROLES,
  AMBULANCE_STATUS,
  ASSIGNMENT_STATUS,
} = require('../utils/constants');

async function listAmbulances(query = {}) {
  const { status, district, availableOnly, search, page = 1, limit = 20 } = query;
  const filter = {};

  if (availableOnly === 'true' || availableOnly === true) {
    filter.status = AMBULANCE_STATUS.AVAILABLE;
  } else if (status) {
    filter.status = status;
  }
  if (district) filter.district = district;
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { unitId: regex },
      { registrationNumber: regex },
      { serviceArea: regex },
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    Ambulance.find(filter)
      .populate('owner', 'name email phone verificationStatus')
      .sort({ unitId: 1 })
      .skip(skip)
      .limit(limitNum),
    Ambulance.countDocuments(filter),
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

async function getMyAmbulance(userId) {
  const ambulance = await Ambulance.findOne({ owner: userId }).populate(
    'owner',
    'name email phone verificationStatus'
  );
  if (!ambulance) {
    throw new AppError('No ambulance unit linked to this account', 404);
  }
  return ambulance;
}

async function updateAmbulanceStatus({ id, status, user, ip = '', io }) {
  const ambulance = await Ambulance.findById(id);
  if (!ambulance) {
    throw new AppError('Ambulance unit not found', 404);
  }

  if (user.role === ROLES.AMBULANCE && String(ambulance.owner) !== String(user._id)) {
    throw new AppError('Forbidden: you can only update your own ambulance unit', 403);
  }

  if (status === AMBULANCE_STATUS.ASSIGNED) {
    throw new AppError(
      'Ambulance status cannot be manually set to ASSIGNED; create an assignment instead',
      409
    );
  }

  // Prevent freeing a unit that still has an active assignment
  if (
    [AMBULANCE_STATUS.AVAILABLE, AMBULANCE_STATUS.OUT_OF_SERVICE].includes(status)
  ) {
    const activeAssignment = await Assignment.findOne({
      ambulance: ambulance._id,
      assignmentStatus: {
        $in: [
          ASSIGNMENT_STATUS.ASSIGNED,
          ASSIGNMENT_STATUS.ACCEPTED,
          ASSIGNMENT_STATUS.EN_ROUTE,
          ASSIGNMENT_STATUS.ON_SCENE,
        ],
      },
    });
    if (activeAssignment) {
      throw new AppError(
        'Cannot change unit status while an active assignment is in progress',
        409
      );
    }
  }

  const previousStatus = ambulance.status;
  ambulance.status = status;
  await ambulance.save();

  await logAudit({
    actor: user._id,
    role: user.role,
    action: 'AMBULANCE_STATUS_UPDATED',
    entityType: 'Ambulance',
    entityId: ambulance._id,
    metadata: { unitId: ambulance.unitId, previousStatus, newStatus: status },
    ip,
  });

  if (io) {
    io.to(`role:${ROLES.ADMIN}`).emit('ambulance:updated', ambulance);
  }

  return ambulance;
}

async function updateAmbulanceLocation({
  id,
  coordinates,
  isLocationSimulated,
  user,
  ip = '',
  io,
}) {
  const ambulance = await Ambulance.findById(id);
  if (!ambulance) {
    throw new AppError('Ambulance unit not found', 404);
  }

  if (user.role === ROLES.AMBULANCE && String(ambulance.owner) !== String(user._id)) {
    throw new AppError('Forbidden: you can only update your own ambulance location', 403);
  }

  ambulance.location = {
    type: 'Point',
    coordinates,
  };
  ambulance.locationUpdatedAt = new Date();
  if (typeof isLocationSimulated === 'boolean') {
    ambulance.isLocationSimulated = isLocationSimulated;
  }

  await ambulance.save();

  await logAudit({
    actor: user._id,
    role: user.role,
    action: 'AMBULANCE_LOCATION_UPDATED',
    entityType: 'Ambulance',
    entityId: ambulance._id,
    metadata: {
      unitId: ambulance.unitId,
      coordinates,
      isLocationSimulated: ambulance.isLocationSimulated,
    },
    ip,
  });

  if (io) {
    io.to(`role:${ROLES.ADMIN}`).emit('ambulance:updated', ambulance);
  }

  return ambulance;
}

module.exports = {
  listAmbulances,
  getMyAmbulance,
  updateAmbulanceStatus,
  updateAmbulanceLocation,
};
