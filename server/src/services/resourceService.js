const ResourceItem = require('../models/ResourceItem');
const ResourceTransaction = require('../models/ResourceTransaction');
const EmergencyRequest = require('../models/EmergencyRequest');
const User = require('../models/User');
const { AppError } = require('../middleware/errorHandler');
const { logAudit } = require('./auditService');
const { createAndEmitNotification } = require('./notificationService');
const {
  ROLES,
  STOCK_STATUS,
  RESOURCE_TRANSACTION_TYPE,
  VERIFICATION_STATUS,
} = require('../utils/constants');

async function alertLowStockIfNeeded({ item, io }) {
  if (![STOCK_STATUS.LOW, STOCK_STATUS.OUT].includes(item.stockStatus)) {
    return;
  }

  const recipients = await User.find({
    role: { $in: [ROLES.ADMIN, ROLES.RESOURCE_MANAGER] },
    isActive: true,
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
  }).select('_id');

  for (const recipient of recipients) {
    await createAndEmitNotification({
      io,
      userId: recipient._id,
      type: 'LOW_STOCK',
      title: `${item.stockStatus === STOCK_STATUS.OUT ? 'Out of Stock' : 'Low Stock'}: ${item.name}`,
      message: `${item.name} (${item.storageLocation}) has ${item.quantity} ${item.unit} remaining (min threshold: ${item.minThreshold}).`,
      link: '/resources',
    });
  }

  if (io) {
    io.to(`role:${ROLES.ADMIN}`).emit('resource:low_stock', item);
    io.to(`role:${ROLES.RESOURCE_MANAGER}`).emit('resource:low_stock', item);
  }
}

async function listResources(query = {}) {
  const { category, stockStatus, district, search, page = 1, limit = 20 } = query;
  const filter = {};
  if (category) filter.category = category;
  if (stockStatus) filter.stockStatus = stockStatus;
  if (district) filter.district = district;
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ name: regex }, { category: regex }, { storageLocation: regex }];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    ResourceItem.find(filter)
      .populate('managedBy', 'name role')
      .sort({ stockStatus: -1, name: 1 })
      .skip(skip)
      .limit(limitNum),
    ResourceItem.countDocuments(filter),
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

async function listLowStockResources() {
  const items = await ResourceItem.find({
    stockStatus: { $in: [STOCK_STATUS.LOW, STOCK_STATUS.OUT] },
  })
    .populate('managedBy', 'name role')
    .sort({ quantity: 1 });
  return { items };
}

async function createResource({ body, actor, ip = '', io }) {
  const quantity = Number(body.quantity || 0);
  const minThreshold = Number(body.minThreshold !== undefined ? body.minThreshold : 10);

  const item = await ResourceItem.create({
    name: body.name,
    category: body.category,
    quantity,
    unit: body.unit,
    storageLocation: body.storageLocation,
    district: body.district || 'Coimbatore',
    minThreshold,
    managedBy: actor._id,
  });

  if (quantity > 0) {
    await ResourceTransaction.create({
      item: item._id,
      type: RESOURCE_TRANSACTION_TYPE.ADD,
      quantity,
      destination: item.storageLocation,
      notes: 'Initial resource item addition',
      performedBy: actor._id,
    });
  }

  await logAudit({
    actor: actor._id,
    role: actor.role,
    action: 'RESOURCE_ITEM_CREATED',
    entityType: 'ResourceItem',
    entityId: item._id,
    metadata: { name: item.name, quantity: item.quantity, stockStatus: item.stockStatus },
    ip,
  });

  await alertLowStockIfNeeded({ item, io });

  if (io) {
    io.to(`role:${ROLES.ADMIN}`).emit('resource:updated', item);
    io.to(`role:${ROLES.RESOURCE_MANAGER}`).emit('resource:updated', item);
  }

  return item;
}

