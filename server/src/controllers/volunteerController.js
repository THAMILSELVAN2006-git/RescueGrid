const asyncHandler = require('../utils/asyncHandler');
const volunteerService = require('../services/volunteerService');
const { getClientIp } = require('../services/auditService');

const listVolunteers = asyncHandler(async (req, res) => {
  const result = await volunteerService.listVolunteers(req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

const getMyProfile = asyncHandler(async (req, res) => {
  const volunteer = await volunteerService.getMyVolunteerProfile(req.user._id);
  res.status(200).json({
    success: true,
    volunteer,
  });
});

const updateMyProfile = asyncHandler(async (req, res) => {
  const volunteer = await volunteerService.updateMyVolunteerProfile({
    userId: req.user._id,
    body: req.body,
    ip: getClientIp(req),
  });
  res.status(200).json({
    success: true,
    volunteer,
  });
});

const listTasks = asyncHandler(async (req, res) => {
  const result = await volunteerService.listTasks(req.user, req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

const createTask = asyncHandler(async (req, res) => {
  const task = await volunteerService.createTask({
    body: req.body,
    actor: req.user,
    ip: getClientIp(req),
    io: req.app.get('io'),
  });
  res.status(201).json({
    success: true,
    task,
  });
});

const updateTaskStatus = asyncHandler(async (req, res) => {
  const task = await volunteerService.updateTaskStatus({
    taskId: req.params.id,
    status: req.body.status,
    user: req.user,
    ip: getClientIp(req),
    io: req.app.get('io'),
  });
  res.status(200).json({
    success: true,
    task,
  });
});

module.exports = {
  listVolunteers,
  getMyProfile,
  updateMyProfile,
  listTasks,
  createTask,
  updateTaskStatus,
};
