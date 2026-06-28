const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const { protect } = require('../middleware/auth.middleware');
const upload = require('../middleware/upload.middleware');

router.use(protect);

// SRS-14: View own profile
router.get('/me', userController.getMe);

// SRS-15, SRS-17: Update non-sensitive fields (profile picture + contact)
router.patch('/me', upload.single('profilePicture'), userController.updateMe);

module.exports = router;
