const mongoose = require('mongoose');
const { ROLES, VERIFICATION_STATUS } = require('../utils/constants');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      maxlength: 20,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false,
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      default: ROLES.CITIZEN,
      required: true,
    },
    district: {
      type: String,
      trim: true,
      default: 'Coimbatore',
    },
    address: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    verificationStatus: {
      type: String,
      enum: Object.values(VERIFICATION_STATUS),
      default: VERIFICATION_STATUS.VERIFIED,
    },
    organizationRef: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: 'organizationModel',
      default: null,
    },
    organizationModel: {
      type: String,
      enum: ['Hospital', 'Ambulance', 'Volunteer', null],
      default: null,
    },
    organizationDetails: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.index({ role: 1, verificationStatus: 1 });
userSchema.index({ district: 1 });

module.exports = mongoose.model('User', userSchema);
