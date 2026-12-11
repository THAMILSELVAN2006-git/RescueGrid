const Assignment = require('../models/Assignment');
const EmergencyRequest = require('../models/EmergencyRequest');
const Ambulance = require('../models/Ambulance');
const Hospital = require('../models/Hospital');
const { AppError } = require('../middleware/errorHandler');
const { logAudit } = require('./auditService');
const {
  createAndEmitNotification,
  emitEmergencyEvent,
} = require('./notificationService');
const {
  ROLES,
  EMERGENCY_STATUS,
  AMBULANCE_STATUS,
  ASSIGNMENT_STATUS,
  REFERRAL_STATUS,
  VERIFICATION_STATUS,
} = require('../utils/constants');

const VALID_PROGRESS_TRANSITIONS = {
  [ASSIGNMENT_STATUS.ACCEPTED]: ASSIGNMENT_STATUS.EN_ROUTE,
  [ASSIGNMENT_STATUS.EN_ROUTE]: ASSIGNMENT_STATUS.ON_SCENE,
  [ASSIGNMENT_STATUS.ON_SCENE]: ASSIGNMENT_STATUS.COMPLETED,
};

async function createAssignment({
  emergencyId,
  ambulanceId,
  hospitalId = null,
  note = '',
  actor,
  ip = '',
  io,
}) {
  const emergency = await EmergencyRequest.findById(emergencyId);
  if (!emergency) {
    throw new AppError('Emergency request not found', 404);
  }

  if (emergency.status !== EMERGENCY_STATUS.VERIFIED) {
    throw new AppError(
      `Cannot assign resources while emergency status is ${emergency.status}. Emergency must be VERIFIED first.`,
      409
    );
  }

  let hospital = null;
  if (hospitalId) {
    hospital = await Hospital.findById(hospitalId);
    if (!hospital) {
      throw new AppError('Selected hospital not found', 404);
    }
    if (hospital.verificationStatus !== VERIFICATION_STATUS.VERIFIED) {
      throw new AppError('Selected hospital is not verified', 400);
    }
  }

  // Atomic conditional update prevents double-booking the same ambulance concurrently
  const claimedAmbulance = await Ambulance.findOneAndUpdate(
    { _id: ambulanceId, status: AMBULANCE_STATUS.AVAILABLE },
    { $set: { status: AMBULANCE_STATUS.ASSIGNED } },
    { new: true }
  );

  if (!claimedAmbulance) {
    const existingAmb = await Ambulance.findById(ambulanceId).select('unitId status');
    if (!existingAmb) {
      throw new AppError('Selected ambulance unit not found', 404);
    }
    throw new AppError(
      `Ambulance ${existingAmb.unitId} is currently ${existingAmb.status} and cannot be double-assigned`,
      409
    );
  }

  let assignment;
  try {
    assignment = await Assignment.create({
      emergency: emergency._id,
      ambulance: claimedAmbulance._id,
      hospital: hospital ? hospital._id : null,
      referralStatus: hospital ? REFERRAL_STATUS.PENDING : undefined,
      assignmentStatus: ASSIGNMENT_STATUS.ASSIGNED,
      assignedBy: actor._id,
      history: [
        {
          status: ASSIGNMENT_STATUS.ASSIGNED,
          by: actor._id,
          at: new Date(),
          note:
            note ||
            `Assigned ${claimedAmbulance.unitId}${hospital ? ` with referral to ${hospital.name}` : ''}`,
        },
      ],
    });

    emergency.status = EMERGENCY_STATUS.RESOURCE_ASSIGNED;
    emergency.timeline.push({
      status: EMERGENCY_STATUS.RESOURCE_ASSIGNED,
      by: actor._id,
      note:
        note ||
        `Assigned ambulance ${claimedAmbulance.unitId}${hospital ? ` & referred to ${hospital.name}` : ''}`,
      at: new Date(),
    });
    await emergency.save();
  } catch (err) {
    // Rollback ambulance lock on failure
    await Ambulance.findByIdAndUpdate(claimedAmbulance._id, {
      status: AMBULANCE_STATUS.AVAILABLE,
    });
    throw err;
  }

  const populatedAssignment = await Assignment.findById(assignment._id)
    .populate('emergency', '-operatorNotes')
    .populate('ambulance', 'unitId registrationNumber serviceArea status owner')
    .populate('hospital', 'name district address phone capacity capacityUpdatedAt owner')
    .populate('assignedBy', 'name role');

  await logAudit({
    actor: actor._id,
    role: actor.role,
    action: 'ASSIGNMENT_CREATED',
    entityType: 'Assignment',
    entityId: assignment._id,
    metadata: {
      requestId: emergency.requestId,
      unitId: claimedAmbulance.unitId,
      hospitalName: hospital ? hospital.name : null,
    },
    ip,
  });

  // Notify ambulance team, hospital (if referred), and citizen
  await createAndEmitNotification({
    io,
    userId: claimedAmbulance.owner,
    type: 'ASSIGNMENT',
    title: `New Dispatch: ${emergency.requestId}`,
    message: `${claimedAmbulance.unitId} assigned to ${emergency.category} at ${emergency.address}.`,
    link: '/ambulance/dashboard',
  });

  if (hospital) {
    await createAndEmitNotification({
      io,
      userId: hospital.owner,
      type: 'REFERRAL',
      title: `Incoming Referral: ${emergency.requestId}`,
      message: `${claimedAmbulance.unitId} may transport patient from ${emergency.address}.`,
      link: '/hospital/dashboard',
    });
  }

  await createAndEmitNotification({
    io,
    userId: emergency.reportedBy,
    type: 'EMERGENCY_STATUS',
    title: `${emergency.requestId} Resource Assigned`,
    message: `Ambulance ${claimedAmbulance.unitId} has been assigned to your emergency.`,
    link: `/citizen/requests/${emergency._id}`,
  });

  const populatedEmergency = await EmergencyRequest.findById(emergency._id)
    .populate('reportedBy', 'name email phone district')
    .populate('timeline.by', 'name role');

  emitEmergencyEvent({ io, event: 'emergency:updated', emergency: populatedEmergency });
  if (io) {
    io.to(`role:${ROLES.ADMIN}`).emit('assignment:created', populatedAssignment);
    io.to(`role:${ROLES.ADMIN}`).emit('ambulance:updated', claimedAmbulance);
  }

  return populatedAssignment;
}

