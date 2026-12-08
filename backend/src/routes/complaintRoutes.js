const express = require('express');
const complaintController = require('../controllers/complaintController');
const { authenticate, requireRole } = require('../middlewares/auth');

const router = express.Router();

router.get('/', authenticate, requireRole('user', 'admin'), complaintController.listUserComplaints);
router.post('/', authenticate, requireRole('user', 'admin'), complaintController.createComplaint);
router.get('/:id', authenticate, requireRole('user', 'admin'), complaintController.getComplaintDetail);

module.exports = router;

