const User = require('../models/User.model');

/**
 * GET /api/users/me
 * SRS-14: View current profile details
 */
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    res.status(200).json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/users/me
 * SRS-15 to SRS-17: Update non-sensitive profile info
 */
exports.updateMe = async (req, res, next) => {
  try {
    // SRS-15: Only allow non-sensitive fields
    const allowedUpdates = { contactNumber: req.body.contactNumber };
    if (req.file) allowedUpdates.profilePicture = req.file.path;

    // SRS-16: Check if anything actually changed
    const user = await User.findById(req.user._id);
    const hasChanges = Object.entries(allowedUpdates).some(
      ([key, val]) => val !== undefined && user[key] !== val
    );

    if (!hasChanges) {
      return res.status(400).json({
        success: false,
        message: 'No changes detected. Please modify at least one field.',
      });
    }

    const updated = await User.findByIdAndUpdate(req.user._id, allowedUpdates, {
      new: true,
      runValidators: true,
    });

    // SRS-17: Confirmation message
    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: { user: updated },
    });
  } catch (err) {
    next(err);
  }
};
