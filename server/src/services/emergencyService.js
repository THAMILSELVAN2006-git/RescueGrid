const mongoose = require('mongoose');
const env = require('../config/env');
const EmergencyRequest = require('../models/EmergencyRequest');
const Ambulance = require('../models/Ambulance');
const Hospital = require('../models/Hospital');
const Volunteer = require('../models/Volunteer');
const VolunteerTask = require('../models/VolunteerTask');
const Assignment = require('../models/Assignment');
const { AppError } = require('../middleware/errorHandler');
const { getNextRequestId } = require('./counterService');
const { logAudit } = require('./auditService');
const {
  createAndEmitNotification,
  notifyAdmins,
  emitEmergencyEvent,
} = require('./notificationService');
const {
  ROLES,
  EMERGENCY_STATUS,
  VALID_EMERGENCY_TRANSITIONS,
  AMBULANCE_STATUS,
  VERIFICATION_STATUS,
  PRIORITY_LEVELS,
} = require('../utils/constants');

function parseCoordinates(body) {
  let coords = null;

  if (body.location?.coordinates) {
    coords = body.location.coordinates;
  } else if (body.coordinates) {
    coords = body.coordinates;
  } else if (body.lng !== undefined && body.lat !== undefined) {
    coords = [Number(body.lng), Number(body.lat)];
  } else if (body.longitude !== undefined && body.latitude !== undefined) {
    coords = [Number(body.longitude), Number(body.latitude)];
  }

  if (typeof coords === 'string') {
    try {
      coords = JSON.parse(coords);
    } catch {
      coords = coords.split(',').map((n) => Number(n.trim()));
    }
  }

  if (
    !Array.isArray(coords) ||
    coords.length !== 2 ||
    Number.isNaN(Number(coords[0])) ||
    Number.isNaN(Number(coords[1]))
  ) {
    throw new AppError('Valid location coordinates [longitude, latitude] are required', 400);
  }

  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  if (lng < -180 || lng > 180 || lat < -90 || lat > 90) {
    throw new AppError('Coordinates out of valid geographic bounds', 400);
  }

  return [lng, lat];
}

async function findEmergencyOrThrow(idOrRequestId) {
  let emergency = null;
  if (mongoose.Types.ObjectId.isValid(idOrRequestId)) {
    emergency = await EmergencyRequest.findById(idOrRequestId)
      .populate('reportedBy', 'name email phone district')
      .populate('verifiedBy', 'name role')
      .populate('resolvedBy', 'name role')
      .populate('timeline.by', 'name role')
      .populate('operatorNotes.by', 'name role');
  } else {
    emergency = await EmergencyRequest.findOne({ requestId: idOrRequestId })
      .populate('reportedBy', 'name email phone district')
      .populate('verifiedBy', 'name role')
      .populate('resolvedBy', 'name role')
      .populate('timeline.by', 'name role')
      .populate('operatorNotes.by', 'name role');
  }

  if (!emergency) {
    throw new AppError('Emergency request not found', 404);
  }
  return emergency;
}

async function createEmergency({ body, files = [], user, ip = '', io }) {
  const coordinates = parseCoordinates(body);
  const requestId = await getNextRequestId();

  const attachments = files.map((file) => ({
    filename: file.filename,
    originalName: file.originalname,
    mimeType: file.mimetype,
    size: file.size,
    url: `/uploads/${file.filename}`,
    uploadedAt: new Date(),
  }));

  const isSimulated =
    body.isLocationSimulated === true || body.isLocationSimulated === 'true';

  const emergency = await EmergencyRequest.create({
    requestId,
    reportedBy: user._id,
    category: body.category,
    description: body.description,
    contactPhone: body.contactPhone,
    district: body.district || user.district || 'Coimbatore',
    address: body.address,
    landmark: body.landmark || '',
    location: {
      type: 'Point',
      coordinates,
    },
    isLocationSimulated: isSimulated,
    priority:
      user.role === ROLES.ADMIN && body.priority
        ? body.priority
        : PRIORITY_LEVELS.MEDIUM,
    status: EMERGENCY_STATUS.SUBMITTED,
    attachments,
    timeline: [
      {
        status: EMERGENCY_STATUS.SUBMITTED,
        by: user._id,
        note: 'Emergency report submitted',
        at: new Date(),
      },
    ],
  });

  const populated = await findEmergencyOrThrow(emergency._id);

  await logAudit({
    actor: user._id,
    role: user.role,
    action: 'EMERGENCY_CREATED',
    entityType: 'EmergencyRequest',
    entityId: emergency._id,
    metadata: {
      requestId: emergency.requestId,
      category: emergency.category,
      district: emergency.district,
    },
    ip,
  });

  await notifyAdmins({
    io,
    type: 'EMERGENCY_STATUS',
    title: `New Emergency: ${emergency.requestId}`,
    message: `${emergency.category} reported in ${emergency.district} (${emergency.address}).`,
    link: `/admin/emergencies/${emergency._id}`,
  });

  emitEmergencyEvent({ io, event: 'emergency:created', emergency: populated });

  return populated;
}

