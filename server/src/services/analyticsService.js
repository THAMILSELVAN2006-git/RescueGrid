const env = require('../config/env');
const EmergencyRequest = require('../models/EmergencyRequest');
const Ambulance = require('../models/Ambulance');
const Hospital = require('../models/Hospital');
const Volunteer = require('../models/Volunteer');
const Assignment = require('../models/Assignment');
const ResourceItem = require('../models/ResourceItem');
const ResourceTransaction = require('../models/ResourceTransaction');
const User = require('../models/User');
const {
  EMERGENCY_STATUS,
  AMBULANCE_STATUS,
  VERIFICATION_STATUS,
  ASSIGNMENT_STATUS,
  STOCK_STATUS,
  PRIORITY_LEVELS,
} = require('../utils/constants');

function buildDateMatch(query = {}, field = 'createdAt') {
  const match = {};
  if (query.from || query.to) {
    match[field] = {};
    if (query.from) match[field].$gte = new Date(query.from);
    if (query.to) match[field].$lte = new Date(query.to);
  }
  if (query.district) {
    match.district = query.district;
  }
  return match;
}

function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  // Neutralize spreadsheet formula injection
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

async function getSummary(query = {}) {
  const emMatch = buildDateMatch(query, 'createdAt');
  const staleCutoff = new Date(
    Date.now() - env.hospitalStaleHours * 60 * 60 * 1000
  );

  const [
    totalEmergencies,
    activeEmergencies,
    resolvedEmergencies,
    criticalEmergencies,
    totalAmbulances,
    availableAmbulances,
    totalHospitals,
    verifiedHospitals,
    staleHospitals,
    totalVolunteers,
    availableVolunteers,
    activeAssignments,
    pendingAssignments,
    totalResourceItems,
    lowStockCount,
    outOfStockCount,
    pendingVerifications,
  ] = await Promise.all([
    EmergencyRequest.countDocuments(emMatch),
    EmergencyRequest.countDocuments({
      ...emMatch,
      status: { $nin: [EMERGENCY_STATUS.RESOLVED, EMERGENCY_STATUS.REJECTED] },
    }),
    EmergencyRequest.countDocuments({
      ...emMatch,
      status: EMERGENCY_STATUS.RESOLVED,
    }),
    EmergencyRequest.countDocuments({
      ...emMatch,
      priority: PRIORITY_LEVELS.CRITICAL,
      status: { $nin: [EMERGENCY_STATUS.RESOLVED, EMERGENCY_STATUS.REJECTED] },
    }),
    Ambulance.countDocuments(),
    Ambulance.countDocuments({ status: AMBULANCE_STATUS.AVAILABLE }),
    Hospital.countDocuments(),
    Hospital.countDocuments({ verificationStatus: VERIFICATION_STATUS.VERIFIED }),
    Hospital.countDocuments({
      verificationStatus: VERIFICATION_STATUS.VERIFIED,
      capacityUpdatedAt: { $lt: staleCutoff },
    }),
    Volunteer.countDocuments({ verificationStatus: VERIFICATION_STATUS.VERIFIED }),
    Volunteer.countDocuments({
      verificationStatus: VERIFICATION_STATUS.VERIFIED,
      isAvailable: true,
    }),
    Assignment.countDocuments({
      assignmentStatus: {
        $in: [
          ASSIGNMENT_STATUS.ASSIGNED,
          ASSIGNMENT_STATUS.ACCEPTED,
          ASSIGNMENT_STATUS.EN_ROUTE,
          ASSIGNMENT_STATUS.ON_SCENE,
        ],
      },
    }),
    Assignment.countDocuments({ assignmentStatus: ASSIGNMENT_STATUS.ASSIGNED }),
    ResourceItem.countDocuments(),
    ResourceItem.countDocuments({ stockStatus: STOCK_STATUS.LOW }),
    ResourceItem.countDocuments({ stockStatus: STOCK_STATUS.OUT }),
    User.countDocuments({ verificationStatus: VERIFICATION_STATUS.PENDING }),
  ]);

  return {
    totalEmergencies,
    activeEmergencies,
    resolvedEmergencies,
    criticalEmergencies,
    totalAmbulances,
    availableAmbulances,
    totalHospitals,
    verifiedHospitals,
    staleHospitals,
    totalVolunteers,
    availableVolunteers,
    activeAssignments,
    pendingAssignments,
    totalResourceItems,
    lowStockCount,
    outOfStockCount,
    pendingVerifications,
    staleThresholdHours: env.hospitalStaleHours,
  };
}

