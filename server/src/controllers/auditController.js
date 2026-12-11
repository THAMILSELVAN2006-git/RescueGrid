const asyncHandler = require('../utils/asyncHandler');
const { listAuditLogs } = require('../services/auditService');

const getAuditLogs = asyncHandler(async (req, res) => {
  const result = await listAuditLogs(req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

module.exports = {
  getAuditLogs,
};
