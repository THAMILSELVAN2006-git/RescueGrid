const asyncHandler = require('../utils/asyncHandler');
const ambulanceService = require('../services/ambulanceService');
const { getClientIp } = require('../services/auditService');

const listAmbulances = asyncHandler(async (req, res) => {
  const result = await ambulanceService.listAmbulances(req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

const getMyAmbulance = asyncHandler(async (req, res) => {
  const ambulance = await ambulanceService.getMyAmbulance(req.user._id);
  res.status(200).json({
    success: true,
    ambulance,
  });
});

const updateAmbulanceStatus = asyncHandler(async (req, res) => {
  const ambulance = await ambulanceService.updateAmbulanceStatus({
    id: req.params.id,
    status: req.body.status,
    user: req.user,
    ip: getClientIp(req),
    io: req.app.get('io'),
  });
  res.status(200).json({
    success: true,
    ambulance,
  });
});

const updateAmbulanceLocation = asyncHandler(async (req, res) => {
  const coords = Array.isArray(req.body.coordinates)
    ? req.body.coordinates.map(Number)
    : [Number(req.body.lng), Number(req.body.lat)];

  const ambulance = await ambulanceService.updateAmbulanceLocation({
    id: req.params.id,
    coordinates: coords,
    isLocationSimulated: req.body.isLocationSimulated,
    user: req.user,
    ip: getClientIp(req),
    io: req.app.get('io'),
  });
  res.status(200).json({
    success: true,
    ambulance,
  });
});

module.exports = {
  listAmbulances,
  getMyAmbulance,
  updateAmbulanceStatus,
  updateAmbulanceLocation,
};
