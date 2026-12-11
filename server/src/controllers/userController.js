const asyncHandler = require('../utils/asyncHandler');
const userService = require('../services/userService');
const { getClientIp } = require('../services/auditService');

const listUsers = asyncHandler(async (req, res) => {
  const result = await userService.listUsers(req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

const verifyUser = asyncHandler(async (req, res) => {
  const user = await userService.verifyUser({
    userId: req.params.id,
    status: req.body.verificationStatus,
    reason: req.body.reason,
    actor: req.user,
    ip: getClientIp(req),
  });
  res.status(200).json({
    success: true,
    user,
  });
});

const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await userService.updateUserStatus({
    userId: req.params.id,
    isActive: req.body.isActive,
    actor: req.user,
    ip: getClientIp(req),
  });
  res.status(200).json({
    success: true,
    user,
  });
});

module.exports = {
  listUsers,
  verifyUser,
  updateUserStatus,
};
