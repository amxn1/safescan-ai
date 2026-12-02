import mongoose, { Schema, Document } from 'mongoose';
import type { ConditionConcernNote, IngredientCategory } from '../types/index.js';

export interface IIngredient extends Document {
  identifier: string;
  name: string;
  normalizedName: string;
  aliases: string[];
  casNumber?: string;
  insOrENumber?: string;
  category: IngredientCategory;
  function: string;
  description: string;
  knownEvidenceNotes?: string;
  potentialConcerns?: ConditionConcernNote[];
  sources: string[];
  verified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ingredientSchema = new Schema<IIngredient>(
  {
    identifier: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    normalizedName: { type: String, required: true, trim: true, index: true },
    aliases: { type: [String], default: [] },
    casNumber: { type: String, trim: true },
    insOrENumber: { type: String, trim: true },
    category: {
      type: String,
      enum: [
        'Preservative',
        'Colour',
        'Sweetener',
        'Fragrance',
        'Emulsifier',
        'Acidity regulator',
        'Allergen',
        'Potential irritant',
        'Antioxidant',
        'Humectant',
        'Surfactant',
        'Active',
        'Solvent',
        'Other regulated substance',
      ],
      default: 'Other regulated substance',
    },
    function: { type: String, required: true },
    description: { type: String, default: '' },
    knownEvidenceNotes: { type: String },
    potentialConcerns: { type: [Object], default: [] },
    sources: { type: [String], default: [] },
    verified: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const IngredientModel = mongoose.model<IIngredient>('Ingredient', ingredientSchema);
