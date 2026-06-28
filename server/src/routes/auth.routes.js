const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { protect } = require('../middleware/auth.middleware');

// Public routes
router.post('/register',        authController.register);
router.post('/login',           authController.login);
router.post('/forgot-password', authController.forgotPassword);
router.patch('/reset-password/:token', authController.resetPassword);

// Protected routes
router.use(protect);
router.post('/logout',          authController.logout);
router.patch('/change-password', authController.changePassword);

module.exports = router;
