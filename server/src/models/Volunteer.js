const mongoose = require('mongoose');
const { VERIFICATION_STATUS, VOLUNTEER_SKILLS } = require('../utils/constants');

const volunteerSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    district: {
      type: String,
      required: true,
      trim: true,
      default: 'Coimbatore',
    },
    serviceArea: {
      type: String,
      required: true,
      trim: true,
    },
    skills: {
      type: [String],
      enum: Object.values(VOLUNTEER_SKILLS),
      default: [],
    },
    verificationStatus: {
      type: String,
      enum: Object.values(VERIFICATION_STATUS),
      default: VERIFICATION_STATUS.PENDING,
      required: true,
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

volunteerSchema.index({ district: 1, verificationStatus: 1, isAvailable: 1 });
volunteerSchema.index({ skills: 1 });

module.exports = mongoose.model('Volunteer', volunteerSchema);
