import type { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { ProductModel } from '../models/Product.js';
import { AnalysisModel } from '../models/Analysis.js';
import { ScanHistoryModel } from '../models/ScanHistory.js';
import { ProductSnapshotModel } from '../models/ProductSnapshot.js';
import {
  lookupProductByBarcode,
  searchProducts,
} from '../services/productLookupService.js';
import { extractIngredientsFromImage } from '../services/ocrService.js';
import { normalizeIngredients } from '../services/ingredientNormalizer.js';
import { evaluateRegulations } from '../services/regulatoryEngine.js';
import { calculateTrustScore } from '../services/trustScoreEngine.js';
import { buildSummaryCounts, computeTimelineDiff, determineOverallAssessment } from '../services/analysisEngine.js';
import {
  buildConditionConsiderations,
  evaluatePersonalCompatibility,
} from '../services/conditionConsiderationsService.js';
import { findViableAlternatives } from '../services/alternativesService.js';
import { generateAiExplanation } from '../services/aiExplanationService.js';
import { analyzeProductSchema, productSearchSchema } from '../validators/schemas.js';
import { sanitizeText } from '../utils/sanitize.js';

export async function getProductByBarcode(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const barcode = String(req.params.barcode || '').trim();
    if (!barcode) {
      res.status(400).json({ error: 'Barcode parameter is required.' });
      return;
    }

    const product = await lookupProductByBarcode(barcode);
    if (!product) {
      res.status(404).json({
        error:
          'Product not found. Try manual search, upload an ingredient label image, or enter ingredients manually.',
        barcode,
      });
      return;
    }

    res.json({ product });
  } catch (err) {
    next(err);
  }
}

export async function searchProductsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { query } = productSearchSchema.parse(req.body);
    const products = await searchProducts(query);
    res.json({ products });
  } catch (err) {
    next(err);
  }
}

export async function extractLabelHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'Image file is required.' });
      return;
    }
    const extraction = await extractIngredientsFromImage(req.file.buffer);
    res.json(extraction);
  } catch (err) {
    next(err);
  }
}

