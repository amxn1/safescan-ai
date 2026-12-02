import { Router } from 'express';
import {
  getIngredientByIdentifier,
  listIngredients,
  runResearchHandler,
  searchRegulations,
} from '../controllers/referenceController.js';

const router = Router();

router.get('/ingredients', listIngredients);
router.get('/ingredients/:identifier', getIngredientByIdentifier);
router.get('/regulations/search', searchRegulations);
router.post('/research', runResearchHandler);

export default router;
