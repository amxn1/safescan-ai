import { Router } from 'express';
import {
  analyzeProductHandler,
  extractLabelHandler,
  getProductByBarcode,
  getProductHistoryHandler,
  searchProductsHandler,
} from '../controllers/productController.js';
import { optionalAuth } from '../middleware/authMiddleware.js';
import { handleLabelImageUpload } from '../middleware/uploadMiddleware.js';

const router = Router();

router.post('/search', searchProductsHandler);
router.post('/extract', handleLabelImageUpload, extractLabelHandler);
router.post('/analyze', optionalAuth, analyzeProductHandler);
router.get('/:id/history', getProductHistoryHandler);
router.get('/:barcode', getProductByBarcode);

export default router;
