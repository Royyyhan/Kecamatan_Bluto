const express = require('express');
const postController = require('../controllers/postController');
const { optionalAuth } = require('../middlewares/auth');

const router = express.Router();

router.get('/', postController.listPublicPosts);
router.get('/:slug', optionalAuth, postController.getPostBySlug);

module.exports = router;

