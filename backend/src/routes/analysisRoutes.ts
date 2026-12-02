import { Router } from 'express';
import {
  deleteAnalysis,
  generateReportHandler,
  getAnalysisById,
  getTimelineByProductId,
  listAnalyses,
  listReports,
} from '../controllers/analysisController.js';
import { optionalAuth, requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/analyses', requireAuth, listAnalyses);
router.get('/analyses/:id', optionalAuth, getAnalysisById);
router.delete('/analyses/:id', requireAuth, deleteAnalysis);
router.get('/timeline/:productId', getTimelineByProductId);
router.post('/reports/generate', optionalAuth, generateReportHandler);
router.get('/reports', requireAuth, listReports);

export default router;
