const asyncHandler = require('../utils/asyncHandler');
const assignmentService = require('../services/assignmentService');
const { getClientIp } = require('../services/auditService');

const createAssignment = asyncHandler(async (req, res) => {
  const assignment = await assignmentService.createAssignment({
    emergencyId: req.body.emergencyId || req.body.emergency,
    ambulanceId: req.body.ambulanceId || req.body.ambulance,
    hospitalId: req.body.hospitalId || req.body.hospital || null,
    note: req.body.note,
    actor: req.user,
    ip: getClientIp(req),
    io: req.app.get('io'),
  });
  res.status(201).json({
    success: true,
    assignment,
  });
});

const listAssignments = asyncHandler(async (req, res) => {
  const result = await assignmentService.listAssignments(req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

const listMyAssignments = asyncHandler(async (req, res) => {
  const result = await assignmentService.listMyAssignments(req.user._id, req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

const acceptAssignment = asyncHandler(async (req, res) => {
  const assignment = await assignmentService.acceptAssignment({
    id: req.params.id,
    user: req.user,
    ip: getClientIp(req),
    io: req.app.get('io'),
  });
  res.status(200).json({
    success: true,
    assignment,
  });
});

const declineAssignment = asyncHandler(async (req, res) => {
  const assignment = await assignmentService.declineAssignment({
    id: req.params.id,
    reason: req.body.reason,
    user: req.user,
    ip: getClientIp(req),
    io: req.app.get('io'),
  });
  res.status(200).json({
    success: true,
    assignment,
  });
});

const progressAssignment = asyncHandler(async (req, res) => {
  const assignment = await assignmentService.progressAssignment({
    id: req.params.id,
    status: req.body.status,
    note: req.body.note,
    user: req.user,
    ip: getClientIp(req),
    io: req.app.get('io'),
  });
  res.status(200).json({
    success: true,
    assignment,
  });
});

module.exports = {
  createAssignment,
  listAssignments,
  listMyAssignments,
  acceptAssignment,
  declineAssignment,
  progressAssignment,
};
