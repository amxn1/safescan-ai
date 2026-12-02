import { Router } from 'express';
import {
  createRegulation,
  deleteRegulation,
  getAdminOverview,
  updateRegulation,
} from '../controllers/adminController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth, requireRole('admin'));

router.get('/overview', getAdminOverview);
router.post('/regulations', createRegulation);
router.put('/regulations/:id', updateRegulation);
router.delete('/regulations/:id', deleteRegulation);

export default router;
