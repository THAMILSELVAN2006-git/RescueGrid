const mongoose = require('mongoose');
const {
  EMERGENCY_CATEGORIES,
  PRIORITY_LEVELS,
  EMERGENCY_STATUS,
} = require('../utils/constants');

const attachmentSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    url: { type: String, required: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const operatorNoteSchema = new mongoose.Schema(
  {
    by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    at: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const timelineEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: Object.values(EMERGENCY_STATUS),
      required: true,
    },
    by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    at: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const emergencyRequestSchema = new mongoose.Schema(
  {
    requestId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    category: {
      type: String,
      enum: Object.values(EMERGENCY_CATEGORIES),
      required: true,
    },
    description: {
      type: String,
      required: [true, 'Emergency description is required'],
      trim: true,
      maxlength: 2000,
    },
    contactPhone: {
      type: String,
      required: [true, 'Contact phone is required'],
      trim: true,
      maxlength: 20,
    },
    district: {
      type: String,
      required: [true, 'District is required'],
      trim: true,
      default: 'Coimbatore',
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
      maxlength: 300,
    },
    landmark: {
      type: String,
      trim: true,
      maxlength: 200,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
        required: true,
      },
      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator(coords) {
            return (
              Array.isArray(coords) &&
              coords.length === 2 &&
              coords[0] >= -180 &&
              coords[0] <= 180 &&
              coords[1] >= -90 &&
              coords[1] <= 90
            );
          },
          message: 'Location coordinates must be [longitude, latitude]',
        },
      },
    },
    isLocationSimulated: {
      type: Boolean,
      default: false,
    },
    priority: {
      type: String,
      enum: Object.values(PRIORITY_LEVELS),
      default: PRIORITY_LEVELS.MEDIUM,
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(EMERGENCY_STATUS),
      default: EMERGENCY_STATUS.SUBMITTED,
      required: true,
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    operatorNotes: {
      type: [operatorNoteSchema],
      default: [],
    },
    timeline: {
      type: [timelineEntrySchema],
      default: [],
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
  }
);

emergencyRequestSchema.index({ location: '2dsphere' });
emergencyRequestSchema.index({ status: 1, priority: 1, district: 1 });
emergencyRequestSchema.index({ reportedBy: 1, createdAt: -1 });
emergencyRequestSchema.index({ category: 1, createdAt: -1 });

module.exports = mongoose.model('EmergencyRequest', emergencyRequestSchema);
