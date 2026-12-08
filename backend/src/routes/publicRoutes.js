const express = require('express');
const villageController = require('../controllers/villageController');

const router = express.Router();

router.get('/gallery', villageController.listGallery);

module.exports = router;

