const Volunteer = require('../models/Volunteer');
const VolunteerTask = require('../models/VolunteerTask');
const EmergencyRequest = require('../models/EmergencyRequest');
const { AppError } = require('../middleware/errorHandler');
const { logAudit } = require('./auditService');
const {
  createAndEmitNotification,
  notifyAdmins,
} = require('./notificationService');
const {
  ROLES,
  VOLUNTEER_TASK_STATUS,
  VERIFICATION_STATUS,
} = require('../utils/constants');

async function listVolunteers(query = {}) {
  const {
    district,
    verificationStatus,
    isAvailable,
    skill,
    search,
    page = 1,
    limit = 20,
  } = query;

  const filter = {};
  if (district) filter.district = district;
  if (verificationStatus) filter.verificationStatus = verificationStatus;
  if (isAvailable !== undefined && isAvailable !== '') {
    filter.isAvailable = isAvailable === true || isAvailable === 'true';
  }
  if (skill) filter.skills = skill;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  let items = await Volunteer.find(filter)
    .populate('user', 'name email phone verificationStatus isActive')
    .sort({ createdAt: -1 });

  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    items = items.filter(
      (v) =>
        regex.test(v.serviceArea) ||
        regex.test(v.user?.name || '') ||
        regex.test(v.user?.email || '')
    );
  }

  const total = items.length;
  const paged = items.slice(skip, skip + limitNum);

  return {
    items: paged,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  };
}

async function getMyVolunteerProfile(userId) {
  const volunteer = await Volunteer.findOne({ user: userId }).populate(
    'user',
    'name email phone district verificationStatus'
  );
  if (!volunteer) {
    throw new AppError('No volunteer profile linked to this account', 404);
  }
  return volunteer;
}

async function updateMyVolunteerProfile({ userId, body, ip = '' }) {
  const volunteer = await Volunteer.findOne({ user: userId });
  if (!volunteer) {
    throw new AppError('No volunteer profile linked to this account', 404);
  }

  if (body.district !== undefined) volunteer.district = body.district;
  if (body.serviceArea !== undefined) volunteer.serviceArea = body.serviceArea;
  if (Array.isArray(body.skills)) volunteer.skills = body.skills;
  if (typeof body.isAvailable === 'boolean') {
    volunteer.isAvailable = body.isAvailable;
  }

  await volunteer.save();

  await logAudit({
    actor: userId,
    role: ROLES.VOLUNTEER,
    action: 'VOLUNTEER_PROFILE_UPDATED',
    entityType: 'Volunteer',
    entityId: volunteer._id,
    metadata: {
      skills: volunteer.skills,
      isAvailable: volunteer.isAvailable,
      serviceArea: volunteer.serviceArea,
    },
    ip,
  });

  return getMyVolunteerProfile(userId);
}

