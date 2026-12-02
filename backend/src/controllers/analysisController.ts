import type { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { AnalysisModel } from '../models/Analysis.js';
import { ProductSnapshotModel } from '../models/ProductSnapshot.js';
import { ReportModel } from '../models/Report.js';
import { generateReportSchema } from '../validators/schemas.js';
import { generateNeutralReportContent } from '../services/reportService.js';
import { sanitizeText } from '../utils/sanitize.js';

export async function listAnalyses(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const filter =
      req.user.role === 'admin'
        ? {}
        : { userId: new mongoose.Types.ObjectId(req.user.userId) };

    const analyses = await AnalysisModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    res.json({ analyses });
  } catch (err) {
    next(err);
  }
}

export async function getAnalysisById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Invalid analysis ID.' });
      return;
    }

    const analysis = await AnalysisModel.findById(id).lean();
    if (!analysis) {
      res.status(404).json({ error: 'Analysis not found.' });
      return;
    }

    // If owned by a specific user, restrict to owner or admin
    if (
      analysis.userId &&
      (!req.user ||
        (String(analysis.userId) !== req.user.userId && req.user.role !== 'admin'))
    ) {
      res.status(403).json({ error: 'You do not have permission to view this analysis.' });
      return;
    }

    const snapshots = await ProductSnapshotModel.find({
      productId: analysis.productId,
    })
      .sort({ createdAt: 1 })
      .lean();

    res.json({ analysis, timeline: snapshots });
  } catch (err) {
    next(err);
  }
}

export async function deleteAnalysis(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Invalid analysis ID.' });
      return;
    }

    const analysis = await AnalysisModel.findById(id);
    if (!analysis) {
      res.status(404).json({ error: 'Analysis not found.' });
      return;
    }

    if (
      analysis.userId &&
      String(analysis.userId) !== req.user.userId &&
      req.user.role !== 'admin'
    ) {
      res.status(403).json({ error: 'Not authorized to delete this analysis.' });
      return;
    }

    await analysis.deleteOne();
    res.json({ message: 'Analysis deleted.' });
  } catch (err) {
    next(err);
  }
}

export async function getTimelineByProductId(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const productId = String(req.params.productId || '');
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

export async function generateReportHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = generateReportSchema.parse(req.body);
    if (!mongoose.Types.ObjectId.isValid(data.analysisId)) {
      res.status(400).json({ error: 'Invalid analysis ID.' });
      return;
    }

    const analysis = await AnalysisModel.findById(data.analysisId);
    if (!analysis) {
      res.status(404).json({ error: 'Analysis not found.' });
      return;
    }

    if (
      analysis.userId &&
      (!req.user ||
        (String(analysis.userId) !== req.user.userId && req.user.role !== 'admin'))
    ) {
      res.status(403).json({ error: 'Not authorized to generate a report for this analysis.' });
      return;
    }

    const generated = generateNeutralReportContent(analysis);
    const finalContent = data.customContent
      ? sanitizeText(data.customContent, 30000)
      : generated.content;

    const report = await ReportModel.create({
      analysisId: analysis._id,
      userId: req.user?.userId ? new mongoose.Types.ObjectId(req.user.userId) : null,
      title: generated.title,
      content: finalContent,
      structuredData: generated.structuredData,
    });

    res.status(201).json({ report });
  } catch (err) {
    next(err);
  }
}

export async function listReports(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const filter =
      req.user.role === 'admin'
        ? {}
        : { userId: new mongoose.Types.ObjectId(req.user.userId) };

    const reports = await ReportModel.find(filter).sort({ createdAt: -1 }).limit(50).lean();
    res.json({ reports });
  } catch (err) {
    next(err);
  }
}
