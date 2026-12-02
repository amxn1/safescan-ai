import mongoose, { Schema, Document } from 'mongoose';
import type { Jurisdiction, ProductCategory } from '../types/index.js';

export interface IRegulation extends Document {
  ruleId: string;
  ingredientId: string;
  ingredientName: string;
  aliases: string[];
  jurisdiction: Jurisdiction;
  category: ProductCategory;
  maximumValue: number | null;
  unit: string | null;
  conditions: string;
  prohibitionStatus: 'allowed_with_limit' | 'restricted' | 'prohibited' | 'insufficient_data';
  regulationName: string;
  source: string;
  sourceUrl: string;
  effectiveFrom: string;
  reviewDate: string;
  lastVerified: string;
  curatorStatus: 'verified' | 'needs_verification' | 'demo_only';
  version: string;
  isActive: boolean;
  isDemoRule: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const regulationSchema = new Schema<IRegulation>(
  {
    ruleId: { type: String, required: true, unique: true },
    ingredientId: { type: String, required: true, lowercase: true, trim: true, index: true },
    ingredientName: { type: String, required: true, trim: true },
    aliases: { type: [String], default: [] },
    jurisdiction: {
      type: String,
      enum: ['IN', 'EU', 'US', 'GLOBAL'],
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: ['food', 'cosmetics', 'skincare', 'haircare', 'personal_care'],
      required: true,
      index: true,
    },
    maximumValue: { type: Number, default: null },
    unit: { type: String, default: null },
    conditions: { type: String, default: 'General product category conditions apply.' },
    prohibitionStatus: {
      type: String,
      enum: ['allowed_with_limit', 'restricted', 'prohibited', 'insufficient_data'],
      default: 'insufficient_data',
    },
    regulationName: { type: String, required: true },
    source: { type: String, required: true },
    sourceUrl: { type: String, required: true },
    effectiveFrom: { type: String, required: true },
    reviewDate: { type: String, required: true },
    lastVerified: { type: String, required: true },
    curatorStatus: {
      type: String,
      enum: ['verified', 'needs_verification', 'demo_only'],
      default: 'needs_verification',
    },
    version: { type: String, default: '1.0.0' },
    isActive: { type: Boolean, default: true },
    isDemoRule: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const RegulationModel = mongoose.model<IRegulation>('Regulation', regulationSchema);
