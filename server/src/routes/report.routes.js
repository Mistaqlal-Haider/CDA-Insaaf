const express = require('express');
const router = express.Router();
const reportController = require('../controllers/report.controller');
const { protect, restrictTo } = require('../middleware/auth.middleware');

// All reports require Admin-level access
router.use(protect, restrictTo('Department Admin', 'Super Admin'));

// SRS-72, SRS-73, SRS-74: Monthly grievance report
router.get('/monthly', reportController.getMonthlyReport);

// SRS-75, SRS-76, SRS-77: Department performance report
router.get('/department-performance', reportController.getDepartmentPerformanceReport);

// SRS-78, SRS-79, SRS-80: Resolution summary (PDF-printable data)
router.get('/resolution-summary/:complaintId', reportController.getResolutionSummary);

module.exports = router;
