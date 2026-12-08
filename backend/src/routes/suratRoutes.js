const express = require('express');
const suratController = require('../controllers/suratController');
const { authenticate, requireRole } = require('../middlewares/auth');
const { uploadSuratLampiran } = require('../middlewares/upload');

const router = express.Router();

router.get('/types', authenticate, requireRole('user', 'admin'), suratController.listServiceTypes);
router.get('/', authenticate, requireRole('user', 'admin'), suratController.listUserSurat);
router.post('/', authenticate, requireRole('user', 'admin'), uploadSuratLampiran.array('lampiran', 10), suratController.createSurat);
router.get('/:id', authenticate, requireRole('user', 'admin'), suratController.getSuratDetail);
router.put('/:id', authenticate, requireRole('user', 'admin'), uploadSuratLampiran.array('lampiran', 10), suratController.updateSuratByUser);
router.get('/:id/files/:kind(lampiran|document)', authenticate, requireRole('user', 'admin'), suratController.downloadSuratFile);

module.exports = router;

