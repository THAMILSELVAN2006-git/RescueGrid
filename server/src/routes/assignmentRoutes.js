const express = require('express');
const mongoose = require('mongoose');
const { body, param } = require('express-validator');
const assignmentController = require('../controllers/assignmentController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { ROLES, ASSIGNMENT_STATUS } = require('../utils/constants');

const router = express.Router();

router.use(authenticate);

router.post(
  '/',
  authorize(ROLES.ADMIN),
  [
    body().custom((val) => {
      const emId = val.emergencyId || val.emergency;
      const ambId = val.ambulanceId || val.ambulance;
      if (!emId || !mongoose.Types.ObjectId.isValid(emId)) {
        throw new Error('Valid emergencyId is required');
      }
      if (!ambId || !mongoose.Types.ObjectId.isValid(ambId)) {
        throw new Error('Valid ambulanceId is required');
      }
      const hospId = val.hospitalId || val.hospital;
      if (hospId && !mongoose.Types.ObjectId.isValid(hospId)) {
        throw new Error('Invalid hospitalId');
      }
      return true;
    }),
    body('note').optional().trim().isString(),
  ],
  validate,
  assignmentController.createAssignment
);

router.get('/', authorize(ROLES.ADMIN), assignmentController.listAssignments);
router.get('/mine', authorize(ROLES.AMBULANCE), assignmentController.listMyAssignments);

router.patch(
  '/:id/accept',
  authorize(ROLES.AMBULANCE),
  [param('id').isMongoId().withMessage('Invalid assignment ID')],
  validate,
  assignmentController.acceptAssignment
);

router.patch(
  '/:id/decline',
  authorize(ROLES.AMBULANCE),
  [
    param('id').isMongoId().withMessage('Invalid assignment ID'),
    body('reason').trim().notEmpty().withMessage('Decline reason is required'),
  ],
  validate,
  assignmentController.declineAssignment
);

router.patch(
  '/:id/progress',
  authorize(ROLES.AMBULANCE, ROLES.ADMIN),
  [
    param('id').isMongoId().withMessage('Invalid assignment ID'),
    body('status')
      .isIn([
        ASSIGNMENT_STATUS.EN_ROUTE,
        ASSIGNMENT_STATUS.ON_SCENE,
        ASSIGNMENT_STATUS.COMPLETED,
      ])
      .withMessage('status must be EN_ROUTE, ON_SCENE, or COMPLETED'),
    body('note').optional().trim().isString(),
  ],
  validate,
  assignmentController.progressAssignment
);

module.exports = router;
