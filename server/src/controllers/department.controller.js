const Department = require('../models/Department.model');

// ─── Helpers ──────────────────────────────────────────────────────────────────
const capitalize = (str) =>
  str.trim().split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

/**
 * Default seed data — departments with their built-in categories.
 * Run once when the Department collection is empty.
 */
const DEFAULT_DEPARTMENTS = [
  {
    name: 'HR',
    categories: [
      { name: 'Misconduct & Harassment', icon: '⚠️' },
      { name: 'HR & Leave Issues',       icon: '👥' },
    ],
  },
  {
    name: 'Finance',
    categories: [
      { name: 'Salary & Pay Dispute', icon: '💰' },
    ],
  },
  {
    name: 'IT',
    categories: [
      { name: 'IT & System Issues', icon: '💻' },
    ],
  },
  {
    name: 'Engineering',
    categories: [
      { name: 'Facility & Infrastructure', icon: '🏗️' },
    ],
  },
  {
    name: 'Legal',
    categories: [
      { name: 'Legal & Compliance', icon: '⚖️' },
    ],
  },
  {
    name: 'Administration',
    categories: [
      { name: 'Other / General', icon: '📋' },
    ],
  },
  {
    name: 'Procurement',
    categories: [],
  },
];

// ─── Controllers ───────────────────────────────────────────────────────────────

/**
 * GET /api/departments
 * Returns all active departments with their categories.
 * Seeds defaults on first call.
 */
exports.getDepartments = async (req, res, next) => {
  try {
    const count = await Department.countDocuments();
    if (count === 0) {
      await Department.insertMany(DEFAULT_DEPARTMENTS);
    }
    const departments = await Department.find({ isActive: true }).sort({ name: 1 });
    res.status(200).json({ success: true, data: { departments } });
  } catch (err) { next(err); }
};

/**
 * POST /api/departments
 * Super Admin: add new department (starts with empty categories).
 */
exports.addDepartment = async (req, res, next) => {
  try {
    const raw = req.body.name;
    if (!raw?.trim()) return res.status(400).json({ success: false, message: 'Department name is required.' });
    const name = capitalize(raw);
    const existing = await Department.findOne({ name: { $regex: `^${name}$`, $options: 'i' } });
    if (existing) return res.status(409).json({ success: false, message: 'Department already exists.' });
    const dept = await Department.create({ name, categories: [] });
    res.status(201).json({ success: true, message: 'Department added.', data: { department: dept } });
  } catch (err) { next(err); }
};

/**
 * PATCH /api/departments/:id
 * Super Admin: rename department.
 */
exports.updateDepartment = async (req, res, next) => {
  try {
    const raw = req.body.name;
    if (!raw?.trim()) return res.status(400).json({ success: false, message: 'Department name is required.' });
    const name = capitalize(raw);
    const dept = await Department.findByIdAndUpdate(
      req.params.id,
      { name },
      { new: true, runValidators: true }
    );
    if (!dept) return res.status(404).json({ success: false, message: 'Department not found.' });
    res.status(200).json({ success: true, message: 'Department updated.', data: { department: dept } });
  } catch (err) { next(err); }
};

/**
 * DELETE /api/departments/:id
 * Super Admin: soft-delete (set isActive=false).
 */
exports.deleteDepartment = async (req, res, next) => {
  try {
    const dept = await Department.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    if (!dept) return res.status(404).json({ success: false, message: 'Department not found.' });
    res.status(200).json({ success: true, message: 'Department removed.' });
  } catch (err) { next(err); }
};

/**
 * POST /api/departments/:id/categories
 * Super Admin: add a category tag to a department.
 * Body: { name: 'Salary & Pay Dispute', icon: '💰' }
 */
exports.addCategory = async (req, res, next) => {
  try {
    const { name, icon } = req.body;
    if (!name?.trim()) return res.status(400).json({ success: false, message: 'Category name is required.' });

    const dept = await Department.findById(req.params.id);
    if (!dept) return res.status(404).json({ success: false, message: 'Department not found.' });

    // Prevent duplicates within the same department
    const dupe = dept.categories.find(c => c.name.toLowerCase() === name.trim().toLowerCase());
    if (dupe) return res.status(409).json({ success: false, message: 'Category already exists in this department.' });

    dept.categories.push({ name: capitalize(name), icon: icon || '📋' });
    await dept.save();

    res.status(201).json({ success: true, message: 'Category added.', data: { department: dept } });
  } catch (err) { next(err); }
};

/**
 * DELETE /api/departments/:id/categories/:catId
 * Super Admin: remove a category from a department.
 */
exports.removeCategory = async (req, res, next) => {
  try {
    const dept = await Department.findById(req.params.id);
    if (!dept) return res.status(404).json({ success: false, message: 'Department not found.' });

    const before = dept.categories.length;
    dept.categories = dept.categories.filter(c => c._id.toString() !== req.params.catId);
    if (dept.categories.length === before) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    await dept.save();
    res.status(200).json({ success: true, message: 'Category removed.', data: { department: dept } });
  } catch (err) { next(err); }
};
