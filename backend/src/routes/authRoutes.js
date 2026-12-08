const express = require('express');
const authController = require('../controllers/authController');
const { authenticate } = require('../middlewares/auth');
const { loginRateLimiter, registerRateLimiter } = require('../middlewares/rateLimiter');

const router = express.Router();

router.post('/register', registerRateLimiter, authController.register);
router.post('/login', loginRateLimiter, authController.login);
router.get('/me', authenticate, authController.me);
router.post('/logout', authController.logout);

module.exports = router;

