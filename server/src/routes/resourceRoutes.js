const express = require('express');
const { body, param } = require('express-validator');
const resourceController = require('../controllers/resourceController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(authenticate, authorize(ROLES.RESOURCE_MANAGER, ROLES.ADMIN));

router.get('/', resourceController.listResources);
router.get('/low-stock', resourceController.listLowStock);
router.get('/transactions', resourceController.listTransactions);

router.post(
  '/',
  [
    body('name').trim().notEmpty().withMessage('Item name is required'),
    body('category').trim().notEmpty().withMessage('Category is required'),
    body('quantity')
      .isInt({ min: 0 })
      .withMessage('Quantity must be a non-negative integer'),
    body('unit').trim().notEmpty().withMessage('Unit is required'),
    body('storageLocation')
      .trim()
      .notEmpty()
      .withMessage('Storage location is required'),
    body('minThreshold')
      .optional()
      .isInt({ min: 0 })
      .withMessage('minThreshold must be >= 0'),
    body('district').optional().trim().isString(),
  ],
  validate,
  resourceController.createResource
);

router.patch(
  '/:id',
  [
    param('id').isMongoId().withMessage('Invalid resource item ID'),
    body('name').optional().trim().notEmpty(),
    body('category').optional().trim().notEmpty(),
    body('unit').optional().trim().notEmpty(),
    body('storageLocation').optional().trim().notEmpty(),
    body('quantity').optional().isInt({ min: 0 }),
    body('addQuantity').optional().isInt({ min: 1 }),
    body('minThreshold').optional().isInt({ min: 0 }),
    body('notes').optional().trim().isString(),
  ],
  validate,
  resourceController.updateResource
);

router.post(
  '/:id/distribute',
  [
    param('id').isMongoId().withMessage('Invalid resource item ID'),
    body('quantity')
      .isInt({ min: 1 })
      .withMessage('Distribution quantity must be at least 1'),
    body('destination').trim().notEmpty().withMessage('Destination is required'),
    body('relatedEmergency').optional({ nullable: true }).isMongoId(),
    body('notes').optional().trim().isString(),
  ],
  validate,
  resourceController.distributeResource
);

module.exports = router;