async function listTasks(user, query = {}) {
  const { status, scope, relatedEmergency, skill, district, search, page = 1, limit = 20 } =
    query;

  const filter = {};
  if (district) filter.district = district;
  if (relatedEmergency) filter.relatedEmergency = relatedEmergency;
  if (skill) filter.requiredSkills = skill;
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ title: regex }, { description: regex }, { locationAddress: regex }];
  }

  if (user.role === ROLES.VOLUNTEER) {
    const volunteer = await Volunteer.findOne({ user: user._id }).select('_id');
    if (!volunteer) {
      throw new AppError('No volunteer profile linked to this account', 404);
    }

    if (scope === 'mine') {
      filter.assignedTo = volunteer._id;
    } else if (scope === 'available') {
      filter.status = VOLUNTEER_TASK_STATUS.AVAILABLE;
    } else {
      filter.$and = [
        {
          $or: [
            { status: VOLUNTEER_TASK_STATUS.AVAILABLE },
            { assignedTo: volunteer._id },
          ],
        },
      ];
    }

    if (status) {
      filter.status = status;
    }
  } else if (status) {
    filter.status = status;
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    VolunteerTask.find(filter)
      .populate(
        'relatedEmergency',
        'requestId category priority status district address landmark location'
      )
      .populate({
        path: 'assignedTo',
        populate: { path: 'user', select: 'name phone' },
      })
      .populate('createdBy', 'name role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    VolunteerTask.countDocuments(filter),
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

async function createTask({ body, actor, ip = '', io }) {
  let relatedEmergency = null;
  if (body.relatedEmergency) {
    relatedEmergency = await EmergencyRequest.findById(body.relatedEmergency);
    if (!relatedEmergency) {
      throw new AppError('Related emergency request not found', 404);
    }
  }

  let assignedVolunteer = null;
  if (body.assignedTo) {
    assignedVolunteer = await Volunteer.findById(body.assignedTo).populate('user', '_id name');
    if (!assignedVolunteer) {
      throw new AppError('Assigned volunteer not found', 404);
    }
    if (assignedVolunteer.verificationStatus !== VERIFICATION_STATUS.VERIFIED) {
      throw new AppError('Cannot assign task to an unverified volunteer', 400);
    }
  }

  const coords =
    Array.isArray(body.coordinates) && body.coordinates.length === 2
      ? body.coordinates.map(Number)
      : relatedEmergency?.location?.coordinates || [76.9558, 11.0168];

  const task = await VolunteerTask.create({
    title: body.title,
    description: body.description,
    relatedEmergency: relatedEmergency ? relatedEmergency._id : null,
    requiredSkills: Array.isArray(body.requiredSkills) ? body.requiredSkills : [],
    district: body.district || relatedEmergency?.district || 'Coimbatore',
    locationAddress: body.locationAddress || relatedEmergency?.address || 'Coimbatore',
    location: { type: 'Point', coordinates: coords },
    isLocationSimulated: body.isLocationSimulated !== false,
    status: assignedVolunteer
      ? VOLUNTEER_TASK_STATUS.ACCEPTED
      : VOLUNTEER_TASK_STATUS.AVAILABLE,
    assignedTo: assignedVolunteer ? assignedVolunteer._id : null,
    createdBy: actor._id,
  });

  const populated = await VolunteerTask.findById(task._id)
    .populate('relatedEmergency', 'requestId category priority status district address')
    .populate({ path: 'assignedTo', populate: { path: 'user', select: 'name phone' } });

  await logAudit({
    actor: actor._id,
    role: actor.role,
    action: 'VOLUNTEER_TASK_CREATED',
    entityType: 'VolunteerTask',
    entityId: task._id,
    metadata: {
      title: task.title,
      assignedTo: assignedVolunteer ? assignedVolunteer._id : null,
    },
    ip,
  });

  if (assignedVolunteer?.user) {
    await createAndEmitNotification({
      io,
      userId: assignedVolunteer.user._id,
      type: 'TASK',
      title: 'New Volunteer Task Assigned',
      message: `${task.title} (${task.locationAddress}).`,
      link: '/volunteer/dashboard',
    });
  } else if (io) {
    io.to(`role:${ROLES.VOLUNTEER}`).emit('volunteerTask:created', populated);
  }

  if (io) {
    io.to(`role:${ROLES.ADMIN}`).emit('volunteerTask:created', populated);
  }

  return populated;
}

async function updateTaskStatus({ taskId, status, user, ip = '', io }) {
  const task = await VolunteerTask.findById(taskId);
  if (!task) {
    throw new AppError('Volunteer task not found', 404);
  }

  let volunteerProfile = null;
  if (user.role === ROLES.VOLUNTEER) {
    volunteerProfile = await Volunteer.findOne({ user: user._id });
    if (!volunteerProfile) {
      throw new AppError('No volunteer profile linked to this account', 404);
    }
  }

  let updatedTask = null;

  if (status === VOLUNTEER_TASK_STATUS.ACCEPTED) {
    if (user.role !== ROLES.VOLUNTEER) {
      throw new AppError('Only volunteers can accept open tasks', 403);
    }
    // Atomic claim prevents two volunteers from accepting the same AVAILABLE task
    updatedTask = await VolunteerTask.findOneAndUpdate(
      { _id: taskId, status: VOLUNTEER_TASK_STATUS.AVAILABLE },
      {
        $set: {
          status: VOLUNTEER_TASK_STATUS.ACCEPTED,
          assignedTo: volunteerProfile._id,
        },
      },
      { new: true }
    );
    if (!updatedTask) {
      throw new AppError(
        `Task is no longer AVAILABLE (current status: ${task.status})`,
        409
      );
    }
  } else if (status === VOLUNTEER_TASK_STATUS.IN_PROGRESS) {
    if (task.status !== VOLUNTEER_TASK_STATUS.ACCEPTED) {
      throw new AppError(
        `Invalid task transition from ${task.status} to IN_PROGRESS`,
        409
      );
    }
    if (
      user.role === ROLES.VOLUNTEER &&
      String(task.assignedTo) !== String(volunteerProfile._id)
    ) {
      throw new AppError('Forbidden: you can only progress tasks assigned to you', 403);
    }
    task.status = VOLUNTEER_TASK_STATUS.IN_PROGRESS;
    updatedTask = await task.save();
  } else if (status === VOLUNTEER_TASK_STATUS.COMPLETED) {
    if (task.status !== VOLUNTEER_TASK_STATUS.IN_PROGRESS) {
      throw new AppError(
        `Invalid task transition from ${task.status} to COMPLETED`,
        409
      );
    }
    if (
      user.role === ROLES.VOLUNTEER &&
      String(task.assignedTo) !== String(volunteerProfile._id)
    ) {
      throw new AppError('Forbidden: you can only complete tasks assigned to you', 403);
    }
    task.status = VOLUNTEER_TASK_STATUS.COMPLETED;
    updatedTask = await task.save();
  } else if (status === VOLUNTEER_TASK_STATUS.CANCELLED) {
    if (user.role !== ROLES.ADMIN) {
      throw new AppError('Forbidden: only administrators can cancel volunteer tasks', 403);
    }
    if (
      [VOLUNTEER_TASK_STATUS.COMPLETED, VOLUNTEER_TASK_STATUS.CANCELLED].includes(
        task.status
      )
    ) {
      throw new AppError(`Cannot cancel task in status ${task.status}`, 409);
    }
    task.status = VOLUNTEER_TASK_STATUS.CANCELLED;
    updatedTask = await task.save();
  } else {
    throw new AppError(`Unsupported task status update: ${status}`, 400);
  }

  const populated = await VolunteerTask.findById(updatedTask._id)
    .populate('relatedEmergency', 'requestId category priority status district address')
    .populate({ path: 'assignedTo', populate: { path: 'user', select: 'name phone' } });

  await logAudit({
    actor: user._id,
    role: user.role,
    action: `VOLUNTEER_TASK_${status}`,
    entityType: 'VolunteerTask',
    entityId: updatedTask._id,
    metadata: { title: updatedTask.title, status },
    ip,
  });

  await notifyAdmins({
    io,
    type: 'TASK',
    title: `Volunteer Task ${status}: ${updatedTask.title}`,
    message: `${user.name} updated volunteer task status to ${status}.`,
    link: '/admin/volunteers',
  });

  if (io) {
    io.to(`role:${ROLES.ADMIN}`).emit('volunteerTask:updated', populated);
    io.to(`role:${ROLES.VOLUNTEER}`).emit('volunteerTask:updated', populated);
  }

  return populated;
}

module.exports = {
  listVolunteers,
  getMyVolunteerProfile,
  updateMyVolunteerProfile,
  listTasks,
  createTask,
  updateTaskStatus,
};
