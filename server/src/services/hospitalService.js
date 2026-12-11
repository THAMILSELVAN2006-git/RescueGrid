const env = require('../config/env');
const Hospital = require('../models/Hospital');
const Assignment = require('../models/Assignment');
const { AppError } = require('../middleware/errorHandler');
const { logAudit } = require('./auditService');
const { createAndEmitNotification } = require('./notificationService');
const { ROLES, REFERRAL_STATUS } = require('../utils/constants');

function enrichHospitalStaleFlag(hospitalDoc) {
  const obj =
    typeof hospitalDoc.toObject === 'function'
      ? hospitalDoc.toObject()
      : { ...hospitalDoc };
  const thresholdMs = env.hospitalStaleHours * 60 * 60 * 1000;
  const ageMs = Date.now() - new Date(obj.capacityUpdatedAt).getTime();
  return {
    ...obj,
    isCapacityStale: ageMs > thresholdMs,
    staleThresholdHours: env.hospitalStaleHours,
  };
}

async function listHospitals(query = {}) {
  const { district, verificationStatus, staleOnly, search, page = 1, limit = 20 } = query;
  const filter = {};
  if (district) filter.district = district;
  if (verificationStatus) filter.verificationStatus = verificationStatus;
  if (staleOnly === 'true' || staleOnly === true) {
    const cutoff = new Date(Date.now() - env.hospitalStaleHours * 60 * 60 * 1000);
    filter.capacityUpdatedAt = { $lt: cutoff };
  }
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ name: regex }, { registrationNumber: regex }, { address: regex }];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    Hospital.find(filter)
      .populate('owner', 'name email phone verificationStatus')
      .sort({ name: 1 })
      .skip(skip)
      .limit(limitNum),
    Hospital.countDocuments(filter),
  ]);

  return {
    items: items.map(enrichHospitalStaleFlag),
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  };
}

async function getMyHospital(userId) {
  const hospital = await Hospital.findOne({ owner: userId }).populate(
    'owner',
    'name email phone verificationStatus'
  );
  if (!hospital) {
    throw new AppError('No hospital record linked to this account', 404);
  }
  return enrichHospitalStaleFlag(hospital);
}

async function updateHospitalCapacity({ id, capacity, user, ip = '', io }) {
  const hospital = await Hospital.findById(id);
  if (!hospital) {
    throw new AppError('Hospital not found', 404);
  }

  if (user.role === ROLES.HOSPITAL && String(hospital.owner) !== String(user._id)) {
    throw new AppError('Forbidden: you can only update your own hospital capacity', 403);
  }

  const nextCapacity = {
    totalBeds:
      capacity.totalBeds !== undefined
        ? Number(capacity.totalBeds)
        : hospital.capacity.totalBeds,
    availableBeds:
      capacity.availableBeds !== undefined
        ? Number(capacity.availableBeds)
        : hospital.capacity.availableBeds,
    icuAvailable:
      capacity.icuAvailable !== undefined
        ? Number(capacity.icuAvailable)
        : hospital.capacity.icuAvailable,
    emergencyBeds:
      capacity.emergencyBeds !== undefined
        ? Number(capacity.emergencyBeds)
        : hospital.capacity.emergencyBeds,
  };

  if (nextCapacity.availableBeds > nextCapacity.totalBeds) {
    throw new AppError('Available beds cannot exceed total beds', 400);
  }

  hospital.capacity = nextCapacity;
  hospital.capacityUpdatedAt = new Date();
  await hospital.save();

  const enriched = enrichHospitalStaleFlag(hospital);

  await logAudit({
    actor: user._id,
    role: user.role,
    action: 'HOSPITAL_CAPACITY_UPDATED',
    entityType: 'Hospital',
    entityId: hospital._id,
    metadata: {
      hospitalName: hospital.name,
      capacity: nextCapacity,
      capacityUpdatedAt: hospital.capacityUpdatedAt,
    },
    ip,
  });

  if (io) {
    io.to(`role:${ROLES.ADMIN}`).emit('hospital:updated', enriched);
  }

  return enriched;
}

