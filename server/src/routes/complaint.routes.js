const express = require('express');
const router = express.Router();
const complaintController = require('../controllers/complaint.controller');
const { protect, restrictTo } = require('../middleware/auth.middleware');
const upload = require('../middleware/upload.middleware');

router.use(protect);

// SRS-28 to SRS-34: Submit grievance (Employee only)
router.post('/',
  restrictTo('Employee'),
  upload.array('attachments', 5), // SRS-30: up to 5 file attachments
  complaintController.submitComplaint
);

// SRS-33, SRS-34, SRS-39: List complaints (role-filtered)
router.get('/', complaintController.getComplaints);

// SRS-70: Single complaint with full timeline history
router.get('/:id', complaintController.getComplaint);

// SRS-51, SRS-60–63: Status update (Dept Admin or Super Admin)
router.patch('/:id/status',
  restrictTo('Department Admin', 'Super Admin'),
  complaintController.updateStatus
);

// SRS-35, SRS-36, SRS-37: Transfer (Dept Admin or Super Admin)
router.patch('/:id/transfer',
  restrictTo('Department Admin', 'Super Admin'),
  complaintController.transferComplaint
);

// SRS-48, SRS-49, SRS-50: Identity reveal (Super Admin only)
router.post('/:id/reveal-identity',
  restrictTo('Super Admin'),
  complaintController.revealIdentity
);

// Super Admin Escalation — flags ticket, fires socket alert to dept head
router.post('/:id/escalate',
  restrictTo('Super Admin'),
  complaintController.escalateComplaint
);

// SRS-66, SRS-67: Feedback (Employee only, after resolution)
router.post('/:id/feedback',
  restrictTo('Employee'),
  complaintController.submitFeedback
);

// SRS-56: Add comment (all authorized roles)
router.post('/:id/comments', complaintController.addComment);

module.exports = router;
