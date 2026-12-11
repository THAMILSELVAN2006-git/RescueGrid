const express = require('express');
const { body, param } = require('express-validator');
const hospitalController = require('../controllers/hospitalController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { ROLES, REFERRAL_STATUS } = require('../utils/constants');

const router = express.Router();

router.use(authenticate);

router.patch(
  '/:assignmentId/respond',
  authorize(ROLES.HOSPITAL),
  [
    param('assignmentId').isMongoId().withMessage('Invalid assignment ID'),
    body('status')
      .isIn([REFERRAL_STATUS.ACCEPTED, REFERRAL_STATUS.REJECTED])
      .withMessage('status must be ACCEPTED or REJECTED'),
    body('reason').optional().trim().isString(),
  ],
  validate,
  hospitalController.respondToReferral
);

module.exports = router;
