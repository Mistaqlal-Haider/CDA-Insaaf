const mongoose = require('mongoose');

/**
 * Notification Model — CDA-Insaaf
 * Module 4: Real-time Status Synchronization (SRS-51 to SRS-59)
 */
const notificationSchema = new mongoose.Schema(
  {
    // SRS-51, SRS-52: Recipient of the notification
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },

    // Target department pipeline stream (if recipient is null)
    department: {
      type: String,
      default: null,
    },

    // Type of event that triggered the notification
    type: {
      type: String,
      required: true,
      enum: [
        'NEW_TICKET',        // SRS-52: Dept admin notified of new ticket
        'STATUS_CHANGED',    // SRS-51: Employee notified of status change
        'TICKET_TRANSFERRED',// SRS-37: Employee notified of transfer
        'COMMENT_ADDED',     // SRS-56: New comment on ticket
        'IDENTITY_REVEALED', // SRS-50: Identity reveal log
        'ACCOUNT_APPROVED',  // SRS-8: Account activated
        'ACCOUNT_REJECTED',  // SRS-9: Registration disapproved
        'FEEDBACK_REQUESTED',// SRS-66: Prompt to give feedback
        'ESCALATED',         // Super Admin flagged ticket — high-priority dept head alert
      ],
    },

    // Human-readable message
    message: {
      type: String,
      required: true,
    },

    // Reference to the related complaint
    complaint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Complaint',
      default: null,
    },

    // SRS-58: Read/Unread state
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true, // SRS-57: chronological notification history
  }
);

notificationSchema.index({ recipient: 1, isRead: 1 });
notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ department: 1, createdAt: -1 });

const Notification = mongoose.model('Notification', notificationSchema);

module.exports = Notification;
