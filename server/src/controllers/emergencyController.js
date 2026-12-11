const asyncHandler = require('../utils/asyncHandler');
const emergencyService = require('../services/emergencyService');
const { getClientIp } = require('../services/auditService');

const createEmergency = asyncHandler(async (req, res) => {
  const emergency = await emergencyService.createEmergency({
    body: req.body,
    files: req.files || [],
    user: req.user,
    ip: getClientIp(req),
    io: req.app.get('io'),
  });
  res.status(201).json({
    success: true,
    emergency,
  });
});

const listEmergencies = asyncHandler(async (req, res) => {
  const result = await emergencyService.listEmergencies(req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

const listMyEmergencies = asyncHandler(async (req, res) => {
  const result = await emergencyService.listMyEmergencies(req.user._id, req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

const getEmergency = asyncHandler(async (req, res) => {
  const emergency = await emergencyService.getEmergencyDetails(req.params.id, req.user);
  res.status(200).json({
    success: true,
    emergency,
  });
});

const verifyEmergency = asyncHandler(async (req, res) => {
  const emergency = await emergencyService.verifyEmergency({
    id: req.params.id,
    actor: req.user,
    priority: req.body.priority,
    note: req.body.note,
    ip: getClientIp(req),
    io: req.app.get('io'),
  });
  res.status(200).json({
    success: true,
    emergency,
  });
});

const rejectEmergency = asyncHandler(async (req, res) => {
  const emergency = await emergencyService.rejectEmergency({
    id: req.params.id,
    actor: req.user,
    reason: req.body.reason,
    ip: getClientIp(req),
    io: req.app.get('io'),
  });
  res.status(200).json({
    success: true,
    emergency,
  });
});

const updatePriority = asyncHandler(async (req, res) => {
  const emergency = await emergencyService.updatePriority({
    id: req.params.id,
    actor: req.user,
    priority: req.body.priority,
    ip: getClientIp(req),
    io: req.app.get('io'),
  });
  res.status(200).json({
    success: true,
    emergency,
  });
});

const updateStatus = asyncHandler(async (req, res) => {
  const emergency = await emergencyService.updateStatus({
    id: req.params.id,
    actor: req.user,
    status: req.body.status,
    note: req.body.note,
    ip: getClientIp(req),
    io: req.app.get('io'),
  });
  res.status(200).json({
    success: true,
    emergency,
  });
});

const addNote = asyncHandler(async (req, res) => {
  const emergency = await emergencyService.addOperatorNote({
    id: req.params.id,
    actor: req.user,
    text: req.body.text,
    ip: getClientIp(req),
    io: req.app.get('io'),
  });
  res.status(201).json({
    success: true,
    emergency,
  });
});

const getSuggestions = asyncHandler(async (req, res) => {
  const suggestions = await emergencyService.getNearestSuggestions(req.params.id);
  res.status(200).json({
    success: true,
    ...suggestions,
  });
});

module.exports = {
  createEmergency,
  listEmergencies,
  listMyEmergencies,
  getEmergency,
  verifyEmergency,
  rejectEmergency,
  updatePriority,
  updateStatus,
  addNote,
  getSuggestions,
};
