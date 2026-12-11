const express = require('express');
const { body, param } = require('express-validator');
const userController = require('../controllers/userController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { ROLES, VERIFICATION_STATUS } = require('../utils/constants');

const router = express.Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/', userController.listUsers);

router.patch(
  '/:id/verify',
  [
    param('id').isMongoId().withMessage('Invalid user ID'),
    body('verificationStatus')
      .isIn([VERIFICATION_STATUS.VERIFIED, VERIFICATION_STATUS.REJECTED])
      .withMessage('verificationStatus must be VERIFIED or REJECTED'),
    body('reason').optional().trim().isString(),
  ],
  validate,
  userController.verifyUser
);

router.patch(
  '/:id/status',
  [
    param('id').isMongoId().withMessage('Invalid user ID'),
    body('isActive').isBoolean().withMessage('isActive must be a boolean'),
  ],
  validate,
  userController.updateUserStatus
);

module.exports = router;
