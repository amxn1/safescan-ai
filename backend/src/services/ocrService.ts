import Tesseract from 'tesseract.js';
import { sanitizeText } from '../utils/sanitize.js';
import { parseIngredientText } from './ingredientNormalizer.js';
import type { IngredientSubmission } from '../types/index.js';

export interface OcrExtractionResult {
  extractedText: string;
  ingredients: IngredientSubmission[];
  confidence: number;
  warnings: string[];
}

export async function extractIngredientsFromImage(
  imageBuffer: Buffer
): Promise<OcrExtractionResult> {
  const warnings: string[] = [];

  try {
    const result = await Tesseract.recognize(imageBuffer, 'eng');
    const rawText = result.data?.text || '';
    const confidence = Math.round(result.data?.confidence || 0);

    const sanitizedText = sanitizeText(rawText, 8000);

    if (!sanitizedText || sanitizedText.length < 4) {
      warnings.push(
        'OCR could not extract clear text from the uploaded image. Please type or paste the ingredient list manually.'
      );
      return {
        extractedText: '',
        ingredients: [],
        confidence,
        warnings,
      };
    }

    if (confidence < 60) {
      warnings.push(
        `Low OCR confidence (${confidence}%). Carefully verify and edit every extracted ingredient before running analysis.`
      );
    }

    // Attempt to isolate "Ingredients:" block if packaging text contains marketing copy
    const ingMatch = sanitizedText.match(/ingredients?\s*[:\-]\s*([\s\S]+)/i);
    const relevantBlock = ingMatch ? ingMatch[1] : sanitizedText;

    const ingredients = parseIngredientText(relevantBlock);

    return {
      extractedText: sanitizedText,
      ingredients,
      confidence,
      warnings,
    };
  } catch (err) {
    console.error('[OCR] Failed to process image:', err);
    throw new Error('OCR image processing failed. Please try a clearer image or enter ingredients manually.');
  }
}
