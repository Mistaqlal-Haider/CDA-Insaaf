const { Complaint } = require('../models/Complaint.model');

/** GET /api/reports/monthly — Monthly grievance volume summary with category and status breakdowns */
exports.getMonthlyReport = async (req, res, next) => {
  try {
    const { year, month, category } = req.query;
    const y = parseInt(year) || new Date().getFullYear();
    const m = parseInt(month) - 1 || new Date().getMonth(); // JS Date months are 0-indexed

    const start = new Date(y, m, 1);
    const end   = new Date(y, m + 1, 0, 23, 59, 59);

    const matchFilter = { createdAt: { $gte: start, $lte: end }, isDeleted: false };
    if (category) matchFilter.category = category;

    const [summary] = await Complaint.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: null,
          totalReceived: { $sum: 1 },
          active:     { $sum: { $cond: [{ $in: ['$status', ['Pending', 'Under Review', 'In-Progress']] }, 1, 0] } },
          resolved:   { $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] } },
        },
      },
    ]);

    const byCategory = await Complaint.aggregate([
      { $match: matchFilter },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    const byStatus = await Complaint.aggregate([
      { $match: matchFilter },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    res.status(200).json({
      success: true,
      data: {
        period: { year: y, month: m + 1 },
        summary: summary || { totalReceived: 0, active: 0, resolved: 0 },
        byCategory,
        byStatus,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/reports/department-performance
 * Computes per-department resolution velocity and average idle time via MongoDB aggregation.
 * avgResolutionDays: computed as (resolvedAt - createdAt) in days; null for unresolved tickets.
 * avgIdleTimeHours: current time minus lastActionAt, averaged across all tickets in the group.
 */
exports.getDepartmentPerformanceReport = async (req, res, next) => {
  try {
    const performance = await Complaint.aggregate([
      { $match: { isDeleted: false } },
      {
        $group: {
          _id: '$assignedDepartment',
          totalTickets:    { $sum: 1 },
          resolvedTickets: { $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] } },
          avgResolutionDays: {
            $avg: {
              $cond: [
                { $and: [{ $ne: ['$resolvedAt', null] }, { $ne: ['$createdAt', null] }] },
                { $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 1000 * 60 * 60 * 24] },
                null,
              ],
            },
          },
          avgIdleTimeHours: {
            $avg: {
              $divide: [{ $subtract: [new Date(), '$lastActionAt'] }, 1000 * 60 * 60],
            },
          },
        },
      },
      {
        $project: {
          department:         '$_id',
          totalTickets:       1,
          resolvedTickets:    1,
          pendingTickets:     { $subtract: ['$totalTickets', '$resolvedTickets'] },
          avgResolutionDays:  { $round: ['$avgResolutionDays', 2] },
          avgIdleTimeHours:   { $round: ['$avgIdleTimeHours', 2] },
          _id: 0,
        },
      },
      { $sort: { avgResolutionDays: 1 } }, // Best-performing departments (fastest resolution) appear first
    ]);

    res.status(200).json({ success: true, data: { performance } });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/reports/resolution-summary/:complaintId
 * Generates a print-ready closure summary for resolved/closed complaints.
 * If the complaint is private, the submitter field returns only the hash alias —
 * the real employee identity is never exposed in the summary payload.
 */
exports.getResolutionSummary = async (req, res, next) => {
  try {
    const complaint = await Complaint.findById(req.params.complaintId)
      .populate('submittedBy', 'fullName employeeId department bpsGrade')
      .populate('auditTrail.performedBy', 'fullName role');

    if (!complaint) return res.status(404).json({ success: false, message: 'Complaint not found.' });
    if (complaint.status !== 'Resolved' && complaint.status !== 'Closed') {
      return res.status(400).json({ success: false, message: 'Summary is only available for resolved complaints.' });
    }

    const summary = {
      ticketNumber:   complaint.ticketNumber,
      title:          complaint.title,
      description:    complaint.description,
      category:       complaint.category,
      submittedBy:    complaint.isPrivate
        ? { hashId: complaint.hashId }
        : {
            fullName:   complaint.submittedBy?.fullName,
            employeeId: complaint.submittedBy?.employeeId,
            department: complaint.submittedBy?.department,
            bpsGrade:   complaint.submittedBy?.bpsGrade,
          },
      assignedDepartment: complaint.assignedDepartment,
      submittedAt:    complaint.createdAt,
      resolvedAt:     complaint.resolvedAt,
      resolutionDays: complaint.resolutionDays, // computed virtual on the Complaint model
      resolutionSteps: complaint.auditTrail,
      transferHistory: complaint.transferHistory,
      feedback:        complaint.feedback,
    };

    res.status(200).json({ success: true, data: { summary } });
  } catch (err) {
    next(err);
  }
};
