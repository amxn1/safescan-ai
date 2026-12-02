import mongoose, { Schema, Document, Types } from 'mongoose';
import type { Jurisdiction, OverallAssessment, TimelineChange } from '../types/index.js';

export interface IProductSnapshot extends Document {
  productId: Types.ObjectId;
  analysisId: Types.ObjectId;
  userId?: Types.ObjectId | null;
  jurisdiction: Jurisdiction;
  productName: string;
  brand: string;
  category: string;
  ingredients: string[];
  regulatoryStatuses: Array<{ ingredient: string; status: string; ruleVersion?: string }>;
  evidenceUrls: string[];
  trustScore: number;
  analysisStatus: OverallAssessment;
  changesFromPrevious: TimelineChange[];
  createdAt: Date;
}

const productSnapshotSchema = new Schema<IProductSnapshot>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    analysisId: { type: Schema.Types.ObjectId, ref: 'Analysis', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    jurisdiction: { type: String, enum: ['IN', 'EU', 'US', 'GLOBAL'], required: true },
    productName: { type: String, required: true },
    brand: { type: String, required: true },
    category: { type: String, required: true },
    ingredients: { type: [String], default: [] },
    regulatoryStatuses: { type: [Object], default: [] },
    evidenceUrls: { type: [String], default: [] },
    trustScore: { type: Number, required: true },
    analysisStatus: { type: String, required: true },
    changesFromPrevious: { type: [Object], default: [] },
  },
  { timestamps: true }
);

export const ProductSnapshotModel = mongoose.model<IProductSnapshot>(
  'ProductSnapshot',
  productSnapshotSchema
);
