const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin.controller');
const { protect, restrictTo } = require('../middleware/auth.middleware');

// All admin routes require Super Admin role
router.use(protect, restrictTo('Super Admin'));

// SRS-6: View pending registrations
router.get('/registrations', adminController.getPendingRegistrations);

// SRS-7, SRS-8: Approve registration with role assignment
router.patch('/registrations/:userId/approve', adminController.approveRegistration);

// SRS-9: Disapprove registration
router.patch('/registrations/:userId/disapprove', adminController.disapproveRegistration);

// SRS-24: View all users with filters
router.get('/users', adminController.getAllUsers);

// SRS-25, SRS-26: Toggle account status
router.patch('/users/:userId/status', adminController.updateAccountStatus);

// SRS-27: Update user role
router.patch('/users/:userId/role', adminController.updateUserRole);

// GET department-heads with search/filter
router.get('/department-heads', adminController.getDepartmentHeads);

// Reassign department of a Department Admin
router.patch('/users/:userId/department', adminController.changeDepartment);

module.exports = router;
