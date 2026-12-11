const express = require('express');
const { body, param } = require('express-validator');
const volunteerController = require('../controllers/volunteerController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  ROLES,
  VOLUNTEER_SKILLS,
  VOLUNTEER_TASK_STATUS,
} = require('../utils/constants');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize(ROLES.ADMIN), volunteerController.listVolunteers);

router.get('/me', authorize(ROLES.VOLUNTEER), volunteerController.getMyProfile);

router.patch(
  '/me',
  authorize(ROLES.VOLUNTEER),
  [
    body('district').optional().trim().notEmpty(),
    body('serviceArea').optional().trim().notEmpty(),
    body('skills').optional().isArray(),
    body('skills.*')
      .optional()
      .isIn(Object.values(VOLUNTEER_SKILLS))
      .withMessage('Invalid volunteer skill'),
    body('isAvailable').optional().isBoolean(),
  ],
  validate,
  volunteerController.updateMyProfile
);

router.get(
  '/tasks',
  authorize(ROLES.ADMIN, ROLES.VOLUNTEER),
  volunteerController.listTasks
);

router.post(
  '/tasks',
  authorize(ROLES.ADMIN),
  [
    body('title').trim().notEmpty().withMessage('Task title is required'),
    body('description').trim().notEmpty().withMessage('Task description is required'),
    body('relatedEmergency').optional({ nullable: true }).isMongoId(),
    body('assignedTo').optional({ nullable: true }).isMongoId(),
    body('requiredSkills').optional().isArray(),
    body('requiredSkills.*')
      .optional()
      .isIn(Object.values(VOLUNTEER_SKILLS))
      .withMessage('Invalid required skill'),
    body('district').optional().trim().isString(),
    body('locationAddress').optional().trim().isString(),
  ],
  validate,
  volunteerController.createTask
);

router.patch(
  '/tasks/:id/status',
  authorize(ROLES.VOLUNTEER, ROLES.ADMIN),
  [
    param('id').isMongoId().withMessage('Invalid task ID'),
    body('status')
      .isIn(Object.values(VOLUNTEER_TASK_STATUS))
      .withMessage('Invalid task status'),
  ],
  validate,
  volunteerController.updateTaskStatus
);

module.exports = router;
