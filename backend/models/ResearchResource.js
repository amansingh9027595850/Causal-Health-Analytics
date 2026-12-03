const mongoose = require('mongoose');

const researchResourceSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    category: {
      type: String,
      enum: ['concept', 'terminology', 'formula', 'methodology', 'reference'],
      required: true,
      index: true,
    },
    summary: {
      type: String,
      required: true,
      maxlength: 600,
    },
    content: {
      type: String,
      required: true,
    },
    formula: {
      type: String,
      default: '',
    },
    authors: {
      type: String,
      default: '',
    },
    year: {
      type: Number,
      default: null,
    },
    externalUrl: {
      type: String,
      default: '',
    },
    tags: {
      type: [String],
      default: [],
    },
    isPublished: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'research_resources',
  }
);

researchResourceSchema.index({ category: 1, isPublished: 1 });

module.exports = mongoose.model('ResearchResource', researchResourceSchema);
