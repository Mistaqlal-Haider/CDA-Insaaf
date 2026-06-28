const { Complaint, ROUTING_MAP } = require('../models/Complaint.model');
const Notification = require('../models/Notification.model');
const Department   = require('../models/Department.model');
const User         = require('../models/User.model');
const { getIO }    = require('../config/socket');

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Persist a notification document and attempt a live socket push to the recipient. */
const notifyUser = async (recipientId, type, message, complaintId) => {
  const notification = await Notification.create({
    recipient: recipientId,
    type,
    message,
    complaint: complaintId,
  });
  try { getIO().to(recipientId.toString()).emit('notification', notification); } catch (_) {}
  return notification;
};

/** Broadcast a live event to all connected sessions in a department room (`dept:<name>`). */
const liveUpdateDept = (department, eventName, payload) => {
  try { getIO().to(`dept:${department}`).emit(eventName, payload); } catch (_) {}
};

// ─── Controllers ──────────────────────────────────────────────────────────────

/** POST /api/complaints — Submit grievance with smart department routing */
exports.submitComplaint = async (req, res, next) => {
  try {
    const { title, description, category, departmentId, isPrivate } = req.body;

    /**
     * Smart routing: frontend sends departmentId (ObjectId resolved from category.targetDepartment).
     * We resolve it to the department name for storage/filtering.
     * Falls back to ROUTING_MAP lookup, then 'Administration' for unknown categories.
     */
    let assignedDepartment = 'Administration';
    if (departmentId) {
      const dept = await Department.findById(departmentId).select('name');
      if (dept) assignedDepartment = dept.name;
    } else if (category) {
      assignedDepartment = ROUTING_MAP[category] || category.trim() || 'Administration';
    }

    const attachments = (req.files || []).map((f) => ({
      filename:     f.filename,
      originalName: f.originalname,
      mimetype:     f.mimetype,
      size:         f.size,
      path:         f.path,
    }));

    const complaint = await Complaint.create({
      submittedBy:        req.user._id,
      title,
      description,
      category,
      isPrivate:          isPrivate === true || isPrivate === 'true',
      assignedDepartment,
      attachments,
      auditTrail: [{
        action:           'SUBMITTED',
        performedBy:      req.user._id,
        // Whistleblower identity masked with a hash prefix in the audit trail
        performedByDisplay: Boolean(isPrivate)
          ? `[HASH-${req.user._id.toString().slice(-6).toUpperCase()}]`
          : req.user.fullName,
        note:             'Grievance submitted by employee.',
      }],
    });

    const deptAdmins = await User.find({ role: 'Department Admin', department: assignedDepartment, accountStatus: 'Active' });
    for (const admin of deptAdmins) {
      await notifyUser(admin._id, 'NEW_TICKET',
        `New grievance "${title}" (${category}) routed to your queue.`, complaint._id);
    }

    liveUpdateDept(assignedDepartment, 'new_ticket', { complaintId: complaint._id, category, title });

    res.status(201).json({
      success: true,
      message: 'Grievance submitted successfully.',
      data: { complaint },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/complaints — Scoped list fetch.
 * Employee → own submissions only.
 * Department Admin → their department's queue only.
 * Super Admin → all complaints across all departments.
 */
exports.getComplaints = async (req, res, next) => {
  try {
    const { status, category, sortBy = 'createdAt', order = 'desc' } = req.query;
    const filter = { isDeleted: false };

    if (req.user.role === 'Employee') {
      filter.submittedBy = req.user._id;
    } else if (req.user.role === 'Department Admin') {
      filter.assignedDepartment = req.user.department;
    }

    if (status)   filter.status = status;
    if (category) filter.category = category;

    const sortOrder = order === 'asc' ? 1 : -1;
    const complaints = await Complaint.find(filter)
      .populate('submittedBy', 'fullName employeeId department bpsGrade')
      .sort({ [sortBy]: sortOrder });

    // For private complaints, replace submitter identity with hash alias for non-super-admins
    const sanitized = complaints.map((c) => {
      const obj = c.toObject({ virtuals: true });
      if (c.isPrivate && req.user.role !== 'Super Admin') {
        obj.submittedBy = { hashId: c.hashId };
      }
      return obj;
    });

    res.status(200).json({ success: true, count: sanitized.length, data: { complaints: sanitized } });
  } catch (err) {
    next(err);
  }
};

/** GET /api/complaints/:id — Single complaint with full audit timeline */
exports.getComplaint = async (req, res, next) => {
  try {
    const complaint = await Complaint.findById(req.params.id)
      .populate('submittedBy', 'fullName employeeId department bpsGrade')
      .populate('auditTrail.performedBy', 'fullName role');

    if (!complaint) return res.status(404).json({ success: false, message: 'Complaint not found.' });

    if (req.user.role === 'Employee' && complaint.submittedBy._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (req.user.role === 'Department Admin' && complaint.assignedDepartment !== req.user.department) {
      return res.status(403).json({ success: false, message: 'This ticket does not belong to your department.' });
    }

    const obj = complaint.toObject({ virtuals: true });

    // Whistleblower identity masking: non-super-admins receive only the anonymous hash alias
    if (complaint.isPrivate && req.user.role !== 'Super Admin') {
      obj.submittedBy = { hashId: complaint.hashId };
    }

    res.status(200).json({ success: true, data: { complaint: obj } });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/complaints/:id/status — Update workflow status and notify the employee in real-time */
exports.updateStatus = async (req, res, next) => {
  try {
    const { status, note } = req.body;
    const validStatuses = ['Pending', 'Under Review', 'In-Progress', 'Resolved', 'Closed'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value.' });
    }

    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ success: false, message: 'Complaint not found.' });

    if (req.user.role === 'Department Admin' && complaint.assignedDepartment !== req.user.department) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    complaint.status = status;
    complaint.lastActionAt = Date.now();
    if (status === 'Resolved') complaint.resolvedAt = Date.now();

    complaint.auditTrail.push({
      action:             'STATUS_CHANGED',
      performedBy:        req.user._id,
      performedByDisplay: req.user.fullName,
      note:               note || `Status changed to ${status}`,
    });

    await complaint.save();

    await notifyUser(
      complaint.submittedBy,
      'STATUS_CHANGED',
      `Your grievance "${complaint.title}" status is now: ${status}.`,
      complaint._id
    );

    // Live progress bar update pushed directly to the employee's socket room
    try { getIO().to(complaint.submittedBy.toString()).emit('ticket_update', { complaintId: complaint._id, status }); } catch (_) {}

    // On resolution, solicit employee feedback via notification
    if (status === 'Resolved') {
      await notifyUser(complaint.submittedBy, 'FEEDBACK_REQUESTED',
        `Your grievance has been resolved. Please share your feedback.`, complaint._id);
    }

    res.status(200).json({ success: true, message: 'Status updated.', data: { complaint } });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/complaints/:id/transfer — Inter-departmental transfer with mandatory reason logging */
exports.transferComplaint = async (req, res, next) => {
  try {
    const { toDepartment, reason } = req.body;

    if (!reason) return res.status(400).json({ success: false, message: 'Transfer reason is required.' });

    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ success: false, message: 'Complaint not found.' });

    const fromDepartment = complaint.assignedDepartment;

    complaint.transferHistory.push({ fromDepartment, toDepartment, transferredBy: req.user._id, reason });
    complaint.auditTrail.push({
      action:             'TRANSFERRED',
      performedBy:        req.user._id,
      performedByDisplay: req.user.fullName,
      note:               `Transferred from ${fromDepartment} to ${toDepartment}. Reason: ${reason}`,
    });
    complaint.assignedDepartment = toDepartment;
    complaint.lastActionAt = Date.now();

    await complaint.save();

    await notifyUser(
      complaint.submittedBy,
      'TICKET_TRANSFERRED',
      `Your grievance "${complaint.title}" has been transferred to ${toDepartment}.`,
      complaint._id
    );

    const deptAdmins = await User.find({ role: 'Department Admin', department: toDepartment, accountStatus: 'Active' });
    for (const admin of deptAdmins) {
      await notifyUser(admin._id, 'NEW_TICKET',
        `Ticket "${complaint.title}" transferred to your department from ${fromDepartment}.`, complaint._id);
    }

    liveUpdateDept(toDepartment, 'new_ticket', { complaintId: complaint._id, title: complaint.title });

    res.status(200).json({ success: true, message: 'Ticket transferred successfully.', data: { complaint } });
  } catch (err) {
    next(err);
  }
};

/** POST /api/complaints/:id/feedback — Employee submits resolution satisfaction rating */
exports.submitFeedback = async (req, res, next) => {
  try {
    const { rating, comments } = req.body;
    const complaint = await Complaint.findById(req.params.id);

    if (!complaint) return res.status(404).json({ success: false, message: 'Complaint not found.' });
    if (complaint.status !== 'Resolved') {
      return res.status(400).json({ success: false, message: 'Feedback can only be submitted for resolved grievances.' });
    }
    if (complaint.submittedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Only the complainant can submit feedback.' });
    }

    complaint.feedback = { rating, comments };
    complaint.auditTrail.push({
      action:             'FEEDBACK_GIVEN',
      performedBy:        req.user._id,
      // Private complainants retain their hash alias in the audit trail
      performedByDisplay: complaint.isPrivate ? complaint.hashId : req.user.fullName,
      note:               `Rated ${rating}/5. "${comments}"`,
    });

    await complaint.save();

    res.status(200).json({ success: true, message: 'Feedback submitted successfully.', data: { complaint } });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/complaints/:id/reveal-identity
 * Super Admin reveals the true identity behind a whistleblower complaint.
 * Reveal is permanently logged in identityRevealLog with mandatory justification —
 * this audit entry is immutable and cannot be deleted.
 */
exports.revealIdentity = async (req, res, next) => {
  try {
    const { justification } = req.body;

    if (!justification) {
      return res.status(400).json({ success: false, message: 'Formal justification is required to reveal identity.' });
    }

    const complaint = await Complaint.findById(req.params.id).populate('submittedBy', 'fullName employeeId department bpsGrade email');
    if (!complaint) return res.status(404).json({ success: false, message: 'Complaint not found.' });
    if (!complaint.isPrivate) {
      return res.status(400).json({ success: false, message: 'This complaint is not private.' });
    }

    complaint.identityRevealLog.push({ revealedBy: req.user._id, justification });
    complaint.auditTrail.push({
      action:             'IDENTITY_REVEALED',
      performedBy:        req.user._id,
      performedByDisplay: req.user.fullName,
      note:               `Identity revealed by Super Admin. Justification: ${justification}`,
    });

    await complaint.save();

    res.status(200).json({
      success: true,
      message: 'Identity revealed. This action has been permanently logged.',
      data: { employee: complaint.submittedBy },
    });
  } catch (err) {
    next(err);
  }
};

/** POST /api/complaints/:id/comments — Append a comment to the audit timeline */
exports.addComment = async (req, res, next) => {
  try {
    const { comment } = req.body;
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ success: false, message: 'Complaint not found.' });

    const entry = {
      action:             'COMMENT_ADDED',
      performedBy:        req.user._id,
      // Whistleblower employees retain their hash alias in comments
      performedByDisplay: complaint.isPrivate && req.user.role === 'Employee'
        ? complaint.hashId : req.user.fullName,
      note:               comment,
    };

    complaint.auditTrail.push(entry);
    complaint.lastActionAt = Date.now();
    await complaint.save();

    // Push comment to both the employee's room and the department room simultaneously
    try {
      getIO().to(complaint.submittedBy.toString()).emit('comment_added', { complaintId: complaint._id, entry });
      liveUpdateDept(complaint.assignedDepartment, 'comment_added', { complaintId: complaint._id, entry });
    } catch (_) {}

    res.status(201).json({ success: true, message: 'Comment added.', data: { entry } });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/complaints/:id/escalate
 * Super Admin escalation for stagnant tickets.
 *
 * Execution sequence:
 *   1. Validate: complaint must exist and not already be Resolved/Closed.
 *   2. Require a justification note — escalation without reasoning is rejected.
 *   3. Append an immutable ESCALATED audit entry (timestamp auto-set by Mongoose).
 *   4. Create persistent Notification documents for each active dept admin (survive page reload).
 *   5. Broadcast 'escalationAlert' to the dept room so all connected admins receive
 *      the live flash instantly — no manual refresh required.
 *   6. Push individual 'notification' events per admin so bell badges increment live.
 */
exports.escalateComplaint = async (req, res, next) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found.' });
    }

    if (['Resolved', 'Closed'].includes(complaint.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot escalate a ticket that is already ${complaint.status}.`,
      });
    }

    const { reason } = req.body;
    if (!reason || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Escalation justification is required. Please state the reason for flagging this ticket.',
      });
    }

    const justification = reason.trim();
    const escalationNote =
      `Super Admin Escalation: ${justification} ` +
      `[Flagged by ${req.user.fullName} — Ticket #${complaint.ticketNumber}]`;

    complaint.auditTrail.push({
      action:             'ESCALATED',
      performedBy:        req.user._id,
      performedByDisplay: req.user.fullName,
      note:               escalationNote,
    });
    complaint.lastActionAt = Date.now();
    await complaint.save();

    const deptAdmins = await User.find({
      role:          'Department Admin',
      department:    complaint.assignedDepartment,
      accountStatus: 'Active',
    }).select('_id fullName');

    const alertMessage =
      `⚠️ Super Admin has flagged Ticket #${complaint.ticketNumber} due to administrative ` +
      `inactivity. Immediate proceeding required. Reason: "${justification}"`;

    const notifications = await Promise.all(
      deptAdmins.map((admin) =>
        Notification.create({
          recipient: admin._id,
          type:      'ESCALATED',
          message:   alertMessage,
          complaint: complaint._id,
        })
      )
    );

    const escalationPayload = {
      type:          'escalationAlert',
      complaintId:   complaint._id.toString(),
      ticketNumber:  complaint.ticketNumber,
      department:    complaint.assignedDepartment,
      status:        complaint.status,
      escalatedBy:   req.user.fullName,
      escalatedById: req.user._id.toString(),
      justification,
      timestamp:     new Date().toISOString(),
      auditEntry:    complaint.auditTrail[complaint.auditTrail.length - 1],
      notifications: notifications.map((n) => n._id),
    };

    // Broadcast to department room — hits all connected dept admins simultaneously
    liveUpdateDept(complaint.assignedDepartment, 'escalationAlert', escalationPayload);

    // Individual per-admin notification events so bell badges increment on any page
    for (let i = 0; i < deptAdmins.length; i++) {
      try {
        getIO()
          .to(deptAdmins[i]._id.toString())
          .emit('notification', notifications[i]);
      } catch (_) {}
    }

    // Inform submitting employee their ticket is being actively addressed
    try {
      getIO()
        .to(complaint.submittedBy.toString())
        .emit('ticket_update', { complaintId: complaint._id, status: complaint.status });
    } catch (_) {}

    return res.status(200).json({
      success: true,
      message: `Ticket escalated. ${deptAdmins.length} department admin(s) alerted in real-time.`,
      data: {
        notifiedAdmins: deptAdmins.map((a) => a.fullName),
        auditEntry:     complaint.auditTrail[complaint.auditTrail.length - 1],
        escalationPayload,
      },
    });
  } catch (err) {
    next(err);
  }
};
