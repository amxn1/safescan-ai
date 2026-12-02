import type { Request, Response, NextFunction } from 'express';
import { IngredientModel } from '../models/Ingredient.js';
import { RegulationModel } from '../models/Regulation.js';
import { EvidenceModel } from '../models/Evidence.js';
import { researchEvidence } from '../services/researchService.js';
import { researchSchema } from '../validators/schemas.js';
import { sanitizeRegex, sanitizeText } from '../utils/sanitize.js';

export async function getIngredientByIdentifier(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawId = sanitizeText(String(req.params.identifier || ''), 120).toLowerCase();
    if (!rawId) {
      res.status(400).json({ error: 'Ingredient identifier is required.' });
      return;
    }

    const ingredient = await IngredientModel.findOne({
      $or: [
        { identifier: rawId },
        { normalizedName: new RegExp(`^${sanitizeRegex(rawId)}$`, 'i') },
        { aliases: new RegExp(`^${sanitizeRegex(rawId)}$`, 'i') },
      ],
    }).lean();

    if (!ingredient) {
      res.status(404).json({ error: 'Ingredient not found in curated database.' });
      return;
    }

    const [regulations, evidence] = await Promise.all([
      RegulationModel.find({
        ingredientId: ingredient.identifier,
        isActive: true,
      }).lean(),
      EvidenceModel.find({
        evidenceId: { $in: ingredient.sources || [] },
      }).lean(),
    ]);

    res.json({ ingredient, regulations, evidence });
  } catch (err) {
    next(err);
  }
}

export async function listIngredients(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const q = sanitizeText(String(req.query.q || ''), 100);
    const filter = q
      ? {
          $or: [
            { name: new RegExp(sanitizeRegex(q), 'i') },
            { normalizedName: new RegExp(sanitizeRegex(q), 'i') },
            { aliases: new RegExp(sanitizeRegex(q), 'i') },
            { casNumber: new RegExp(sanitizeRegex(q), 'i') },
            { insOrENumber: new RegExp(sanitizeRegex(q), 'i') },
          ],
        }
      : {};

    const ingredients = await IngredientModel.find(filter).sort({ name: 1 }).limit(100).lean();
    res.json({ ingredients });
  } catch (err) {
    next(err);
  }
}

export async function searchRegulations(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const q = sanitizeText(String(req.query.q || ''), 100);
    const jurisdiction = sanitizeText(String(req.query.jurisdiction || ''), 10);
    const category = sanitizeText(String(req.query.category || ''), 30);

    const filter: Record<string, unknown> = { isActive: true };
    if (jurisdiction) filter.jurisdiction = jurisdiction;
    if (category) filter.category = category;
    if (q) {
      const regex = new RegExp(sanitizeRegex(q), 'i');
      filter.$or = [
        { ingredientName: regex },
        { ingredientId: regex },
        { regulationName: regex },
        { source: regex },
      ];
    }

    const regulations = await RegulationModel.find(filter)
      .sort({ lastVerified: -1 })
      .limit(100)
      .lean();

    res.json({ regulations });
  } catch (err) {
    next(err);
  }
}

export async function runResearchHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { query, jurisdiction } = researchSchema.parse(req.body);
    const result = await researchEvidence(query, jurisdiction);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
