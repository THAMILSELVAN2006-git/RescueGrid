const asyncHandler = require('../utils/asyncHandler');
const hospitalService = require('../services/hospitalService');
const { getClientIp } = require('../services/auditService');

const listHospitals = asyncHandler(async (req, res) => {
  const result = await hospitalService.listHospitals(req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

const getMyHospital = asyncHandler(async (req, res) => {
  const hospital = await hospitalService.getMyHospital(req.user._id);
  res.status(200).json({
    success: true,
    hospital,
  });
});

const updateCapacity = asyncHandler(async (req, res) => {
  const hospital = await hospitalService.updateHospitalCapacity({
    id: req.params.id,
    capacity: req.body,
    user: req.user,
    ip: getClientIp(req),
    io: req.app.get('io'),
  });
  res.status(200).json({
    success: true,
    hospital,
  });
});

const listMyReferrals = asyncHandler(async (req, res) => {
  const result = await hospitalService.listMyReferrals(req.user._id, req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

const respondToReferral = asyncHandler(async (req, res) => {
  const assignment = await hospitalService.respondToReferral({
    assignmentId: req.params.assignmentId,
    status: req.body.status,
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

module.exports = {
  listHospitals,
  getMyHospital,
  updateCapacity,
  listMyReferrals,
  respondToReferral,
};
