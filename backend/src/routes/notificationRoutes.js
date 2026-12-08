const express = require('express');
const { authenticate, requireRole } = require('../middlewares/auth');
const notificationController = require('../controllers/notificationController');

const router = express.Router();

router.use(authenticate, requireRole('user', 'admin'));
router.get('/', notificationController.listNotifications);
router.patch('/read-all', notificationController.markAllNotificationsRead);
router.patch('/:id/read', notificationController.markNotificationRead);

module.exports = router;
