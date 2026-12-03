const mongoose = require('mongoose');

const datasetSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    datasetName: {
      type: String,
      required: [true, 'Dataset name is required'],
      trim: true,
      maxlength: 140,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
    },
    fileName: {
      type: String,
      required: true,
    },
    fileType: {
      type: String,
      enum: ['csv', 'xlsx', 'xls'],
      required: true,
    },
    fileSize: {
      type: Number,
      required: true,
      min: 0,
    },
    columnNames: {
      type: [String],
      default: [],
    },
    columnProfiles: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    recordCount: {
      type: Number,
      required: true,
      min: 0,
    },
    totalMissingCells: {
      type: Number,
      default: 0,
    },
    completenessPct: {
      type: Number,
      default: 100,
    },
    uploadDate: {
      type: Date,
      default: Date.now,
    },
    storageReference: {
      type: String,
      required: true,
    },
    storageType: {
      type: String,
      enum: ['local', 'gridfs'],
      default: 'local',
    },
    gridfsFileId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    storageType: {
      type: String,
      enum: ['local', 'gridfs'],
      default: 'local',
    },
    gridfsFileId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    variableMapping: {
      treatmentVariable: { type: String, default: '' },
      outcomeVariable: { type: String, default: '' },
      confounders: { type: [String], default: [] },
      patientIdColumn: { type: String, default: '' },
      timeVariable: { type: String, default: '' },
    },
    isSample: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'datasets',
  }
);

datasetSchema.index({ userId: 1, uploadDate: -1 });
datasetSchema.index({ datasetName: 'text', description: 'text' });

module.exports = mongoose.model('Dataset', datasetSchema);
