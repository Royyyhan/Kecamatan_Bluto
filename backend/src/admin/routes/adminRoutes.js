const express = require('express');
const { authenticate, requireRole } = require('../../middlewares/auth');
const {
  uploadSuratHasil,
} = require('../../middlewares/upload');

const dashboardController = require('../controllers/dashboardController');
const suratController = require('../../controllers/suratController');
const emergencyController = require('../../controllers/emergencyController');
const complaintController = require('../../controllers/complaintController');

const router = express.Router();

// Seluruh route /api/admin/* wajib login dan memiliki role admin
router.use(authenticate, requireRole('admin'));

// Dashboard
router.get('/dashboard', dashboardController.getAdminDashboard);
router.get('/reports', dashboardController.exportAdminReport);

// Manajemen E-Surat
router.get('/surat', suratController.adminListSurat);
router.patch('/surat/:id/status', suratController.adminUpdateSuratStatus);
router.get('/surat/:id/draft-pdf', suratController.adminDownloadGeneratedSuratDraft);
router.post('/surat/:id/document', uploadSuratHasil.array('document', 10), suratController.adminUploadSuratDocument);

// Manajemen Emergency
router.get('/emergency', emergencyController.adminListEmergency);
router.patch('/emergency/:id/status', emergencyController.adminUpdateEmergencyStatus);

// Manajemen Pengaduan
router.get('/complaints', complaintController.adminListComplaints);
router.patch('/complaints/:id/status', complaintController.adminUpdateComplaintStatus);

module.exports = router;

