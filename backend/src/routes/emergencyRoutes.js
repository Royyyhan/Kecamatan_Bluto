const express = require('express');
const emergencyController = require('../controllers/emergencyController');
const { authenticate, requireRole } = require('../middlewares/auth');
const { uploadEmergencyImage } = require('../middlewares/upload');

const router = express.Router();

router.get('/', authenticate, requireRole('user', 'admin'), emergencyController.listUserEmergency);
router.post('/', authenticate, requireRole('user', 'admin'), uploadEmergencyImage.single('foto'), emergencyController.createEmergency);
router.get('/:id', authenticate, requireRole('user', 'admin'), emergencyController.getEmergencyDetail);
router.get('/:id/foto', authenticate, requireRole('user', 'admin'), emergencyController.getEmergencyFoto);

module.exports = router;

