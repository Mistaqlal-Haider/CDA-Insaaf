const mongoose = require('mongoose');

/**
 * Category Model — CDA-Insaaf (SRS-32)
 *
 * Defines the Nature-of-Grievance categories that drive Smart Routing.
 * Each category links to a target Department, so selecting a category
 * automatically determines which dept head receives the ticket.
 *
 * Managed by Super Admin via System Settings.
 */
const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      unique: true,
      trim: true,
    },
    label: {
      type: String,        // Human-friendly display label, e.g. "Salary & Pay Dispute"
      trim: true,
    },
    icon: {
      type: String,        // Emoji icon for UI
      default: '📋',
    },
    // SRS-32: The department this category routes to
    targetDepartment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: [true, 'Category must have a target department'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    // Sort order for dropdown display
    order: {
      type: Number,
      default: 99,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Category', categorySchema);
