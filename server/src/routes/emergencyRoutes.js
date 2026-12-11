const express = require('express');
const { body, param } = require('express-validator');
const emergencyController = require('../controllers/emergencyController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { emergencySubmitLimiter } = require('../middleware/rateLimit');
const { upload } = require('../middleware/upload');
const {
  ROLES,
  EMERGENCY_CATEGORIES,
  PRIORITY_LEVELS,
  EMERGENCY_STATUS,
} = require('../utils/constants');

const router = express.Router();

router.use(authenticate);

router.post(
  '/',
  authorize(ROLES.CITIZEN, ROLES.ADMIN),
  emergencySubmitLimiter,
  upload.array('attachments', 5),
  [
    body('category')
      .isIn(Object.values(EMERGENCY_CATEGORIES))
      .withMessage('Invalid emergency category'),
    body('description').trim().notEmpty().withMessage('Description is required'),
    body('contactPhone').trim().notEmpty().withMessage('Contact phone is required'),
    body('address').trim().notEmpty().withMessage('Address is required'),
    body('district').optional().trim().notEmpty(),
    body('landmark').optional().trim().isString(),
    body('priority').optional().isIn(Object.values(PRIORITY_LEVELS)),
  ],
  validate,
  emergencyController.createEmergency
);

router.get(
  '/',
  authorize(ROLES.ADMIN),
  emergencyController.listEmergencies
);

router.get(
  '/mine',
  authorize(ROLES.CITIZEN, ROLES.ADMIN),
  emergencyController.listMyEmergencies
);

router.get(
  '/:id',
  authorize(
    ROLES.CITIZEN,
    ROLES.ADMIN,
    ROLES.AMBULANCE,
    ROLES.HOSPITAL,
    ROLES.VOLUNTEER
  ),
  emergencyController.getEmergency
);

router.get(
  '/:id/suggestions',
  authorize(ROLES.ADMIN),
  [param('id').isMongoId().withMessage('Invalid emergency ID')],
  validate,
  emergencyController.getSuggestions
);

router.patch(
  '/:id/verify',
  authorize(ROLES.ADMIN),
  [
    param('id').isMongoId().withMessage('Invalid emergency ID'),
    body('priority').optional().isIn(Object.values(PRIORITY_LEVELS)),
    body('note').optional().trim().isString(),
  ],
  validate,
  emergencyController.verifyEmergency
);

router.patch(
  '/:id/reject',
  authorize(ROLES.ADMIN),
  [
    param('id').isMongoId().withMessage('Invalid emergency ID'),
    body('reason').trim().notEmpty().withMessage('Rejection reason is required'),
  ],
  validate,
  emergencyController.rejectEmergency
);

router.patch(
  '/:id/priority',
  authorize(ROLES.ADMIN),
  [
    param('id').isMongoId().withMessage('Invalid emergency ID'),
    body('priority')
      .isIn(Object.values(PRIORITY_LEVELS))
      .withMessage('Invalid priority level'),
  ],
  validate,
  emergencyController.updatePriority
);

router.patch(
  '/:id/status',
  authorize(ROLES.ADMIN),
  [
    param('id').isMongoId().withMessage('Invalid emergency ID'),
    body('status')
      .isIn(Object.values(EMERGENCY_STATUS))
      .withMessage('Invalid emergency status'),
    body('note').optional().trim().isString(),
  ],
  validate,
  emergencyController.updateStatus
);

router.post(
  '/:id/notes',
  authorize(ROLES.ADMIN),
  [
    param('id').isMongoId().withMessage('Invalid emergency ID'),
    body('text').trim().notEmpty().withMessage('Note text is required'),
  ],
  validate,
  emergencyController.addNote
);

module.exports = router;
