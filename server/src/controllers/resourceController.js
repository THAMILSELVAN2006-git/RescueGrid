const asyncHandler = require('../utils/asyncHandler');
const resourceService = require('../services/resourceService');
const { getClientIp } = require('../services/auditService');

const listResources = asyncHandler(async (req, res) => {
  const result = await resourceService.listResources(req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

const listLowStock = asyncHandler(async (req, res) => {
  const result = await resourceService.listLowStockResources();
  res.status(200).json({
    success: true,
    ...result,
  });
});

const createResource = asyncHandler(async (req, res) => {
  const item = await resourceService.createResource({
    body: req.body,
    actor: req.user,
    ip: getClientIp(req),
    io: req.app.get('io'),
  });
  res.status(201).json({
    success: true,
    item,
  });
});

const updateResource = asyncHandler(async (req, res) => {
  const item = await resourceService.updateResource({
    id: req.params.id,
    body: req.body,
    actor: req.user,
    ip: getClientIp(req),
    io: req.app.get('io'),
  });
  res.status(200).json({
    success: true,
    item,
  });
});

const distributeResource = asyncHandler(async (req, res) => {
  const result = await resourceService.distributeResource({
    id: req.params.id,
    body: req.body,
    actor: req.user,
    ip: getClientIp(req),
    io: req.app.get('io'),
  });
  res.status(200).json({
    success: true,
    ...result,
  });
});

const listTransactions = asyncHandler(async (req, res) => {
  const result = await resourceService.listTransactions(req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

module.exports = {
  listResources,
  listLowStock,
  createResource,
  updateResource,
  distributeResource,
  listTransactions,
};
