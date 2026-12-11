const mongoose = require('mongoose');
const { ASSIGNMENT_STATUS, REFERRAL_STATUS } = require('../utils/constants');

const assignmentHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    at: { type: Date, default: Date.now },
    note: { type: String, trim: true, maxlength: 500 },
  },
  { _id: true }
);

const assignmentSchema = new mongoose.Schema(
  {
    emergency: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EmergencyRequest',
      required: true,
    },
    ambulance: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ambulance',
      required: true,
    },
    hospital: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hospital',
      default: null,
    },
    referralStatus: {
      type: String,
      enum: Object.values(REFERRAL_STATUS),
      default: undefined,
    },
    referralRejectionReason: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    assignmentStatus: {
      type: String,
      enum: Object.values(ASSIGNMENT_STATUS),
      default: ASSIGNMENT_STATUS.ASSIGNED,
      required: true,
    },
    declineReason: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    history: {
      type: [assignmentHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

assignmentSchema.index({ emergency: 1, createdAt: -1 });
assignmentSchema.index({ ambulance: 1, assignmentStatus: 1 });
assignmentSchema.index({ hospital: 1, referralStatus: 1 });

module.exports = mongoose.model('Assignment', assignmentSchema);
