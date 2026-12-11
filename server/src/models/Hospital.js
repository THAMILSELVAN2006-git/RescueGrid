const mongoose = require('mongoose');
const { VERIFICATION_STATUS } = require('../utils/constants');

const hospitalSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    registrationNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    district: {
      type: String,
      required: true,
      trim: true,
      default: 'Coimbatore',
    },
    address: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    verificationStatus: {
      type: String,
      enum: Object.values(VERIFICATION_STATUS),
      default: VERIFICATION_STATUS.PENDING,
      required: true,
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
      },
    },
    isLocationSimulated: {
      type: Boolean,
      default: true,
    },
    capacity: {
      totalBeds: { type: Number, min: 0, default: 0 },
      availableBeds: { type: Number, min: 0, default: 0 },
      icuAvailable: { type: Number, min: 0, default: 0 },
      emergencyBeds: { type: Number, min: 0, default: 0 },
    },
    capacityUpdatedAt: {
      type: Date,
      default: Date.now,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

hospitalSchema.index({ location: '2dsphere' });
hospitalSchema.index({ district: 1, verificationStatus: 1 });
hospitalSchema.index({ owner: 1 });

module.exports = mongoose.model('Hospital', hospitalSchema);