async function listAssignments(query = {}) {
  const {
    assignmentStatus,
    referralStatus,
    emergencyId,
    ambulanceId,
    hospitalId,
    page = 1,
    limit = 20,
  } = query;

  const filter = {};
  if (assignmentStatus) filter.assignmentStatus = assignmentStatus;
  if (referralStatus) filter.referralStatus = referralStatus;
  if (emergencyId) filter.emergency = emergencyId;
  if (ambulanceId) filter.ambulance = ambulanceId;
  if (hospitalId) filter.hospital = hospitalId;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    Assignment.find(filter)
      .populate('emergency', 'requestId category priority status district address location')
      .populate('ambulance', 'unitId registrationNumber serviceArea status')
      .populate('hospital', 'name district address capacityUpdatedAt')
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

async function listMyAssignments(userId, query = {}) {
  const ambulance = await Ambulance.findOne({ owner: userId }).select('_id unitId');
  if (!ambulance) {
    throw new AppError('No ambulance unit linked to this account', 404);
  }

  const { assignmentStatus, page = 1, limit = 20 } = query;
  const filter = { ambulance: ambulance._id };
  if (assignmentStatus) filter.assignmentStatus = assignmentStatus;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    Assignment.find(filter)
      .populate({
        path: 'emergency',
        select: '-operatorNotes',
        populate: { path: 'reportedBy', select: 'name phone' },
      })
      .populate('hospital', 'name address phone district location')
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

async function acceptAssignment({ id, user, ip = '', io }) {
  const assignment = await Assignment.findById(id)
    .populate('ambulance')
    .populate('emergency', 'requestId reportedBy');
  if (!assignment) {
    throw new AppError('Assignment not found', 404);
  }

  if (String(assignment.ambulance.owner) !== String(user._id)) {
    throw new AppError('Forbidden: you can only accept assignments for your own unit', 403);
  }

  if (assignment.assignmentStatus !== ASSIGNMENT_STATUS.ASSIGNED) {
    throw new AppError(
      `Cannot accept assignment in status ${assignment.assignmentStatus}`,
      409
    );
  }

  assignment.assignmentStatus = ASSIGNMENT_STATUS.ACCEPTED;
  assignment.history.push({
    status: ASSIGNMENT_STATUS.ACCEPTED,
    by: user._id,
    at: new Date(),
    note: `${assignment.ambulance.unitId} accepted assignment`,
  });
  await assignment.save();

  await logAudit({
    actor: user._id,
    role: user.role,
    action: 'ASSIGNMENT_ACCEPTED',
    entityType: 'Assignment',
    entityId: assignment._id,
    metadata: {
      unitId: assignment.ambulance.unitId,
      requestId: assignment.emergency?.requestId,
    },
    ip,
  });

  if (assignment.assignedBy) {
    await createAndEmitNotification({
      io,
      userId: assignment.assignedBy,
      type: 'ASSIGNMENT',
      title: `Assignment Accepted: ${assignment.emergency?.requestId || ''}`,
      message: `${assignment.ambulance.unitId} accepted the dispatch.`,
      link: `/admin/emergencies/${assignment.emergency?._id}`,
    });
  }

  if (io) {
    io.to(`role:${ROLES.ADMIN}`).emit('assignment:updated', assignment);
  }

  return assignment;
}

async function declineAssignment({ id, reason, user, ip = '', io }) {
  const assignment = await Assignment.findById(id).populate('ambulance');
  if (!assignment) {
    throw new AppError('Assignment not found', 404);
  }

  if (String(assignment.ambulance.owner) !== String(user._id)) {
    throw new AppError('Forbidden: you can only decline assignments for your own unit', 403);
  }

  if (
    ![ASSIGNMENT_STATUS.ASSIGNED, ASSIGNMENT_STATUS.ACCEPTED].includes(
      assignment.assignmentStatus
    )
  ) {
    throw new AppError(
      `Cannot decline assignment in status ${assignment.assignmentStatus}`,
      409
    );
  }

  assignment.assignmentStatus = ASSIGNMENT_STATUS.DECLINED;
  assignment.declineReason = reason;
  assignment.history.push({
    status: ASSIGNMENT_STATUS.DECLINED,
    by: user._id,
    at: new Date(),
    note: `Declined: ${reason}`,
  });
  await assignment.save();

  // Free ambulance back to AVAILABLE
  const freedAmbulance = await Ambulance.findByIdAndUpdate(
    assignment.ambulance._id,
    { $set: { status: AMBULANCE_STATUS.AVAILABLE } },
    { new: true }
  );

  // Return emergency to VERIFIED if no other active assignment remains
  const otherActive = await Assignment.findOne({
    emergency: assignment.emergency,
    _id: { $ne: assignment._id },
    assignmentStatus: {
      $in: [
        ASSIGNMENT_STATUS.ASSIGNED,
        ASSIGNMENT_STATUS.ACCEPTED,
        ASSIGNMENT_STATUS.EN_ROUTE,
        ASSIGNMENT_STATUS.ON_SCENE,
      ],
    },
  });

  const emergency = await EmergencyRequest.findById(assignment.emergency);
  if (
    emergency &&
    !otherActive &&
    emergency.status === EMERGENCY_STATUS.RESOURCE_ASSIGNED
  ) {
    emergency.status = EMERGENCY_STATUS.VERIFIED;
    emergency.timeline.push({
      status: EMERGENCY_STATUS.VERIFIED,
      by: user._id,
      note: `${assignment.ambulance.unitId} declined assignment (${reason}); returned to VERIFIED queue`,
      at: new Date(),
    });
    await emergency.save();
  }

  await logAudit({
    actor: user._id,
    role: user.role,
    action: 'ASSIGNMENT_DECLINED',
    entityType: 'Assignment',
    entityId: assignment._id,
    metadata: {
      unitId: assignment.ambulance.unitId,
      requestId: emergency?.requestId,
      reason,
    },
    ip,
  });

  if (assignment.assignedBy) {
    await createAndEmitNotification({
      io,
      userId: assignment.assignedBy,
      type: 'ASSIGNMENT',
      title: `Assignment Declined: ${emergency?.requestId || ''}`,
      message: `${assignment.ambulance.unitId} declined (${reason}). Please reassign.`,
      link: `/admin/assignments?emergencyId=${emergency?._id}`,
    });
  }

  if (io) {
    io.to(`role:${ROLES.ADMIN}`).emit('assignment:updated', assignment);
    io.to(`role:${ROLES.ADMIN}`).emit('ambulance:updated', freedAmbulance);
    if (emergency) {
      emitEmergencyEvent({ io, event: 'emergency:updated', emergency });
    }
  }

  return assignment;
}

async function progressAssignment({ id, status, note = '', user, ip = '', io }) {
  const assignment = await Assignment.findById(id).populate('ambulance');
  if (!assignment) {
    throw new AppError('Assignment not found', 404);
  }

  if (
    user.role === ROLES.AMBULANCE &&
    String(assignment.ambulance.owner) !== String(user._id)
  ) {
    throw new AppError('Forbidden: you can only update your own unit assignment', 403);
  }

  const expectedNext = VALID_PROGRESS_TRANSITIONS[assignment.assignmentStatus];
  if (expectedNext !== status) {
    throw new AppError(
      `Invalid assignment progression from ${assignment.assignmentStatus} to ${status}`,
      409
    );
  }

  assignment.assignmentStatus = status;
  assignment.history.push({
    status,
    by: user._id,
    at: new Date(),
    note: note || `Unit status updated to ${status}`,
  });

  if (
    status === ASSIGNMENT_STATUS.COMPLETED &&
    assignment.hospital &&
    assignment.referralStatus === REFERRAL_STATUS.ACCEPTED
  ) {
    assignment.referralStatus = REFERRAL_STATUS.COMPLETED;
  }

  await assignment.save();

  // Sync Ambulance status
  let nextAmbulanceStatus = assignment.ambulance.status;
  if (status === ASSIGNMENT_STATUS.EN_ROUTE) {
    nextAmbulanceStatus = AMBULANCE_STATUS.EN_ROUTE;
  } else if (status === ASSIGNMENT_STATUS.ON_SCENE) {
    nextAmbulanceStatus = AMBULANCE_STATUS.ON_SCENE;
  } else if (status === ASSIGNMENT_STATUS.COMPLETED) {
    nextAmbulanceStatus = AMBULANCE_STATUS.AVAILABLE;
  }

  const updatedAmbulance = await Ambulance.findByIdAndUpdate(
    assignment.ambulance._id,
    { $set: { status: nextAmbulanceStatus } },
    { new: true }
  );

  // Sync Emergency status to IN_PROGRESS on EN_ROUTE/ON_SCENE
  const emergency = await EmergencyRequest.findById(assignment.emergency);
  if (emergency) {
    if (
      [ASSIGNMENT_STATUS.EN_ROUTE, ASSIGNMENT_STATUS.ON_SCENE].includes(status) &&
      emergency.status === EMERGENCY_STATUS.RESOURCE_ASSIGNED
    ) {
      emergency.status = EMERGENCY_STATUS.IN_PROGRESS;
      emergency.timeline.push({
        status: EMERGENCY_STATUS.IN_PROGRESS,
        by: user._id,
        note: `${assignment.ambulance.unitId} is ${status.replace(/_/g, ' ')}`,
        at: new Date(),
      });
      await emergency.save();
    } else if (status === ASSIGNMENT_STATUS.COMPLETED) {
      emergency.timeline.push({
        status: emergency.status,
        by: user._id,
        note: note || `${assignment.ambulance.unitId} completed transport/response`,
        at: new Date(),
      });
      await emergency.save();
    }
  }

  await logAudit({
    actor: user._id,
    role: user.role,
    action: `ASSIGNMENT_${status}`,
    entityType: 'Assignment',
    entityId: assignment._id,
    metadata: {
      unitId: assignment.ambulance.unitId,
      requestId: emergency?.requestId,
      status,
    },
    ip,
  });

  if (emergency) {
    await createAndEmitNotification({
      io,
      userId: emergency.reportedBy,
      type: 'EMERGENCY_STATUS',
      title: `${emergency.requestId}: Ambulance ${status.replace(/_/g, ' ')}`,
      message: `${assignment.ambulance.unitId} status updated to ${status.replace(/_/g, ' ')}.`,
      link: `/citizen/requests/${emergency._id}`,
    });
    emitEmergencyEvent({ io, event: 'emergency:updated', emergency });
  }

  if (io) {
    io.to(`role:${ROLES.ADMIN}`).emit('assignment:updated', assignment);
    io.to(`role:${ROLES.ADMIN}`).emit('ambulance:updated', updatedAmbulance);
  }

  return assignment;
}

module.exports = {
  createAssignment,
  listAssignments,
  listMyAssignments,
  acceptAssignment,
  declineAssignment,
  progressAssignment,
};
