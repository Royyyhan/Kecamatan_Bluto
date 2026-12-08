const express = require('express');
const marketController = require('../controllers/marketController');
const { authenticate, optionalAuth, requireRole } = require('../middlewares/auth');
const { uploadProductImage } = require('../middlewares/upload');

const router = express.Router();

router.get('/categories', marketController.listCategories);
router.get('/my', authenticate, requireRole('user', 'admin'), marketController.listMyProducts);
router.get('/', marketController.listPublicProducts);
router.get('/:id', optionalAuth, marketController.getProductDetail);
router.post('/', authenticate, requireRole('user', 'admin'), uploadProductImage.single('foto'), marketController.createProduct);
router.put('/:id', authenticate, requireRole('user', 'admin'), uploadProductImage.single('foto'), marketController.updateProduct);
router.delete('/:id', authenticate, requireRole('user', 'admin'), marketController.deleteProduct);

module.exports = router;

