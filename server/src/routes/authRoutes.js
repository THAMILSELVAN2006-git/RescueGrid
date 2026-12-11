const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { authLimiter } = require('../middleware/rateLimit');
const { ROLES, VOLUNTEER_SKILLS } = require('../utils/constants');

const router = express.Router();

router.post(
  '/register',
  authLimiter,
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').trim().isEmail().withMessage('Valid email is required'),
    body('phone').trim().notEmpty().withMessage('Phone number is required'),
    body('password')
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters'),
    body('role')
      .optional()
      .equals(ROLES.CITIZEN)
      .withMessage('Public self-registration is restricted to CITIZEN role'),
    body('district').optional().trim().isString(),
    body('address').optional().trim().isString(),
  ],
  validate,
  authController.register
);

router.post(
  '/login',
  authLimiter,
  [
    body('email').trim().isEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validate,
  authController.login
);

router.get('/me', authenticate, authController.me);

router.post(
  '/onboarding-request',
  authLimiter,
  [
    body('name').trim().notEmpty().withMessage('Contact name is required'),
    body('email').trim().isEmail().withMessage('Valid email is required'),
    body('phone').trim().notEmpty().withMessage('Phone number is required'),
    body('password')
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters'),
    body('role')
      .isIn([
        ROLES.AMBULANCE,
        ROLES.HOSPITAL,
        ROLES.VOLUNTEER,
        ROLES.RESOURCE_MANAGER,
      ])
      .withMessage('Role must be AMBULANCE, HOSPITAL, VOLUNTEER, or RESOURCE_MANAGER'),
    body('district').optional().trim().notEmpty(),
    body('organizationName')
      .if(body('role').equals(ROLES.HOSPITAL))
      .trim()
      .notEmpty()
      .withMessage('Hospital name is required'),
    body('registrationNumber')
      .if(body('role').isIn([ROLES.HOSPITAL, ROLES.AMBULANCE]))
      .trim()
      .notEmpty()
      .withMessage('Registration number is required'),
    body('unitId')
      .if(body('role').equals(ROLES.AMBULANCE))
      .trim()
      .notEmpty()
      .withMessage('Ambulance unitId is required'),
    body('serviceArea')
      .if(body('role').isIn([ROLES.AMBULANCE, ROLES.VOLUNTEER]))
      .trim()
      .notEmpty()
      .withMessage('Service area is required'),
    body('skills')
      .optional()
      .isArray()
      .withMessage('Skills must be an array'),
    body('skills.*')
      .optional()
      .isIn(Object.values(VOLUNTEER_SKILLS))
      .withMessage('Invalid volunteer skill'),
  ],
  validate,
  authController.onboardingRequest
);

module.exports = router;
