const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

// GET /api/notifications -> Get chronological notifications targeting user or department (top 50)
router.get('/', notificationController.getNotifications);

// PUT /api/notifications/mark-read -> Mark user or department notifications as read when cleared
router.put('/mark-read', notificationController.markRead);

// PATCH /api/notifications/mark-all-read -> Mark user or department notifications as read (backwards compat)
router.patch('/mark-all-read', notificationController.markRead);

// PATCH /api/notifications/:id/read -> Mark single notification as read
router.patch('/:id/read', notificationController.markAsRead);

// DELETE /api/notifications -> Clear notifications history
router.delete('/', notificationController.clearNotifications);

module.exports = router;
