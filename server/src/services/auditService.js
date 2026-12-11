const AuditLog = require('../models/AuditLog');

/**
 * Appends an immutable audit entry. Never throws to avoid failing an operation
 * solely due to auxiliary logging, though errors are logged to stderr.
 */
async function logAudit({
  actor = null,
  role = 'SYSTEM',
  action,
  entityType,
  entityId = null,
  metadata = {},
  ip = '',
}) {
  try {
    return await AuditLog.create({
      actor,
      role,
      action,
      entityType,
      entityId: entityId ? String(entityId) : null,
      metadata,
      ip,
      at: new Date(),
    });
  } catch (err) {
    console.error('[AuditLog] Failed to write audit entry:', err.message);
    return null;
  }
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || '';
}

async function listAuditLogs(query = {}) {
  const {
    role,
    action,
    entityType,
    actor,
    from,
    to,
    search,
    page = 1,
    limit = 25,
  } = query;

  const filter = {};
  if (role) filter.role = role;
  if (action) filter.action = action;
  if (entityType) filter.entityType = entityType;
  if (actor) filter.actor = actor;
  if (from || to) {
    filter.at = {};
    if (from) filter.at.$gte = new Date(from);
    if (to) filter.at.$lte = new Date(to);
  }
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { action: regex },
      { entityType: regex },
      { entityId: regex },
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 25));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('actor', 'name email role')
      .sort({ at: -1 })
      .skip(skip)
      .limit(limitNum),
    AuditLog.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  };
}

module.exports = {
  logAudit,
  getClientIp,
  listAuditLogs,
};