async function listMyReferrals(userId, query = {}) {
  const hospital = await Hospital.findOne({ owner: userId }).select('_id name');
  if (!hospital) {
    throw new AppError('No hospital record linked to this account', 404);
  }

  const { referralStatus, page = 1, limit = 20 } = query;
  const filter = { hospital: hospital._id };
  if (referralStatus) filter.referralStatus = referralStatus;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    Assignment.find(filter)
      .populate({
        path: 'emergency',
        select: '-operatorNotes',
        populate: { path: 'reportedBy', select: 'name phone district' },
      })
      .populate('ambulance', 'unitId registrationNumber team status serviceArea')
      .populate('assignedBy', 'name role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    Assignment.countDocuments(filter),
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

async function respondToReferral({ assignmentId, status, reason = '', user, ip = '', io }) {
  const hospital = await Hospital.findOne({ owner: user._id }).select('_id name');
  if (!hospital) {
    throw new AppError('No hospital record linked to this account', 404);
  }

  const assignment = await Assignment.findById(assignmentId)
    .populate('emergency', 'requestId reportedBy status')
    .populate('ambulance', 'unitId owner');

  if (!assignment) {
    throw new AppError('Assignment referral not found', 404);
  }

  if (!assignment.hospital || String(assignment.hospital) !== String(hospital._id)) {
    throw new AppError('Forbidden: this referral is not assigned to your hospital', 403);
  }

  if (assignment.referralStatus !== REFERRAL_STATUS.PENDING) {
    throw new AppError(
      `Cannot respond to referral in status ${assignment.referralStatus}`,
      409
    );
  }

  if (![REFERRAL_STATUS.ACCEPTED, REFERRAL_STATUS.REJECTED].includes(status)) {
    throw new AppError('Referral response status must be ACCEPTED or REJECTED', 400);
  }

  if (status === REFERRAL_STATUS.REJECTED && !reason.trim()) {
    throw new AppError('Rejection reason is required when rejecting a referral', 400);
  }

  assignment.referralStatus = status;
  if (status === REFERRAL_STATUS.REJECTED) {
    assignment.referralRejectionReason = reason.trim();
  }
  assignment.history.push({
    status: `REFERRAL_${status}`,
    by: user._id,
    at: new Date(),
    note:
      status === REFERRAL_STATUS.ACCEPTED
        ? `${hospital.name} accepted the emergency referral`
        : `${hospital.name} rejected the referral: ${reason.trim()}`,
  });

  await assignment.save();

  await logAudit({
    actor: user._id,
    role: user.role,
    action:
      status === REFERRAL_STATUS.ACCEPTED
        ? 'REFERRAL_ACCEPTED'
        : 'REFERRAL_REJECTED',
    entityType: 'Assignment',
    entityId: assignment._id,
    metadata: {
      hospitalName: hospital.name,
      emergencyRequestId: assignment.emergency?.requestId,
      reason: reason.trim() || undefined,
    },
    ip,
  });

  if (assignment.assignedBy) {
    await createAndEmitNotification({
      io,
      userId: assignment.assignedBy,
      type: 'REFERRAL',
      title: `Referral ${status}: ${assignment.emergency?.requestId || ''}`,
      message:
        status === REFERRAL_STATUS.ACCEPTED
          ? `${hospital.name} accepted the patient referral.`
          : `${hospital.name} rejected the referral (${reason.trim()}). Please select another hospital.`,
      link: `/admin/emergencies/${assignment.emergency?._id}`,
    });
  }

  if (assignment.ambulance?.owner) {
    await createAndEmitNotification({
      io,
      userId: assignment.ambulance.owner,
      type: 'REFERRAL',
      title: `Hospital Referral ${status}`,
      message: `${hospital.name} ${status.toLowerCase()} referral for ${assignment.emergency?.requestId || 'incident'}.`,
      link: '/ambulance/dashboard',
    });
  }

  if (io) {
    io.to(`role:${ROLES.ADMIN}`).emit('assignment:updated', assignment);
  }

  return Assignment.findById(assignment._id)
    .populate('emergency', '-operatorNotes')
    .populate('ambulance', 'unitId registrationNumber status')
    .populate('hospital', 'name district address');
}

module.exports = {
  enrichHospitalStaleFlag,
  listHospitals,
  getMyHospital,
  updateHospitalCapacity,
  listMyReferrals,
  respondToReferral,
};
