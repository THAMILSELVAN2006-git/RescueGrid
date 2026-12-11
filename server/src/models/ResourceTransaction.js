const mongoose = require('mongoose');
const { RESOURCE_TRANSACTION_TYPE } = require('../utils/constants');

const resourceTransactionSchema = new mongoose.Schema(
  {
    item: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ResourceItem',
      required: true,
    },
    type: {
      type: String,
      enum: Object.values(RESOURCE_TRANSACTION_TYPE),
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    destination: {
      type: String,
      trim: true,
      maxlength: 200,
    },
    relatedEmergency: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EmergencyRequest',
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    at: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

resourceTransactionSchema.index({ item: 1, at: -1 });
resourceTransactionSchema.index({ type: 1, at: -1 });
resourceTransactionSchema.index({ relatedEmergency: 1 });

module.exports = mongoose.model('ResourceTransaction', resourceTransactionSchema);
