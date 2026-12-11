const express = require('express');
const { body, param } = require('express-validator');
const hospitalController = require('../controllers/hospitalController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize(ROLES.ADMIN), hospitalController.listHospitals);
router.get('/me', authorize(ROLES.HOSPITAL), hospitalController.getMyHospital);
router.get('/me/referrals', authorize(ROLES.HOSPITAL), hospitalController.listMyReferrals);

router.patch(
  '/:id/capacity',
  authorize(ROLES.HOSPITAL, ROLES.ADMIN),
  [
    param('id').isMongoId().withMessage('Invalid hospital ID'),
    body('totalBeds').optional().isInt({ min: 0 }).withMessage('totalBeds must be >= 0'),
    body('availableBeds').optional().isInt({ min: 0 }).withMessage('availableBeds must be >= 0'),
    body('icuAvailable').optional().isInt({ min: 0 }).withMessage('icuAvailable must be >= 0'),
    body('emergencyBeds').optional().isInt({ min: 0 }).withMessage('emergencyBeds must be >= 0'),
  ],
  validate,
  hospitalController.updateCapacity
);

module.exports = router;
