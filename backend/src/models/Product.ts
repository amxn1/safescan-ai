import mongoose, { Schema, Document } from 'mongoose';
import type { ProductCategory } from '../types/index.js';

export interface IProduct extends Document {
  barcode?: string;
  name: string;
  brand: string;
  category: ProductCategory;
  description?: string;
  manufacturer?: string;
  image?: string;
  ingredients: string[];
  rawIngredientsText?: string;
  source: string;
  sourceUrl?: string;
  completenessScore: number;
  isDemoProduct?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const productSchema = new Schema<IProduct>(
  {
    barcode: { type: String, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    brand: { type: String, required: true, trim: true, default: 'Unknown Brand' },
    category: {
      type: String,
      enum: ['food', 'cosmetics', 'skincare', 'haircare', 'personal_care'],
      required: true,
      default: 'skincare',
    },
    description: { type: String, trim: true },
    manufacturer: { type: String, trim: true },
    image: { type: String, trim: true },
    ingredients: { type: [String], default: [] },
    rawIngredientsText: { type: String },
    source: { type: String, required: true, default: 'Manual Entry' },
    sourceUrl: { type: String },
    completenessScore: { type: Number, min: 0, max: 100, default: 50 },
    isDemoProduct: { type: Boolean, default: false },
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', brand: 'text' });

export const ProductModel = mongoose.model<IProduct>('Product', productSchema);
