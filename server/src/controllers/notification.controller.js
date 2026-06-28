const Notification = require('../models/Notification.model');

/**
 * GET /api/notifications
 * SRS-57: View chronological notification history
 */
exports.getNotifications = async (req, res, next) => {
  try {
    const { isRead, startDate, endDate } = req.query;
    const filter = { recipient: req.user._id };

    // SRS-58: Filter by read state
    if (isRead !== undefined) filter.isRead = isRead === 'true';

    // SRS-59: Filter by date range
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate)   filter.createdAt.$lte = new Date(endDate);
    }

    const notifications = await Notification.find(filter)
      .sort({ createdAt: -1 })
      .populate('complaint', 'ticketNumber title status');

    res.status(200).json({ success: true, count: notifications.length, data: { notifications } });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/notifications/:id/read
 * SRS-58: Mark notification as read
 */
exports.markAsRead = async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { isRead: true },
      { new: true }
    );
    if (!notification) return res.status(404).json({ success: false, message: 'Notification not found.' });
    res.status(200).json({ success: true, data: { notification } });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/notifications/mark-all-read
 * SRS-58: Mark all as read
 */
exports.markAllAsRead = async (req, res, next) => {
  try {
    await Notification.updateMany({ recipient: req.user._id, isRead: false }, { isRead: true });
    res.status(200).json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/notifications
 * SRS-59: Clear notification history
 */
exports.clearNotifications = async (req, res, next) => {
  try {
    await Notification.deleteMany({ recipient: req.user._id });
    res.status(200).json({ success: true, message: 'Notification history cleared.' });
  } catch (err) {
    next(err);
  }
};
