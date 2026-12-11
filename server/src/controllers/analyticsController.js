const asyncHandler = require('../utils/asyncHandler');
const analyticsService = require('../services/analyticsService');
const { logAudit, getClientIp } = require('../services/auditService');

const summary = asyncHandler(async (req, res) => {
  const data = await analyticsService.getSummary(req.query);
  res.status(200).json({
    success: true,
    summary: data,
  });
});

const byDistrict = asyncHandler(async (req, res) => {
  const data = await analyticsService.getByDistrict(req.query);
  res.status(200).json({
    success: true,
    ...data,
  });
});

const byCategory = asyncHandler(async (req, res) => {
  const data = await analyticsService.getByCategory(req.query);
  res.status(200).json({
    success: true,
    ...data,
  });
});

const assignmentStatus = asyncHandler(async (req, res) => {
  const data = await analyticsService.getAssignmentStatusStats(req.query);
  res.status(200).json({
    success: true,
    ...data,
  });
});

const resourceUtilization = asyncHandler(async (req, res) => {
  const data = await analyticsService.getResourceUtilization(req.query);
  res.status(200).json({
    success: true,
    ...data,
  });
});

const exportCsv = asyncHandler(async (req, res) => {
  const csv = await analyticsService.exportEmergenciesCsv(req.query);

  await logAudit({
    actor: req.user._id,
    role: req.user.role,
    action: 'ANALYTICS_CSV_EXPORTED',
    entityType: 'Analytics',
    metadata: { filters: req.query },
    ip: getClientIp(req),
  });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="rescuegrid-emergencies-report.csv"'
  );
  res.status(200).send(csv);
});

module.exports = {
  summary,
  byDistrict,
  byCategory,
  assignmentStatus,
  resourceUtilization,
  exportCsv,
};
