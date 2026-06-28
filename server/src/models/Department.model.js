const mongoose = require('mongoose');

/**
 * Department Model — CDA-Insaaf
 *
 * Now includes an embedded `categories` array.
 * Each category defines a specific Nature-of-Grievance that routes to THIS
 * department (SRS-32 Smart Routing). Super Admin manages both departments
 * and their categories from the System Settings page.
 */

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
    },
    icon: {
      type: String,
      default: '📋',
    },
  },
  { _id: true }   // each category gets its own ObjectId for easy removal
);

const departmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Department name is required'],
      unique: true,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    // SRS-32: categories that route to this department
    categories: {
      type: [categorySchema],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Department', departmentSchema);