async function getByDistrict(query = {}) {
  const match = buildDateMatch(query, 'createdAt');
  const rows = await EmergencyRequest.aggregate([
    ...(Object.keys(match).length ? [{ $match: match }] : []),
    {
      $group: {
        _id: '$district',
        total: { $sum: 1 },
        active: {
          $sum: {
            $cond: [
              { $in: ['$status', [EMERGENCY_STATUS.RESOLVED, EMERGENCY_STATUS.REJECTED]] },
              0,
              1,
            ],
          },
        },
        resolved: {
          $sum: {
            $cond: [{ $eq: ['$status', EMERGENCY_STATUS.RESOLVED] }, 1, 0],
          },
        },
        critical: {
          $sum: {
            $cond: [{ $eq: ['$priority', PRIORITY_LEVELS.CRITICAL] }, 1, 0],
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        district: '$_id',
        total: 1,
        active: 1,
        resolved: 1,
        critical: 1,
      },
    },
    { $sort: { total: -1, district: 1 } },
  ]);

  return { items: rows };
}

async function getByCategory(query = {}) {
  const match = buildDateMatch(query, 'createdAt');
  const rows = await EmergencyRequest.aggregate([
    ...(Object.keys(match).length ? [{ $match: match }] : []),
    {
      $group: {
        _id: '$category',
        count: { $sum: 1 },
        criticalCount: {
          $sum: {
            $cond: [{ $eq: ['$priority', PRIORITY_LEVELS.CRITICAL] }, 1, 0],
          },
        },
        resolvedCount: {
          $sum: {
            $cond: [{ $eq: ['$status', EMERGENCY_STATUS.RESOLVED] }, 1, 0],
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        category: '$_id',
        count: 1,
        criticalCount: 1,
        resolvedCount: 1,
      },
    },
    { $sort: { count: -1, category: 1 } },
  ]);

  return { items: rows };
}

async function getAssignmentStatusStats(query = {}) {
  const match = buildDateMatch(query, 'createdAt');
  const [byAssignmentStatus, byReferralStatus, ambulanceBreakdown] = await Promise.all([
    Assignment.aggregate([
      ...(Object.keys(match).length ? [{ $match: match }] : []),
      { $group: { _id: '$assignmentStatus', count: { $sum: 1 } } },
      { $project: { _id: 0, status: '$_id', count: 1 } },
      { $sort: { count: -1 } },
    ]),
    Assignment.aggregate([
      { $match: { ...match, referralStatus: { $exists: true, $ne: null } } },
      { $group: { _id: '$referralStatus', count: { $sum: 1 } } },
      { $project: { _id: 0, status: '$_id', count: 1 } },
      { $sort: { count: -1 } },
    ]),
    Ambulance.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
      { $project: { _id: 0, status: '$_id', count: 1 } },
      { $sort: { count: -1 } },
    ]),
  ]);

  return {
    assignments: byAssignmentStatus,
    referrals: byReferralStatus,
    ambulances: ambulanceBreakdown,
  };
}

async function getResourceUtilization(query = {}) {
  const match = buildDateMatch(query, 'at');
  const [byTransactionType, stockBreakdown, topDistributed] = await Promise.all([
    ResourceTransaction.aggregate([
      ...(Object.keys(match).length ? [{ $match: match }] : []),
      {
        $group: {
          _id: '$type',
          transactionCount: { $sum: 1 },
          totalQuantity: { $sum: '$quantity' },
        },
      },
      {
        $project: {
          _id: 0,
          type: '$_id',
          transactionCount: 1,
          totalQuantity: 1,
        },
      },
      { $sort: { totalQuantity: -1 } },
    ]),
    ResourceItem.aggregate([
      {
        $group: {
          _id: '$stockStatus',
          count: { $sum: 1 },
          totalQuantity: { $sum: '$quantity' },
        },
      },
      {
        $project: {
          _id: 0,
          stockStatus: '$_id',
          count: 1,
          totalQuantity: 1,
        },
      },
    ]),
    ResourceTransaction.aggregate([
      { $match: { ...match, type: 'DISTRIBUTE' } },
      {
        $group: {
          _id: '$item',
          distributedQuantity: { $sum: '$quantity' },
          dispatchCount: { $sum: 1 },
        },
      },
      { $sort: { distributedQuantity: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: 'resourceitems',
          localField: '_id',
          foreignField: '_id',
          as: 'itemDoc',
        },
      },
      { $unwind: { path: '$itemDoc', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          itemId: '$_id',
          name: '$itemDoc.name',
          category: '$itemDoc.category',
          unit: '$itemDoc.unit',
          distributedQuantity: 1,
          dispatchCount: 1,
        },
      },
    ]),
  ]);

  return {
    byTransactionType,
    stockBreakdown,
    topDistributed,
  };
}

async function exportEmergenciesCsv(query = {}) {
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.district) filter.district = query.district;
  if (query.category) filter.category = query.category;
  if (query.priority) filter.priority = query.priority;
  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) filter.createdAt.$gte = new Date(query.from);
    if (query.to) filter.createdAt.$lte = new Date(query.to);
  }

  const emergencies = await EmergencyRequest.find(filter)
    .populate('reportedBy', 'name email')
    .populate('verifiedBy', 'name')
    .populate('resolvedBy', 'name')
    .sort({ createdAt: -1 })
    .limit(5000);

  const headers = [
    'Request ID',
    'Category',
    'Priority',
    'Status',
    'District',
    'Address',
    'Location Simulated',
    'Reported By',
    'Verified By',
    'Resolved By',
    'Created At',
    'Updated At',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const em of emergencies) {
    lines.push(
      [
        em.requestId,
        em.category,
        em.priority,
        em.status,
        em.district,
        em.address,
        em.isLocationSimulated ? 'Yes' : 'No',
        em.reportedBy?.name || '',
        em.verifiedBy?.name || '',
        em.resolvedBy?.name || '',
        em.createdAt ? em.createdAt.toISOString() : '',
        em.updatedAt ? em.updatedAt.toISOString() : '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return lines.join('\r\n');
}

module.exports = {
  getSummary,
  getByDistrict,
  getByCategory,
  getAssignmentStatusStats,
  getResourceUtilization,
  exportEmergenciesCsv,
};
