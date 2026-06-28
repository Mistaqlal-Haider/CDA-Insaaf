const express = require('express');
const router  = express.Router();
const deptController = require('../controllers/department.controller');
const { protect, restrictTo } = require('../middleware/auth.middleware');

// Public read — all authenticated users (employee submit form, settings)
router.get('/', protect, deptController.getDepartments);

// Super Admin only — department CRUD
router.post(  '/',    protect, restrictTo('Super Admin'), deptController.addDepartment);
router.patch( '/:id', protect, restrictTo('Super Admin'), deptController.updateDepartment);
router.delete('/:id', protect, restrictTo('Super Admin'), deptController.deleteDepartment);

// Super Admin only — category CRUD (embedded in department)
router.post(  '/:id/categories',        protect, restrictTo('Super Admin'), deptController.addCategory);
router.delete('/:id/categories/:catId', protect, restrictTo('Super Admin'), deptController.removeCategory);

module.exports = router;
