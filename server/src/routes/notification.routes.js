const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notification.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

// SRS-57: Get notification history (with optional date/read filters)
router.get('/', notificationController.getNotifications);

// SRS-58: Mark all as read
router.patch('/mark-all-read', notificationController.markAllAsRead);

// SRS-58: Mark single notification as read
router.patch('/:id/read', notificationController.markAsRead);

// SRS-59: Clear all notifications
router.delete('/', notificationController.clearNotifications);

module.exports = router;
