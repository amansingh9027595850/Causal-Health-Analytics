const mongoose = require('mongoose');

const systemSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      default: 'global',
    },
    siteName: {
      type: String,
      default: 'CausalHealth Analytics',
    },
    projectTitle: {
      type: String,
      default: 'Causal Inference Methods for Estimating Treatment Effects in Observational Healthcare Data',
    },
    projectSubtitle: {
      type: String,
      default:
        'An interactive research platform for propensity scoring, doubly robust estimation, and treatment effect discovery on observational clinical cohorts.',
    },
    contactEmail: {
      type: String,
      default: 'singhaman16079@gmail.com',
    },
    allowRegistration: {
      type: Boolean,
      default: true,
    },
    maintenanceMode: {
      type: Boolean,
      default: false,
    },
    maxUploadSizeMb: {
      type: Number,
      default: 25,
    },
    announcementBanner: {
      type: String,
      default: '',
    },
    disclaimerText: {
      type: String,
      default:
        'This academic research platform is intended for de-identified and synthetic observational healthcare datasets. Do not upload protected health information (PHI) without institutional authorization.',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'system_settings',
  }
);

module.exports = mongoose.model('SystemSetting', systemSettingSchema);
