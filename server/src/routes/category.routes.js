const express = require('express');
const router  = express.Router();
const categoryController = require('../controllers/category.controller');
const { protect } = require('../middleware/auth.middleware');

// All authenticated users need categories (Employee submit form)
router.get('/', protect, categoryController.getCategories);

module.exports = router;
