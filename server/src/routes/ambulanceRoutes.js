const express = require('express');
const { body, param } = require('express-validator');
const ambulanceController = require('../controllers/ambulanceController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { ROLES, AMBULANCE_STATUS } = require('../utils/constants');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize(ROLES.ADMIN), ambulanceController.listAmbulances);
router.get('/me', authorize(ROLES.AMBULANCE), ambulanceController.getMyAmbulance);

router.patch(
  '/:id/status',
  authorize(ROLES.AMBULANCE, ROLES.ADMIN),
  [
    param('id').isMongoId().withMessage('Invalid ambulance ID'),
    body('status')
      .isIn(Object.values(AMBULANCE_STATUS))
      .withMessage('Invalid ambulance status'),
  ],
  validate,
  ambulanceController.updateAmbulanceStatus
);

router.patch(
  '/:id/location',
  authorize(ROLES.AMBULANCE, ROLES.ADMIN),
  [
    param('id').isMongoId().withMessage('Invalid ambulance ID'),
    body().custom((value) => {
      if (Array.isArray(value.coordinates) && value.coordinates.length === 2) {
        const [lng, lat] = value.coordinates.map(Number);
        if (
          !Number.isNaN(lng) &&
          !Number.isNaN(lat) &&
          lng >= -180 &&
          lng <= 180 &&
          lat >= -90 &&
          lat <= 90
        ) {
          return true;
        }
      }
      if (value.lng !== undefined && value.lat !== undefined) {
        const lng = Number(value.lng);
        const lat = Number(value.lat);
        if (
          !Number.isNaN(lng) &&
          !Number.isNaN(lat) &&
          lng >= -180 &&
          lng <= 180 &&
          lat >= -90 &&
          lat <= 90
        ) {
          return true;
        }
      }
      throw new Error('Valid coordinates [lng, lat] or lng/lat are required');
    }),
    body('isLocationSimulated').optional().isBoolean(),
  ],
  validate,
  ambulanceController.updateAmbulanceLocation
);

module.exports = router;
