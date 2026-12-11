const mongoose = require('mongoose');
const { STOCK_STATUS } = require('../utils/constants');

function computeStockStatus(quantity, minThreshold) {
  if (quantity <= 0) return STOCK_STATUS.OUT;
  if (quantity <= minThreshold) return STOCK_STATUS.LOW;
  return STOCK_STATUS.AVAILABLE;
}

const resourceItemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    quantity: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    unit: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    storageLocation: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    district: {
      type: String,
      trim: true,
      default: 'Coimbatore',
    },
    minThreshold: {
      type: Number,
      required: true,
      min: 0,
      default: 10,
    },
    stockStatus: {
      type: String,
      enum: Object.values(STOCK_STATUS),
      default: STOCK_STATUS.AVAILABLE,
    },
    managedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

resourceItemSchema.pre('validate', function syncStockStatus(next) {
  this.stockStatus = computeStockStatus(this.quantity, this.minThreshold);
  next();
});

resourceItemSchema.index({ category: 1, stockStatus: 1 });
resourceItemSchema.index({ stockStatus: 1 });
resourceItemSchema.index({ name: 1, storageLocation: 1 });

const ResourceItem = mongoose.model('ResourceItem', resourceItemSchema);
ResourceItem.computeStockStatus = computeStockStatus;

module.exports = ResourceItem;
