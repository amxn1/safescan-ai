import mongoose, { Schema, Document, Types } from 'mongoose';
import type {
  AiExplanation,
  AnalysisSummaryCounts,
  ConditionConsideration,
  EvidenceSourceInput,
  Jurisdiction,
  NormalizedIngredient,
  OverallAssessment,
  PersonalCompatibilityResult,
  ProductCategory,
  RegulatoryFinding,
  TrustScoreBreakdown,
  ViableAlternative,
} from '../types/index.js';

export interface IAnalysis extends Document {
  userId?: Types.ObjectId | null;
  productId: Types.ObjectId;
  productSnapshotMeta: {
    name: string;
    brand: string;
    category: ProductCategory;
    description?: string;
    barcode?: string;
    image?: string;
    manufacturer?: string;
    source: string;
    completenessScore: number;
  };
  jurisdiction: Jurisdiction;
  ingredients: NormalizedIngredient[];
  regulatoryFindings: RegulatoryFinding[];
  conditionConsiderations: ConditionConsideration[];
  personalCompatibility?: PersonalCompatibilityResult;
  viableAlternatives?: ViableAlternative[];
  evidence: EvidenceSourceInput[];
  trustScore: TrustScoreBreakdown;
  summaryCounts: AnalysisSummaryCounts;
  overallAssessment: OverallAssessment;
  aiExplanation: AiExplanation;
  unknowns: string[];
  createdAt: Date;
  updatedAt: Date;
}

const analysisSchema = new Schema<IAnalysis>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    productSnapshotMeta: {
      name: { type: String, required: true },
      brand: { type: String, required: true },
      category: { type: String, required: true },
      description: { type: String },
      barcode: { type: String },
      image: { type: String },
      manufacturer: { type: String },
      source: { type: String, required: true },
      completenessScore: { type: Number, required: true },
    },
    jurisdiction: {
      type: String,
      enum: ['IN', 'EU', 'US', 'GLOBAL'],
      required: true,
    },
    ingredients: { type: [Object], default: [] },
    regulatoryFindings: { type: [Object], default: [] },
    conditionConsiderations: { type: [Object], default: [] },
    personalCompatibility: { type: Object, default: null },
    viableAlternatives: { type: [Object], default: [] },
    evidence: { type: [Object], default: [] },
    trustScore: { type: Schema.Types.Mixed, required: true },
    summaryCounts: { type: Schema.Types.Mixed, required: true },
    overallAssessment: { type: String, required: true },
    aiExplanation: { type: Schema.Types.Mixed, required: true },
    unknowns: { type: [String], default: [] },
  },
  { timestamps: true }
);

export const AnalysisModel = mongoose.model<IAnalysis>('Analysis', analysisSchema);
