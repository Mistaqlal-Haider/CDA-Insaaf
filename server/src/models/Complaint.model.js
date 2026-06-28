const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');

/**
 * Complaint (Grievance/Ticket) Model — CDA-Insaaf
 *
 * Covers Modules 2–5 of the SRS:
 *  - Module 2: Automated Smart Routing Management  (SRS-28 to SRS-39)
 *  - Module 3: Pseudonymized Identity Masking      (SRS-40 to SRS-50)
 *  - Module 4: Real-time Status Synchronization    (SRS-51 to SRS-59)
 *  - Module 5: Resolution Timeline Management      (SRS-60 to SRS-71)
 */

// ─── Sub-Schema: Audit Trail Entry ───────────────────────────────────────────
// SRS-63, SRS-64, SRS-71: Every action is timestamped, immutable, and attributed
const auditEntrySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
      enum: [
        'SUBMITTED',        // SRS-28: Grievance filed by employee
        'STATUS_CHANGED',   // SRS-63: Dept admin updated ticket status
        'TRANSFERRED',      // SRS-35, SRS-36: Ticket moved to another dept
        'COMMENT_ADDED',    // SRS-56: Comment posted on ticket
        'IDENTITY_REVEALED',// SRS-50: Super Admin revealed whistleblower identity
        'FEEDBACK_GIVEN',   // SRS-66: Employee submitted resolution feedback
        'ESCALATED',        // Super Admin flagged ticket due to administrative inactivity
      ],
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // SRS-71: Shows name or Hash ID of the officer who acted
    performedByDisplay: {
      type: String, // Real name OR Hash ID depending on context
      required: true,
    },
    note: {
      type: String, // Reason for transfer, status change notes, etc.
      default: '',
    },
    // SRS-64: Timestamps are immutable — stored, never editable
    timestamp: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  { _id: true }
);

