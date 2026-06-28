const User = require('../models/User.model');
const Notification = require('../models/Notification.model');
const { getIO } = require('../config/socket');

// ─── Helper ───────────────────────────────────────────────────────────────────

/** Persist a notification and attempt a live socket push to the recipient's room. */
const notifyUser = async (recipientId, type, message, complaintId = null) => {
  const notification = await Notification.create({
    recipient: recipientId,
    type,
    message,
    complaint: complaintId,
  });
  try {
    getIO().to(recipientId.toString()).emit('notification', notification);
  } catch (_) { /* Socket not connected — notification is persisted in DB and will surface on next load */ }
  return notification;
};

// ─── Controllers ──────────────────────────────────────────────────────────────

/** GET /api/admin/registrations — Fetch all accounts awaiting approval, oldest first */
exports.getPendingRegistrations = async (req, res, next) => {
  try {
    const pending = await User.find({ accountStatus: 'Pending Approval' }).sort({ createdAt: 1 });
    res.status(200).json({ success: true, count: pending.length, data: { users: pending } });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/admin/registrations/:userId/approve — Approve with mandatory role assignment */
exports.approveRegistration = async (req, res, next) => {
  try {
    const { role } = req.body;

    // Role must be explicitly assigned before account activation
    if (!role || !['Employee', 'Department Admin', 'Super Admin'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'A valid role must be assigned before approving registration.',
      });
    }

    const user = await User.findByIdAndUpdate(
      req.params.userId,
      { accountStatus: 'Active', role },
      { new: true, runValidators: true }
    );

    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    await notifyUser(user._id, 'ACCOUNT_APPROVED',
      `Your CDA-Insaaf account has been approved. You can now log in as ${role}.`);

    res.status(200).json({
      success: true,
      message: `Account approved. Role: ${role}.`,
      data: { user },
    });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/admin/registrations/:userId/disapprove — Reject a pending registration */
exports.disapproveRegistration = async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.userId,
      { accountStatus: 'Disapproved' },
      { new: true }
    );

    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    await notifyUser(user._id, 'ACCOUNT_REJECTED',
      'Your CDA-Insaaf registration request has been reviewed and not approved. Please contact HR.');

    res.status(200).json({ success: true, message: 'Registration disapproved.', data: { user } });
  } catch (err) {
    next(err);
  }
};

/** GET /api/admin/users — All accounts with optional status/role/department filters */
exports.getAllUsers = async (req, res, next) => {
  try {
    const { status, role, department } = req.query;
    const filter = {};
    if (status)     filter.accountStatus = status;
    if (role)       filter.role = role;
    if (department) filter.department = department;

    const users = await User.find(filter).sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: users.length, data: { users } });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/admin/users/:userId/status — Toggle account status; Blocked/Inactive triggers live session termination */
exports.updateAccountStatus = async (req, res, next) => {
  try {
    const { accountStatus } = req.body;
    const allowed = ['Active', 'Inactive', 'Blocked'];

    if (!allowed.includes(accountStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid account status.' });
    }

    const user = await User.findByIdAndUpdate(
      req.params.userId,
      { accountStatus },
      { new: true }
    );

    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    // Emit session_terminated so the client can force-logout the user immediately
    if (accountStatus === 'Blocked' || accountStatus === 'Inactive') {
      try {
        getIO().to(user._id.toString()).emit('session_terminated', {
          message: `Your account has been ${accountStatus}. Please contact the administrator.`,
        });
      } catch (_) {}
    }

    res.status(200).json({
      success: true,
      message: `Account status updated to ${accountStatus}.`,
      data: { user },
    });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/admin/users/:userId/role — Reassign role for any existing user */
exports.updateUserRole = async (req, res, next) => {
  try {
    const { role } = req.body;
    const validRoles = ['Employee', 'Department Admin', 'Super Admin'];

    if (!validRoles.includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role specified.' });
    }

    const user = await User.findByIdAndUpdate(
      req.params.userId,
      { role },
      { new: true }
    );

    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    res.status(200).json({
      success: true,
      message: `User role updated to ${role}.`,
      data: { user },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/admin/department-heads
 * Returns Department Admin users with optional search and department filter.
 * Defaults to all non-pending statuses (Active/Blocked/Inactive) unless a specific status is provided.
 */
exports.getDepartmentHeads = async (req, res, next) => {
  try {
    const { search, department, status } = req.query;

    const filter = { role: 'Department Admin' };

    if (status && ['Active','Blocked','Inactive'].includes(status)) {
      filter.accountStatus = status;
    } else {
      filter.accountStatus = { $in: ['Active', 'Blocked', 'Inactive'] };
    }

    if (department) filter.department = department;

    if (search && search.trim()) {
      const re = new RegExp(search.trim(), 'i');
      filter.$or = [{ fullName: re }, { email: re }, { employeeId: re }];
    }

    const heads = await User.find(filter)
      .select('-password')
      .sort({ department: 1, fullName: 1 });

    res.status(200).json({ success: true, count: heads.length, data: { users: heads } });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/admin/users/:userId/department — Reassign a Department Admin to a different department */
exports.changeDepartment = async (req, res, next) => {
  try {
    const DEPARTMENTS = ['HR','Finance','IT','Engineering','Administration','Legal','Procurement'];
    const { department } = req.body;

    if (!department || !DEPARTMENTS.includes(department)) {
      return res.status(400).json({ success: false, message: `Department must be one of: ${DEPARTMENTS.join(', ')}.` });
    }

    const user = await User.findByIdAndUpdate(
      req.params.userId,
      { department },
      { new: true, select: '-password' }
    );

    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    await notifyUser(user._id, 'ACCOUNT_APPROVED',
      `Your department assignment has been changed to ${department} by Super Admin.`);

    res.status(200).json({
      success: true,
      message: `Department updated to ${department}.`,
      data: { user },
    });
  } catch (err) {
    next(err);
  }
};
