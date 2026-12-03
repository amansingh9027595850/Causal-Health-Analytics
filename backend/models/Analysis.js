const mongoose = require('mongoose');

const analysisSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    datasetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Dataset',
      required: true,
      index: true,
    },
    datasetName: {
      type: String,
      required: true,
    },
    treatmentVariable: {
      type: String,
      required: true,
    },
    outcomeVariable: {
      type: String,
      required: true,
    },
    confounders: {
      type: [String],
      required: true,
    },
    timeVariable: {
      type: String,
      default: null,
    },
    patientIdColumn: {
      type: String,
      default: null,
    },
    method: {
      type: String,
      enum: ['psm', 'iptw', 'regression_adjustment', 'doubly_robust', 'did', 'causal_forest'],
      required: true,
    },
    parameters: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    results: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    status: {
      type: String,
      enum: ['completed', 'failed'],
      default: 'completed',
    },
    executionTimeMs: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    collection: 'analyses',
  }
);

analysisSchema.index({ userId: 1, createdAt: -1 });
analysisSchema.index({ method: 1, createdAt: -1 });

module.exports = mongoose.model('Analysis', analysisSchema);
