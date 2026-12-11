const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/authService');
const { getClientIp } = require('../services/auditService');

const register = asyncHandler(async (req, res) => {
  const result = await authService.registerCitizen(req.body, getClientIp(req));
  res.status(201).json({
    success: true,
    ...result,
  });
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.body, getClientIp(req));
  res.status(200).json({
    success: true,
    ...result,
  });
});

const me = asyncHandler(async (req, res) => {
  const user = await authService.getMe(req.user._id);
  res.status(200).json({
    success: true,
    user,
  });
});

const onboardingRequest = asyncHandler(async (req, res) => {
  const result = await authService.submitOnboardingRequest(
    req.body,
    getClientIp(req)
  );
  res.status(201).json({
    success: true,
    ...result,
  });
});

module.exports = {
  register,
  login,
  me,
  onboardingRequest,
};