// ─── Sub-Schema: Resolution Feedback ─────────────────────────────────────────
// SRS-66, SRS-67, SRS-68
const feedbackSchema = new mongoose.Schema(
  {
    rating: {
      type: Number,
      min: [1, 'Rating must be between 1 and 5'],
      max: [5, 'Rating must be between 1 and 5'],
      required: true,
    },
    comments: {
      type: String,
      trim: true,
      default: '',
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

// ─── Sub-Schema: Transfer Record ─────────────────────────────────────────────
// SRS-35, SRS-36, SRS-37
const transferRecordSchema = new mongoose.Schema(
  {
    fromDepartment: { type: String, required: true },
    toDepartment:   { type: String, required: true },
    transferredBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason:         { type: String, required: true }, // SRS-36: reason is mandatory
    transferredAt:  { type: Date, default: Date.now, immutable: true },
  },
  { _id: true }
);

// ─── Main Complaint Schema ────────────────────────────────────────────────────
const complaintSchema = new mongoose.Schema(
  {
    // ── Ticket Identity ────────────────────────────────────────────────────
    // Human-readable ticket ID (e.g., "CDA-2026-00042")
    ticketNumber: {
      type: String,
      unique: true,
      default: () => `CDA-${new Date().getFullYear()}-${uuidv4().slice(0, 8).toUpperCase()}`,
    },

    // ── Submitter (SRS-28) ─────────────────────────────────────────────────
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Complaint must be linked to a registered employee'],
    },

    // ── Pseudonymized Identity Masking (SRS-40 to SRS-45) ─────────────────
    // SRS-43, SRS-44: Toggle — if true, real identity is hidden
    isPrivate: {
      type: Boolean,
      default: false,
    },

    // SRS-40, SRS-41: Unique non-reversible Hash ID for private submissions
    hashId: {
      type: String,
      default: () => `HASH-${uuidv4().replace(/-/g, '').slice(0, 12).toUpperCase()}`,
      // This field is always generated; only exposed on dashboards when isPrivate=true
    },

    // SRS-50: Log of every time Super Admin revealed the identity
    identityRevealLog: [
      {
        revealedBy:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        justification: { type: String, required: true }, // SRS-49: formal justification required
        revealedAt:    { type: Date, default: Date.now, immutable: true },
      },
    ],

    // ── Grievance Content (SRS-28, SRS-29, SRS-30) ────────────────────────
    title: {
      type: String,
      required: [true, 'Grievance title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },

    description: {
      type: String,
      required: [true, 'Grievance description is required'],
      trim: true,
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },

    // SRS-28: Category = the department the complaint is directed at
    // Free-form string so dynamically added departments (via System Settings) are accepted
    category: {
      type: String,
      required: [true, 'Grievance category is required'],
      trim: true,
    },

    // SRS-30: File attachments (stored as paths/URLs)
    attachments: [
      {
        filename:     { type: String },
        originalName: { type: String },
        mimetype:     { type: String },
        size:         { type: Number },
        path:         { type: String },
        uploadedAt:   { type: Date, default: Date.now },
      },
    ],

    // SRS-32, SRS-33, SRS-34: Set from category (= department name)
    // Free-form so newly created departments route correctly
    assignedDepartment: {
      type: String,
      required: [true, 'Complaint must be assigned to a department'],
      trim: true,
    },

    // ── Status (SRS-60, SRS-61, SRS-62) ───────────────────────────────────
    status: {
      type: String,
      enum: {
        values: ['Pending', 'Under Review', 'In-Progress', 'Resolved', 'Closed'],
        message: '{VALUE} is not a valid complaint status',
      },
      default: 'Pending',
    },

    // ── Transfer History (SRS-35, SRS-36, SRS-37) ─────────────────────────
    transferHistory: [transferRecordSchema],

    // ── Immutable Audit Trail (SRS-63, SRS-64, SRS-65, SRS-69, SRS-70) ───
    // Every action recorded with actor, timestamp, and note — never deletable
    auditTrail: [auditEntrySchema],

    // ── Resolution Feedback (SRS-66, SRS-67, SRS-68) ──────────────────────
    feedback: {
      type: feedbackSchema,
      default: null,
    },

    // ── Idle Time Tracking (SRS-65) ───────────────────────────────────────
    // Timestamp of the last status change — used to calculate idle time per desk
    lastActionAt: {
      type: Date,
      default: Date.now,
    },

    // ── Resolution (SRS-79) ───────────────────────────────────────────────
    resolvedAt: {
      type: Date,
      default: null,
    },

    // ── SRS-31: Immutability flag ─────────────────────────────────────────
    // Grievances cannot be deleted or tampered with — soft flag for safeguard
    isDeleted: {
      type: Boolean,
      default: false,
      // Not exposed in normal queries; used only for hard audit
    },
  },
  {
    timestamps: true, // createdAt = submission time
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ─── Indexes ──────────────────────────────────────────────────────────────────
complaintSchema.index({ submittedBy: 1 });
complaintSchema.index({ assignedDepartment: 1, status: 1 });
complaintSchema.index({ category: 1 });
complaintSchema.index({ ticketNumber: 1 });
complaintSchema.index({ isPrivate: 1 });
complaintSchema.index({ status: 1, createdAt: -1 }); // For reports (SRS-72)

// ─── Smart Routing Map (SRS-32) ───────────────────────────────────────────────
// Maps grievance category → responsible department
const ROUTING_MAP = {
  Salary:     'Finance',
  Facility:   'Engineering',
  Misconduct: 'HR',
  HR:         'HR',
  IT:         'IT',
  Legal:      'Legal',
  Other:      'Administration',
};

/**
 * Pre-save: Auto-assign department based on category if not manually set.
 * Implements SRS-32 smart routing logic.
 */
complaintSchema.pre('save', function (next) {
  if (this.isNew && !this.assignedDepartment && this.category) {
    this.assignedDepartment = ROUTING_MAP[this.category] || 'Administration';
  }
  next();
});

// ─── Virtuals ─────────────────────────────────────────────────────────────────
/**
 * SRS-65: Calculate idle time in hours since last action.
 */
complaintSchema.virtual('idleTimeHours').get(function () {
  if (!this.lastActionAt) return 0;
  return ((Date.now() - this.lastActionAt.getTime()) / (1000 * 60 * 60)).toFixed(2);
});

/**
 * SRS-62: Color code for UI progress bar.
 */
complaintSchema.virtual('statusColor').get(function () {
  const map = {
    Pending:      'red',
    'Under Review': 'orange',
    'In-Progress': 'blue',
    Resolved:     'green',
    Closed:       'gray',
  };
  return map[this.status] || 'gray';
});

/**
 * SRS-75: Resolution velocity — days from submission to resolution.
 */
complaintSchema.virtual('resolutionDays').get(function () {
  if (!this.resolvedAt) return null;
  const ms = this.resolvedAt.getTime() - this.createdAt.getTime();
  return (ms / (1000 * 60 * 60 * 24)).toFixed(2);
});

// ─── Static Methods ───────────────────────────────────────────────────────────
/**
 * Get the target department for a given category. (SRS-32)
 */
complaintSchema.statics.getDepartmentForCategory = function (category) {
  return ROUTING_MAP[category] || 'Administration';
};

const Complaint = mongoose.model('Complaint', complaintSchema);

module.exports = { Complaint, ROUTING_MAP };