async function updateResource({ id, body, actor, ip = '', io }) {
  const item = await ResourceItem.findById(id);
  if (!item) {
    throw new AppError('Resource item not found', 404);
  }

  const previousQuantity = item.quantity;

  if (body.name !== undefined) item.name = body.name;
  if (body.category !== undefined) item.category = body.category;
  if (body.unit !== undefined) item.unit = body.unit;
  if (body.storageLocation !== undefined) item.storageLocation = body.storageLocation;
  if (body.district !== undefined) item.district = body.district;
  if (body.minThreshold !== undefined) item.minThreshold = Number(body.minThreshold);

  if (body.addQuantity !== undefined && Number(body.addQuantity) > 0) {
    item.quantity += Number(body.addQuantity);
  } else if (body.quantity !== undefined) {
    item.quantity = Number(body.quantity);
  }

  await item.save();

  const delta = item.quantity - previousQuantity;
  if (delta !== 0) {
    await ResourceTransaction.create({
      item: item._id,
      type:
        delta > 0 && body.addQuantity !== undefined
          ? RESOURCE_TRANSACTION_TYPE.ADD
          : RESOURCE_TRANSACTION_TYPE.ADJUST,
      quantity: Math.abs(delta),
      destination: item.storageLocation,
      notes: body.notes || `Stock updated from ${previousQuantity} to ${item.quantity}`,
      performedBy: actor._id,
    });
  }

  await logAudit({
    actor: actor._id,
    role: actor.role,
    action: 'RESOURCE_ITEM_UPDATED',
    entityType: 'ResourceItem',
    entityId: item._id,
    metadata: {
      name: item.name,
      previousQuantity,
      newQuantity: item.quantity,
      stockStatus: item.stockStatus,
    },
    ip,
  });

  await alertLowStockIfNeeded({ item, io });

  if (io) {
    io.to(`role:${ROLES.ADMIN}`).emit('resource:updated', item);
    io.to(`role:${ROLES.RESOURCE_MANAGER}`).emit('resource:updated', item);
  }

  return item;
}

async function distributeResource({ id, body, actor, ip = '', io }) {
  const qty = Number(body.quantity);
  if (!Number.isInteger(qty) || qty <= 0) {
    throw new AppError('Distribution quantity must be a positive integer', 400);
  }

  let emergency = null;
  if (body.relatedEmergency) {
    emergency = await EmergencyRequest.findById(body.relatedEmergency).select(
      '_id requestId'
    );
    if (!emergency) {
      throw new AppError('Related emergency request not found', 404);
    }
  }

  // Atomic conditional decrement + stockStatus recalculation
  const updatedItem = await ResourceItem.findOneAndUpdate(
    { _id: id, quantity: { $gte: qty } },
    [
      { $set: { quantity: { $subtract: ['$quantity', qty] } } },
      {
        $set: {
          stockStatus: {
            $cond: [
              { $lte: ['$quantity', 0] },
              STOCK_STATUS.OUT,
              {
                $cond: [
                  { $lte: ['$quantity', '$minThreshold'] },
                  STOCK_STATUS.LOW,
                  STOCK_STATUS.AVAILABLE,
                ],
              },
            ],
          },
        },
      },
    ],
    { new: true }
  );

  if (!updatedItem) {
    const existing = await ResourceItem.findById(id).select('name quantity unit');
    if (!existing) {
      throw new AppError('Resource item not found', 404);
    }
    throw new AppError(
      `Insufficient stock for ${existing.name}: available ${existing.quantity} ${existing.unit}, requested ${qty}`,
      409
    );
  }

  const transaction = await ResourceTransaction.create({
    item: updatedItem._id,
    type: RESOURCE_TRANSACTION_TYPE.DISTRIBUTE,
    quantity: qty,
    destination: body.destination,
    relatedEmergency: emergency ? emergency._id : null,
    notes: body.notes || '',
    performedBy: actor._id,
    at: new Date(),
  });

  const populatedTx = await ResourceTransaction.findById(transaction._id)
    .populate('item', 'name category unit stockStatus')
    .populate('performedBy', 'name role')
    .populate('relatedEmergency', 'requestId category district priority status');

  await logAudit({
    actor: actor._id,
    role: actor.role,
    action: 'RESOURCE_DISTRIBUTED',
    entityType: 'ResourceItem',
    entityId: updatedItem._id,
    metadata: {
      itemName: updatedItem.name,
      quantity: qty,
      remainingQuantity: updatedItem.quantity,
      destination: body.destination,
      relatedRequestId: emergency?.requestId || null,
    },
    ip,
  });

  await alertLowStockIfNeeded({ item: updatedItem, io });

  if (io) {
    io.to(`role:${ROLES.ADMIN}`).emit('resource:updated', updatedItem);
    io.to(`role:${ROLES.RESOURCE_MANAGER}`).emit('resource:updated', updatedItem);
  }

  return {
    item: updatedItem,
    transaction: populatedTx,
  };
}

async function listTransactions(query = {}) {
  const { itemId, type, relatedEmergency, page = 1, limit = 20 } = query;
  const filter = {};
  if (itemId) filter.item = itemId;
  if (type) filter.type = type;
  if (relatedEmergency) filter.relatedEmergency = relatedEmergency;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    ResourceTransaction.find(filter)
      .populate('item', 'name category unit storageLocation')
      .populate('performedBy', 'name role')
      // Privacy guard: exclude citizen/patient personal fields (reportedBy, contactPhone, description, operatorNotes)
      .populate('relatedEmergency', 'requestId category district priority status')
      .sort({ at: -1 })
      .skip(skip)
      .limit(limitNum),
    ResourceTransaction.countDocuments(filter),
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
  listResources,
  listLowStockResources,
  createResource,
  updateResource,
  distributeResource,
  listTransactions,
};
