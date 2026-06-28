const Category   = require('../models/Category.model');
const Department = require('../models/Department.model');

/**
 * Default seed data — maps SRS-32 categories to their target departments.
 * On first call to GET /api/categories, if the collection is empty these
 * are created automatically after ensuring departments are seeded too.
 */
const DEFAULTS = [
  { name: 'Salary',      label: 'Salary & Pay Dispute',      icon: '💰', dept: 'Finance',         order: 1 },
  { name: 'Facility',    label: 'Facility & Infrastructure',  icon: '🏗️', dept: 'Engineering',     order: 2 },
  { name: 'Misconduct',  label: 'Misconduct & Harassment',    icon: '⚠️', dept: 'HR',              order: 3 },
  { name: 'HR',          label: 'HR & Leave Issues',          icon: '👥', dept: 'HR',              order: 4 },
  { name: 'IT',          label: 'IT & System Issues',         icon: '💻', dept: 'IT',              order: 5 },
  { name: 'Legal',       label: 'Legal & Compliance',         icon: '⚖️', dept: 'Legal',           order: 6 },
  { name: 'Other',       label: 'Other / General',            icon: '📋', dept: 'Administration',  order: 7 },
];

const DEFAULT_DEPTS = [
  'HR', 'Finance', 'IT', 'Engineering', 'Administration', 'Legal', 'Procurement',
];

/**
 * Ensures default departments + categories exist.
 * Called lazily on the first GET /api/categories request.
 */
const seedDefaults = async () => {
  // 1. Ensure all default departments exist
  for (const name of DEFAULT_DEPTS) {
    await Department.findOneAndUpdate(
      { name },
      { name, isActive: true },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  // 2. Seed categories if collection is empty
  const count = await Category.countDocuments();
  if (count > 0) return;

  for (const def of DEFAULTS) {
    const dept = await Department.findOne({ name: def.dept });
    if (!dept) continue;
    await Category.findOneAndUpdate(
      { name: def.name },
      { name: def.name, label: def.label, icon: def.icon, targetDepartment: dept._id, order: def.order },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }
};

/**
 * GET /api/categories
 * Returns all active categories with their target department populated.
 * Used by the Employee "Submit Complaint" form (SRS-32).
 */
exports.getCategories = async (req, res, next) => {
  try {
    await seedDefaults();
    const categories = await Category
      .find({ isActive: true })
      .populate('targetDepartment', 'name _id')
      .sort({ order: 1, name: 1 });
    res.status(200).json({ success: true, data: { categories } });
  } catch (err) { next(err); }
};
