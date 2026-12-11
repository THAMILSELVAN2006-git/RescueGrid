const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/summary', analyticsController.summary);
router.get('/by-district', analyticsController.byDistrict);
router.get('/by-category', analyticsController.byCategory);
router.get('/assignment-status', analyticsController.assignmentStatus);
router.get('/resource-utilization', analyticsController.resourceUtilization);
router.get('/export.csv', analyticsController.exportCsv);

module.exports = router;