export async function analyzeProductHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const payload = analyzeProductSchema.parse(req.body);
    const userId = req.user?.userId ? new mongoose.Types.ObjectId(req.user.userId) : null;

    const cleanName = sanitizeText(payload.productName, 200);
    const cleanBrand = sanitizeText(payload.brand, 120);
    const cleanBarcode = payload.barcode ? sanitizeText(payload.barcode, 64) : undefined;
    const rawIngredientNames = payload.ingredients.map((i) => sanitizeText(i.rawName, 200));

    // Find or create Product record for persistent timeline tracking
    let productDoc = null;
    if (payload.productId && mongoose.Types.ObjectId.isValid(payload.productId)) {
      productDoc = await ProductModel.findById(payload.productId);
    }
    if (!productDoc && cleanBarcode) {
      productDoc = await ProductModel.findOne({ barcode: cleanBarcode });
    }
    if (!productDoc) {
      productDoc = await ProductModel.findOne({
        name: cleanName,
        brand: cleanBrand,
      });
    }

    let completenessScore = 40;
    if (cleanName) completenessScore += 15;
    if (cleanBrand && cleanBrand !== 'Unknown Brand') completenessScore += 15;
    if (cleanBarcode) completenessScore += 15;
    if (rawIngredientNames.length > 0) completenessScore += 15;
    completenessScore = Math.min(100, completenessScore);

    if (!productDoc) {
      productDoc = await ProductModel.create({
        barcode: cleanBarcode,
        name: cleanName,
        brand: cleanBrand,
        category: payload.category,
        description: payload.description ? sanitizeText(payload.description, 1000) : undefined,
        manufacturer: payload.manufacturer,
        image: payload.image || '',
        ingredients: rawIngredientNames,
        rawIngredientsText: rawIngredientNames.join(', '),
        source: payload.source,
        completenessScore,
      });
    } else {
      // Update latest observed ingredients
      productDoc.ingredients = rawIngredientNames;
      productDoc.rawIngredientsText = rawIngredientNames.join(', ');
      productDoc.category = payload.category;
      if (payload.description) {
        productDoc.description = sanitizeText(payload.description, 1000);
      }
      productDoc.completenessScore = Math.max(productDoc.completenessScore, completenessScore);
      await productDoc.save();
    }

    // 1. Normalize Ingredients
    const normalizedIngredients = await normalizeIngredients(payload.ingredients);

    // 2. Deterministic Regulatory Engine (EVIDENCE FIREWALL — zero AI involvement)
    const { findings, evidenceCatalog } = await evaluateRegulations(
      normalizedIngredients,
      payload.jurisdiction,
      payload.category
    );

    // 2b. Literature-documented sensitivity & condition considerations
    const conditionConsiderations = buildConditionConsiderations(
      normalizedIngredients,
      payload.category
    );

    // 2c. Personal allergy / condition screening & viable e-commerce alternatives
    const personalCompatibility = evaluatePersonalCompatibility(
      normalizedIngredients,
      payload.userConditions || [],
      payload.category
    );

    const shouldFetchAlternatives =
      (payload.userConditions || []).length > 0 &&
      (personalCompatibility?.status === 'attention_flagged' ||
        personalCompatibility?.status === 'insufficient_ingredient_data');

    const viableAlternatives = shouldFetchAlternatives
      ? await findViableAlternatives(
          productDoc.name,
          payload.category,
          payload.userConditions || []
        )
      : [];

    // 3. Trust Score Engine
    const trustScore = calculateTrustScore(
      {
        name: productDoc.name,
        brand: productDoc.brand,
        barcode: productDoc.barcode,
        manufacturer: productDoc.manufacturer,
        source: productDoc.source,
        completenessScore: productDoc.completenessScore,
      },
      normalizedIngredients,
      findings,
      evidenceCatalog
    );

    // 4. Deterministic Summary & Overall Assessment
    const summaryCounts = buildSummaryCounts(findings);
    const overallAssessment = determineOverallAssessment(summaryCounts);

    // Collect deduplicated unknowns
    const unknownsSet = new Set<string>();
    for (const f of findings) {
      for (const u of f.unknowns) unknownsSet.add(u);
    }
    const unknowns = Array.from(unknownsSet);

    // 5. AI Explanation Engine (isolated; explains deterministic findings only)
    const aiExplanation = await generateAiExplanation({
      productName: productDoc.name,
      brand: productDoc.brand,
      category: payload.category,
      jurisdiction: payload.jurisdiction,
      ingredients: normalizedIngredients,
      findings,
      summaryCounts,
      overallAssessment,
      trustScore,
      evidenceCatalog,
    });

    // 6. Save Analysis
    const analysis = await AnalysisModel.create({
      userId,
      productId: productDoc._id,
      productSnapshotMeta: {
        name: productDoc.name,
        brand: productDoc.brand,
        category: payload.category,
        description:
          productDoc.description ||
          payload.description ||
          `${payload.category} product by ${productDoc.brand} (${normalizedIngredients.length} listed ingredients).`,
        barcode: productDoc.barcode,
        image: productDoc.image,
        manufacturer: productDoc.manufacturer,
        source: productDoc.source,
        completenessScore: productDoc.completenessScore,
      },
      jurisdiction: payload.jurisdiction,
      ingredients: normalizedIngredients,
      regulatoryFindings: findings,
      conditionConsiderations,
      personalCompatibility,
      viableAlternatives,
      evidence: evidenceCatalog,
      trustScore,
      summaryCounts,
      overallAssessment,
      aiExplanation,
      unknowns,
    });

    // 7. Compute Timeline Snapshot & Diff vs Previous Snapshot
    const previousSnapshot = await ProductSnapshotModel.findOne({
      productId: productDoc._id,
    })
      .sort({ createdAt: -1 })
      .exec();

    const currentSnapshotPayload = {
      productName: productDoc.name,
      brand: productDoc.brand,
      category: payload.category,
      ingredients: normalizedIngredients.map((i) => i.normalizedName),
      regulatoryStatuses: findings.map((f) => ({
        ingredient: f.normalizedName,
        status: f.status,
      })),
      evidenceUrls: evidenceCatalog.map((e) => e.url),
      trustScore: trustScore.overall,
    };

    const changesFromPrevious = computeTimelineDiff(
      previousSnapshot,
      currentSnapshotPayload
    );

    await ProductSnapshotModel.create({
      productId: productDoc._id,
      analysisId: analysis._id,
      userId,
      jurisdiction: payload.jurisdiction,
      productName: productDoc.name,
      brand: productDoc.brand,
      category: payload.category,
      ingredients: currentSnapshotPayload.ingredients,
      regulatoryStatuses: currentSnapshotPayload.regulatoryStatuses,
      evidenceUrls: currentSnapshotPayload.evidenceUrls,
      trustScore: trustScore.overall,
      analysisStatus: overallAssessment,
      changesFromPrevious,
    });

    // 8. Save ScanHistory record
    await ScanHistoryModel.create({
      userId,
      productId: productDoc._id,
      analysisId: analysis._id,
      productName: productDoc.name,
      brand: productDoc.brand,
      category: payload.category,
      barcode: productDoc.barcode,
      trustScore: trustScore.overall,
      analysisStatus: overallAssessment,
    });

    res.status(201).json({
      analysis,
      timelineChanges: changesFromPrevious,
    });
  } catch (err) {
    next(err);
  }
}

export async function getProductHistoryHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const productId = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(productId)) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const snapshots = await ProductSnapshotModel.find({ productId })
      .sort({ createdAt: 1 })
      .lean();
    res.json({ productId, snapshots });
  } catch (err) {
    next(err);
  }
}
