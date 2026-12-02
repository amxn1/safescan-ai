import type { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { RegulationModel } from '../models/Regulation.js';
import { IngredientModel } from '../models/Ingredient.js';
import { EvidenceModel } from '../models/Evidence.js';
import { adminRegulationSchema } from '../validators/schemas.js';

export async function getAdminOverview(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const [
      totalRules,
      pendingReviews,
      totalIngredients,
      totalEvidence,
      recentRules,
    ] = await Promise.all([
      RegulationModel.countDocuments({}),
      RegulationModel.countDocuments({ curatorStatus: 'needs_verification' }),
      IngredientModel.countDocuments({}),
      EvidenceModel.countDocuments({}),
      RegulationModel.find({}).sort({ updatedAt: -1 }).limit(50).lean(),
    ]);

    res.json({
      stats: {
        totalRules,
        pendingReviews,
        totalIngredients,
        totalEvidence,
      },
      regulations: recentRules,
    });
  } catch (err) {
    next(err);
  }
}

export async function createRegulation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = adminRegulationSchema.parse(req.body);
    const today = new Date().toISOString().split('T')[0];

    const rule = await RegulationModel.create({
      ruleId: `reg-${data.jurisdiction.toLowerCase()}-${data.ingredientId.toLowerCase()}-${Date.now()}`,
      ingredientId: data.ingredientId.toLowerCase(),
      ingredientName: data.ingredientName,
      aliases: data.aliases,
      jurisdiction: data.jurisdiction,
      category: data.category,
      maximumValue: data.maximumValue,
      unit: data.unit,
      conditions: data.conditions,
      prohibitionStatus: data.prohibitionStatus,
      regulationName: data.regulationName,
      source: data.source,
      sourceUrl: data.sourceUrl,
      effectiveFrom: data.effectiveFrom,
      reviewDate: data.reviewDate,
      lastVerified: data.lastVerified || today,
      curatorStatus: data.curatorStatus,
      version: data.version,
      isActive: data.isActive,
      isDemoRule: data.isDemoRule,
    });

    res.status(201).json({ regulation: rule });
  } catch (err) {
    next(err);
  }
}

export async function updateRegulation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id || '');
    const data = adminRegulationSchema.partial().parse(req.body);

    const query = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { ruleId: id };
    const updated = await RegulationModel.findOneAndUpdate(
      query,
      {
        $set: {
          ...data,
          lastVerified: data.lastVerified || new Date().toISOString().split('T')[0],
        },
      },
      { new: true }
    );

    if (!updated) {
      res.status(404).json({ error: 'Regulatory rule not found.' });
      return;
    }

    res.json({ regulation: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteRegulation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id || '');
    const query = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { ruleId: id };
    const deleted = await RegulationModel.findOneAndDelete(query);
    if (!deleted) {
      res.status(404).json({ error: 'Regulatory rule not found.' });
      return;
    }
    res.json({ message: 'Regulatory rule deleted.', id });
  } catch (err) {
    next(err);
  }
}
