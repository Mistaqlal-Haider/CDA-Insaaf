const Notification = require('../models/Notification.model');

/**
 * GET /api/notifications
 * SRS-57: View chronological notification history (limit to top 50)
 * Targeting either specific user or their department pipeline stream
 */
exports.getNotifications = async (req, res, next) => {
  try {
    const filter = {
      $or: [
        { recipient: req.user._id }
      ]
    };

    if (req.user.department) {
      filter.$or.push({ department: req.user.department });
    }

    const notifications = await Notification.find(filter)
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('complaint', 'ticketNumber title status');

    res.status(200).json({
      success: true,
      count: notifications.length,
      data: { notifications }
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/notifications/mark-read
 * SRS-58: Mark incoming alerts as read persistently when the clear option is activated
 */
exports.markRead = async (req, res, next) => {
  try {
    const filter = {
      $or: [
        { recipient: req.user._id }
      ],
      isRead: false
    };

    if (req.user.department) {
      filter.$or.push({ department: req.user.department });
    }

    await Notification.updateMany(filter, { isRead: true });

    res.status(200).json({
      success: true,
      message: 'All notifications marked as read'
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/notifications/:id/read
 * SRS-58: Mark single notification as read
 */
exports.markAsRead = async (req, res, next) => {
  try {
    const filter = {
      _id: req.params.id,
      $or: [
        { recipient: req.user._id }
      ]
    };

    if (req.user.department) {
      filter.$or.push({ department: req.user.department });
    }

    const notification = await Notification.findOneAndUpdate(
      filter,
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }

    res.status(200).json({ success: true, data: { notification } });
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
    const filter = {
      $or: [
        { recipient: req.user._id }
      ]
    };

    if (req.user.department) {
      filter.$or.push({ department: req.user.department });
    }

    await Notification.deleteMany(filter);

    res.status(200).json({ success: true, message: 'Notification history cleared.' });
  } catch (err) {
    next(err);
  }
};
