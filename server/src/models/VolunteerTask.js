const mongoose = require('mongoose');
const { VOLUNTEER_SKILLS, VOLUNTEER_TASK_STATUS } = require('../utils/constants');

const volunteerTaskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1500,
    },
    relatedEmergency: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EmergencyRequest',
      default: null,
    },
    requiredSkills: {
      type: [String],
      enum: Object.values(VOLUNTEER_SKILLS),
      default: [],
    },
    district: {
      type: String,
      trim: true,
      default: 'Coimbatore',
    },
    locationAddress: {
      type: String,
      trim: true,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        default: [76.9558, 11.0168],
      },
    },
    isLocationSimulated: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: Object.values(VOLUNTEER_TASK_STATUS),
      default: VOLUNTEER_TASK_STATUS.AVAILABLE,
      required: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Volunteer',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

volunteerTaskSchema.index({ location: '2dsphere' });
volunteerTaskSchema.index({ status: 1, assignedTo: 1 });
volunteerTaskSchema.index({ relatedEmergency: 1 });
volunteerTaskSchema.index({ requiredSkills: 1 });

module.exports = mongoose.model('VolunteerTask', volunteerTaskSchema);
