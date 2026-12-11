const mongoose = require('mongoose');
const { AMBULANCE_STATUS } = require('../utils/constants');

const teamMemberSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    role: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const ambulanceSchema = new mongoose.Schema(
  {
    unitId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    registrationNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    serviceArea: {
      type: String,
      required: true,
      trim: true,
    },
    district: {
      type: String,
      required: true,
      trim: true,
      default: 'Coimbatore',
    },
    team: {
      type: [teamMemberSchema],
      default: [],
    },
    status: {
      type: String,
      enum: Object.values(AMBULANCE_STATUS),
      default: AMBULANCE_STATUS.AVAILABLE,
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
        default: [76.9558, 11.0168],
        required: true,
      },
    },
    isLocationSimulated: {
      type: Boolean,
      default: true,
    },
    locationUpdatedAt: {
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

ambulanceSchema.index({ location: '2dsphere' });
ambulanceSchema.index({ status: 1, district: 1 });
ambulanceSchema.index({ owner: 1 });

module.exports = mongoose.model('Ambulance', ambulanceSchema);
