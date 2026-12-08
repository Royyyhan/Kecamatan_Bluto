const express = require('express');
const userController = require('../controllers/userController');
const { authenticate, requireRole } = require('../../middlewares/auth');

const router = express.Router();

router.get('/profile', authenticate, userController.getProfile);
router.put('/profile', authenticate, userController.updateProfile);
router.put('/change-password', authenticate, userController.changePassword);

// Hanya dapat diakses admin
router.get('/', authenticate, requireRole('admin'), userController.listUsers);
router.get('/:id', authenticate, requireRole('admin'), userController.getUserDetail);

module.exports = router;

