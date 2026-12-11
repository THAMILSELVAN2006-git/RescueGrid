const express = require('express');
const mongoose = require('mongoose');
const authRoutes = require('./authRoutes');
const userRoutes = require('./userRoutes');
const emergencyRoutes = require('./emergencyRoutes');
const ambulanceRoutes = require('./ambulanceRoutes');
const hospitalRoutes = require('./hospitalRoutes');
const referralRoutes = require('./referralRoutes');
const assignmentRoutes = require('./assignmentRoutes');
const volunteerRoutes = require('./volunteerRoutes');
const resourceRoutes = require('./resourceRoutes');
const analyticsRoutes = require('./analyticsRoutes');
const auditRoutes = require('./auditRoutes');
const notificationRoutes = require('./notificationRoutes');

const router = express.Router();

router.get('/health', (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    success: dbReady,
    service: 'rescuegrid-api',
    database: dbReady ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/emergencies', emergencyRoutes);
router.use('/ambulances', ambulanceRoutes);
router.use('/hospitals', hospitalRoutes);
router.use('/referrals', referralRoutes);
router.use('/assignments', assignmentRoutes);
router.use('/volunteers', volunteerRoutes);
router.use('/resources', resourceRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/audit-logs', auditRoutes);
router.use('/notifications', notificationRoutes);

module.exports = router;
