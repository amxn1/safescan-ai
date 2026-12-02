import { IngredientModel, type IIngredient } from '../models/Ingredient.js';
import type { IngredientSubmission, NormalizedIngredient } from '../types/index.js';
import { sanitizeText } from '../utils/sanitize.js';

/**
 * Parses raw ingredient text (e.g. from OCR or manual entry) into individual ingredient tokens.
 * Splits on commas, semicolons, bullets, or newlines while keeping parenthetical details attached.
 */
export function parseIngredientText(rawText: string): IngredientSubmission[] {
  const cleaned = sanitizeText(rawText, 8000)
    .replace(/^ingredients\s*:\s*/i, '')
    .replace(/[•·|]/g, ',');

  const tokens: string[] = [];
  let current = '';
  let parenDepth = 0;

  for (const ch of cleaned) {
    if (ch === '(' || ch === '[') parenDepth++;
    if (ch === ')' || ch === ']') parenDepth = Math.max(0, parenDepth - 1);

    if ((ch === ',' || ch === ';' || ch === '\n') && parenDepth === 0) {
      if (current.trim()) tokens.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) tokens.push(current.trim());

  return tokens
    .map((t) => t.replace(/^["']+|["']+$/g, '').trim())
    .filter((t) => t.length > 1 && !/^["'.,\-]+$/.test(t))
    .map((token) => extractExplicitConcentration(token))
    .filter((item) => item.rawName.length > 0);
}

/**
 * Extracts concentration ONLY if explicitly stated in the token (e.g., "Salicylic Acid 2%" or "Sample Substance A (1.5%)").
 * NEVER infers concentration from ingredient order.
 */
export function extractExplicitConcentration(token: string): IngredientSubmission {
  const cleaned = sanitizeText(token, 200).replace(/\.$/, '').trim();
  const match = cleaned.match(
    /^(.*?)\s*(?:\(|\[)?(\d+(?:\.\d+)?)\s*(%|mg\/kg|ppm|mg\/l)(?:\)|\])?$/i
  );

  if (match && match[1].trim().length >= 2) {
    const rawUnit = match[3].toLowerCase();
    const unit =
      rawUnit === 'mg/l'
        ? 'mg/L'
        : (rawUnit as '%' | 'mg/kg' | 'ppm' | 'mg/L');
    return {
      rawName: match[1].trim(),
      concentration: Number(match[2]),
      unit,
      concentrationSource: 'label_disclosed',
    };
  }

  return {
    rawName: cleaned,
    concentration: null,
    unit: null,
    concentrationSource: 'unknown',
  };
}

function normalizeLookupKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/\[demo\]/gi, '')
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export async function normalizeIngredients(
  submissions: IngredientSubmission[]
): Promise<NormalizedIngredient[]> {
  const catalog = await IngredientModel.find({}).lean<IIngredient[]>();

  return submissions.map((sub) => {
    const rawName = sanitizeText(sub.rawName, 200);
    const key = normalizeLookupKey(rawName);

    let matched: IIngredient | undefined;
    let confidence: 'high' | 'medium' | 'low' = 'low';

    // Exact match on identifier, normalizedName, name, or aliases
    for (const item of catalog) {
      const candidates = [
        item.identifier,
        item.normalizedName,
        item.name,
        ...(item.aliases || []),
        item.insOrENumber || '',
        item.casNumber || '',
      ]
        .filter(Boolean)
        .map((c) => normalizeLookupKey(c));

      if (candidates.includes(key)) {
        matched = item;
        confidence = 'high';
        break;
      }
    }

    // Substring/partial match if exact failed
    if (!matched && key.length >= 4) {
      for (const item of catalog) {
        const candidates = [item.normalizedName, item.name, ...(item.aliases || [])].map((c) =>
          normalizeLookupKey(c)
        );
        if (candidates.some((c) => c.length >= 4 && (key.includes(c) || c.includes(key)))) {
          matched = item;
          confidence = 'medium';
          break;
        }
      }
    }

    const concentration =
      typeof sub.concentration === 'number' && !Number.isNaN(sub.concentration)
        ? sub.concentration
        : null;
    const unit = concentration !== null ? sub.unit ?? '%' : null;
    const concentrationSource =
      concentration !== null ? sub.concentrationSource || 'user_supplied' : 'unknown';

    if (matched) {
      return {
        originalName: rawName,
        normalizedName: matched.normalizedName,
        identifier: matched.identifier,
        casNumber: matched.casNumber,
        insOrENumber: matched.insOrENumber,
        category: matched.category,
        function: matched.function,
        source: 'SafeScan Curated Ingredient Reference',
        matchConfidence: confidence,
        verificationStatus: confidence === 'high' ? 'verified' : 'partial',
        concentration,
        unit,
        concentrationSource,
        knownEvidenceNotes: matched.knownEvidenceNotes,
        potentialConcerns: matched.potentialConcerns || [],
        evidenceIds: matched.sources || [],
      };
    }

    const fallbackSlug =
      key.replace(/\s+/g, '-') || `unmatched-${Math.random().toString(36).slice(2, 8)}`;

    return {
      originalName: rawName,
      normalizedName: rawName,
      identifier: fallbackSlug,
      category: 'Other regulated substance',
      function: 'Not matched in curated reference database',
      source: 'Unverified Label Input',
      matchConfidence: 'low',
      verificationStatus: 'unverified',
      concentration,
      unit,
      concentrationSource,
      knownEvidenceNotes: undefined,
      potentialConcerns: [],
      evidenceIds: [],
    };
  });
}