async function listEmergencies(query = {}) {
  const {
    status,
    district,
    priority,
    category,
    search,
    page = 1,
    limit = 20,
  } = query;

  const filter = {};
  if (status) filter.status = status;
  if (district) filter.district = district;
  if (priority) filter.priority = priority;
  if (category) filter.category = category;
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { requestId: regex },
      { address: regex },
      { landmark: regex },
      { description: regex },
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    EmergencyRequest.find(filter)
      .populate('reportedBy', 'name email phone')
      .populate('verifiedBy', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    EmergencyRequest.countDocuments(filter),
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

async function listMyEmergencies(userId, query = {}) {
  const { status, search, page = 1, limit = 20 } = query;
  const filter = { reportedBy: userId };
  if (status) filter.status = status;
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ requestId: regex }, { address: regex }, { description: regex }];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    EmergencyRequest.find(filter)
      .select('-operatorNotes')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    EmergencyRequest.countDocuments(filter),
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

async function getEmergencyDetails(idOrRequestId, user) {
  if (user.role === ROLES.RESOURCE_MANAGER) {
    throw new AppError(
      'Forbidden: Resource Managers do not have access to citizen emergency details',
      403
    );
  }

  const emergency = await findEmergencyOrThrow(idOrRequestId);

  if (user.role === ROLES.CITIZEN) {
    if (String(emergency.reportedBy?._id || emergency.reportedBy) !== String(user._id)) {
      throw new AppError('Forbidden: you can only view your own emergency requests', 403);
    }
  } else if (user.role === ROLES.AMBULANCE) {
    const unit = await Ambulance.findOne({ owner: user._id }).select('_id');
    const assignment = unit
      ? await Assignment.findOne({ emergency: emergency._id, ambulance: unit._id })
      : null;
    if (!assignment) {
      throw new AppError('Forbidden: emergency is not assigned to your ambulance unit', 403);
    }
  } else if (user.role === ROLES.HOSPITAL) {
    const hospital = await Hospital.findOne({ owner: user._id }).select('_id');
    const referral = hospital
      ? await Assignment.findOne({ emergency: emergency._id, hospital: hospital._id })
      : null;
    if (!referral) {
      throw new AppError('Forbidden: emergency has no referral for your hospital', 403);
    }
  } else if (user.role === ROLES.VOLUNTEER) {
    const volunteer = await Volunteer.findOne({ user: user._id }).select('_id');
    const task = volunteer
      ? await VolunteerTask.findOne({
          relatedEmergency: emergency._id,
          $or: [{ assignedTo: volunteer._id }, { status: 'AVAILABLE' }],
        })
      : null;
    if (!task) {
      throw new AppError('Forbidden: emergency is not linked to an accessible volunteer task', 403);
    }
  }

  const obj = emergency.toObject();
  if (user.role !== ROLES.ADMIN) {
    delete obj.operatorNotes;
  }

  return obj;
}

async function verifyEmergency({ id, actor, priority, note = '', ip = '', io }) {
  const emergency = await EmergencyRequest.findById(id);
  if (!emergency) {
    throw new AppError('Emergency request not found', 404);
  }

  if (
    ![EMERGENCY_STATUS.SUBMITTED, EMERGENCY_STATUS.UNDER_REVIEW].includes(
      emergency.status
    )
  ) {
    throw new AppError(
      `Cannot verify emergency in status ${emergency.status}`,
      409
    );
  }

  emergency.status = EMERGENCY_STATUS.VERIFIED;
  emergency.verifiedBy = actor._id;
  if (priority) {
    emergency.priority = priority;
  }
  emergency.timeline.push({
    status: EMERGENCY_STATUS.VERIFIED,
    by: actor._id,
    note: note || 'Verified by emergency operator',
    at: new Date(),
  });

  await emergency.save();
  const populated = await findEmergencyOrThrow(emergency._id);

  await logAudit({
    actor: actor._id,
    role: actor.role,
    action: 'EMERGENCY_VERIFIED',
    entityType: 'EmergencyRequest',
    entityId: emergency._id,
    metadata: { requestId: emergency.requestId, priority: emergency.priority },
    ip,
  });

  await createAndEmitNotification({
    io,
    userId: emergency.reportedBy,
    type: 'EMERGENCY_STATUS',
    title: `${emergency.requestId} Verified`,
    message: 'Your emergency report has been verified and queued for resource coordination.',
    link: `/citizen/requests/${emergency._id}`,
  });

  emitEmergencyEvent({ io, event: 'emergency:updated', emergency: populated });
  return populated;
}

async function rejectEmergency({ id, actor, reason, ip = '', io }) {
  const emergency = await EmergencyRequest.findById(id);
  if (!emergency) {
    throw new AppError('Emergency request not found', 404);
  }

  if (
    !VALID_EMERGENCY_TRANSITIONS[emergency.status]?.includes(
      EMERGENCY_STATUS.REJECTED
    )
  ) {
    throw new AppError(
      `Cannot reject emergency from status ${emergency.status}`,
      409
    );
  }

  emergency.status = EMERGENCY_STATUS.REJECTED;
  emergency.rejectionReason = reason;
  emergency.timeline.push({
    status: EMERGENCY_STATUS.REJECTED,
    by: actor._id,
    note: reason,
    at: new Date(),
  });

  await emergency.save();
  const populated = await findEmergencyOrThrow(emergency._id);

  await logAudit({
    actor: actor._id,
    role: actor.role,
    action: 'EMERGENCY_REJECTED',
    entityType: 'EmergencyRequest',
    entityId: emergency._id,
    metadata: { requestId: emergency.requestId, reason },
    ip,
  });

  await createAndEmitNotification({
    io,
    userId: emergency.reportedBy,
    type: 'EMERGENCY_STATUS',
    title: `${emergency.requestId} Rejected`,
    message: `Your emergency request was closed. Reason: ${reason}`,
    link: `/citizen/requests/${emergency._id}`,
  });

  emitEmergencyEvent({ io, event: 'emergency:updated', emergency: populated });
  return populated;
}

async function updatePriority({ id, actor, priority, ip = '', io }) {
  const emergency = await EmergencyRequest.findById(id);
  if (!emergency) {
    throw new AppError('Emergency request not found', 404);
  }

  const previousPriority = emergency.priority;
  emergency.priority = priority;
  await emergency.save();

  const populated = await findEmergencyOrThrow(emergency._id);

  await logAudit({
    actor: actor._id,
    role: actor.role,
    action: 'EMERGENCY_PRIORITY_UPDATED',
    entityType: 'EmergencyRequest',
    entityId: emergency._id,
    metadata: {
      requestId: emergency.requestId,
      previousPriority,
      newPriority: priority,
    },
    ip,
  });

  emitEmergencyEvent({ io, event: 'emergency:updated', emergency: populated });
  return populated;
}

async function updateStatus({ id, actor, status, note = '', ip = '', io }) {
  const emergency = await EmergencyRequest.findById(id);
  if (!emergency) {
    throw new AppError('Emergency request not found', 404);
  }

  const allowedNext = VALID_EMERGENCY_TRANSITIONS[emergency.status] || [];
  if (!allowedNext.includes(status)) {
    throw new AppError(
      `Invalid status transition from ${emergency.status} to ${status}`,
      409
    );
  }

  const previousStatus = emergency.status;
  emergency.status = status;
  if (status === EMERGENCY_STATUS.VERIFIED && !emergency.verifiedBy) {
    emergency.verifiedBy = actor._id;
  }
  if (status === EMERGENCY_STATUS.RESOLVED) {
    emergency.resolvedBy = actor._id;
  }

  emergency.timeline.push({
    status,
    by: actor._id,
    note: note || `Status updated to ${status}`,
    at: new Date(),
  });

  await emergency.save();
  const populated = await findEmergencyOrThrow(emergency._id);

  await logAudit({
    actor: actor._id,
    role: actor.role,
    action: 'EMERGENCY_STATUS_UPDATED',
    entityType: 'EmergencyRequest',
    entityId: emergency._id,
    metadata: {
      requestId: emergency.requestId,
      previousStatus,
      newStatus: status,
      note,
    },
    ip,
  });

  await createAndEmitNotification({
    io,
    userId: emergency.reportedBy,
    type: 'EMERGENCY_STATUS',
    title: `${emergency.requestId} Status: ${status.replace(/_/g, ' ')}`,
    message: note || `Incident status changed to ${status.replace(/_/g, ' ')}.`,
    link: `/citizen/requests/${emergency._id}`,
  });

  emitEmergencyEvent({ io, event: 'emergency:updated', emergency: populated });
  return populated;
}

async function addOperatorNote({ id, actor, text, ip = '', io }) {
  const emergency = await EmergencyRequest.findById(id);
  if (!emergency) {
    throw new AppError('Emergency request not found', 404);
  }

  emergency.operatorNotes.push({
    by: actor._id,
    text,
    at: new Date(),
  });
  await emergency.save();

  const populated = await findEmergencyOrThrow(emergency._id);

  await logAudit({
    actor: actor._id,
    role: actor.role,
    action: 'EMERGENCY_NOTE_ADDED',
    entityType: 'EmergencyRequest',
    entityId: emergency._id,
    metadata: { requestId: emergency.requestId },
    ip,
  });

  emitEmergencyEvent({ io, event: 'emergency:updated', emergency: populated });
  return populated;
}

async function getNearestSuggestions(id) {
  const emergency = await EmergencyRequest.findById(id);
  if (!emergency) {
    throw new AppError('Emergency request not found', 404);
  }

  const [lng, lat] = emergency.location.coordinates;
  const staleThresholdMs = env.hospitalStaleHours * 60 * 60 * 1000;
  const now = Date.now();

  const [nearestAmbulances, nearestHospitals] = await Promise.all([
    Ambulance.aggregate([
      {
        $geoNear: {
          near: { type: 'Point', coordinates: [lng, lat] },
          distanceField: 'distanceMeters',
          query: { status: AMBULANCE_STATUS.AVAILABLE },
          spherical: true,
        },
      },
      { $limit: 5 },
      {
        $addFields: {
          distanceKm: { $round: [{ $divide: ['$distanceMeters', 1000] }, 2] },
        },
      },
    ]),
    Hospital.aggregate([
      {
        $geoNear: {
          near: { type: 'Point', coordinates: [lng, lat] },
          distanceField: 'distanceMeters',
          query: { verificationStatus: VERIFICATION_STATUS.VERIFIED },
          spherical: true,
        },
      },
      { $limit: 5 },
      {
        $addFields: {
          distanceKm: { $round: [{ $divide: ['$distanceMeters', 1000] }, 2] },
        },
      },
    ]),
  ]);

  const enrichedHospitals = nearestHospitals.map((h) => ({
    ...h,
    isCapacityStale: now - new Date(h.capacityUpdatedAt).getTime() > staleThresholdMs,
    staleThresholdHours: env.hospitalStaleHours,
  }));

  return {
    advisory:
      'Recommendations are advisory only based on simulated/reported coordinates. The human operator makes the final dispatch decision.',
    ambulances: nearestAmbulances,
    hospitals: enrichedHospitals,
  };
}

module.exports = {
  createEmergency,
  listEmergencies,
  listMyEmergencies,
  getEmergencyDetails,
  verifyEmergency,
  rejectEmergency,
  updatePriority,
  updateStatus,
  addOperatorNote,
  getNearestSuggestions,
};
