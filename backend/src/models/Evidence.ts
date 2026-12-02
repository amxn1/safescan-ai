import mongoose, { Schema, Document } from 'mongoose';
import type { SourceType } from '../types/index.js';

export interface IEvidence extends Document {
  evidenceId: string;
  ingredientIdentifier?: string;
  title: string;
  publisher: string;
  type: SourceType;
  url: string;
  publishedDate?: string;
  accessedDate: string;
  reliability: 1 | 2 | 3 | 4 | 5;
  excerpt?: string;
  isDemo?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const evidenceSchema = new Schema<IEvidence>(
  {
    evidenceId: { type: String, required: true, unique: true },
    ingredientIdentifier: { type: String, index: true },
    title: { type: String, required: true },
    publisher: { type: String, required: true },
    type: {
      type: String,
      enum: [
        'official_government',
        'scientific_publication',
        'manufacturer_documentation',
        'recognized_database',
        'general_website',
        'unverified_source',
      ],
      required: true,
    },
    url: { type: String, required: true },
    publishedDate: { type: String },
    accessedDate: { type: String, required: true },
    reliability: { type: Number, min: 1, max: 5, required: true },
    excerpt: { type: String },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const EvidenceModel = mongoose.model<IEvidence>('Evidence', evidenceSchema);
