import { ALLERGEN_FAMILIES } from '../data/allergenFamilies.js';
import type {
  ConditionConsideration,
  NormalizedIngredient,
  PersonalCompatibilityResult,
  ProductCategory,
} from '../types/index.js';

/**
 * Aggregates literature-documented sensitivity, skin-condition, and statutory
 * population considerations across the product's normalized ingredients.
 *
 * IMPORTANT: Informational screening aid only — never a medical diagnosis.
 */
export function buildConditionConsiderations(
  ingredients: NormalizedIngredient[],
  category: ProductCategory
): ConditionConsideration[] {
  const grouped = new Map<
    string,
    {
      conditionOrGroup: string;
      summaries: Set<string>;
      affectedIngredients: Set<string>;
      evidenceBasis: 'regulatory_warning' | 'scientific_literature' | 'allergen_advisory';
    }
  >();

  for (const ing of ingredients) {
    const concerns = ing.potentialConcerns || [];
    for (const c of concerns) {
      const key = c.conditionOrGroup.toLowerCase();
      const existing = grouped.get(key);
      if (existing) {
        existing.summaries.add(c.summary);
        existing.affectedIngredients.add(ing.normalizedName);
        if (c.evidenceBasis === 'regulatory_warning') {
          existing.evidenceBasis = 'regulatory_warning';
        }
      } else {
        grouped.set(key, {
          conditionOrGroup: c.conditionOrGroup,
          summaries: new Set([c.summary]),
          affectedIngredients: new Set([ing.normalizedName]),
          evidenceBasis: c.evidenceBasis,
        });
      }
    }
  }

  const isTopical = ['skincare', 'cosmetics', 'haircare', 'personal_care'].includes(category);

  return Array.from(grouped.values()).map((entry) => ({
    conditionOrGroup: entry.conditionOrGroup,
    summary: Array.from(entry.summaries).join(' '),
    affectedIngredients: Array.from(entry.affectedIngredients),
    evidenceBasis: entry.evidenceBasis,
    unknownFactors: isTopical
      ? 'Individual reaction depends on exact ingredient concentration (often undisclosed), product pH, leave-on vs rinse-off contact time, and personal skin barrier sensitivity.'
      : 'Individual tolerance depends on exact additive concentration, serving intake, and personal dietary sensitivities.',
  }));
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesExactWord(text: string, word: string): boolean {
  const regex = new RegExp(`\\b${escapeRegex(word)}\\b`, 'i');
  return regex.test(text);
}

/**
 * Evaluates a product's ingredients against the user's self-reported allergies or conditions
 * across food, skincare, cosmetics, haircare, and personal-care products.
 * Returns a transparent, non-diagnostic screening result.
 */
export function evaluatePersonalCompatibility(
  ingredients: NormalizedIngredient[],
  userConditions: string[],
  category: ProductCategory
): PersonalCompatibilityResult | undefined {
  const cleanConditions = userConditions.map((c) => c.trim()).filter(Boolean);
  if (cleanConditions.length === 0) return undefined;

  const disclaimer =
    'Screening aid only — not medical advice. Verify the physical packaging label and consult a qualified clinician or dermatologist for diagnosed allergies or medical conditions.';

  if (ingredients.length === 0) {
    return {
      userConditions: cleanConditions,
      status: 'insufficient_ingredient_data',
      headline: 'Cannot Verify Compatibility (Ingredient List Missing)',
      summary:
        'No ingredients were provided or retrieved for this product yet. Upload a label photo (OCR) or enter the ingredients to screen against your selected allergies/conditions.',
      matchedConflicts: [],
      disclaimer,
    };
  }

  const GENERIC_TOKENS = new Set([
    'sensitive',
    'sensitivity',
    'allergy',
    'allergic',
    'intolerance',
    'skin',
    'condition',
    'compromised',
    'under',
    'for',
    'and',
    'with',
    'wear',
    'oil',
    'powder',
    'extract',
    'acid',
    'free',
    'prone',
    'disease',
    'syndrome',
  ]);

  const matchedConflicts: PersonalCompatibilityResult['matchedConflicts'] = [];
  const dedupeKey = new Set<string>();

  const pushConflict = (conflict: {
    userCondition: string;
    ingredient: string;
    reason: string;
    evidenceBasis: string;
  }) => {
    const key = `${conflict.userCondition.toLowerCase()}::${conflict.ingredient.toLowerCase()}`;
    if (!dedupeKey.has(key)) {
      dedupeKey.add(key);
      matchedConflicts.push(conflict);
    }
  };

  for (const cond of cleanConditions) {
    const lowerCond = cond.toLowerCase();
    const tokens = lowerCond
      .split(/[\s/,&-]+/)
      .filter((t) => t.length >= 3 && !GENERIC_TOKENS.has(t));

    const phrases: string[] = [];
    if (lowerCond.includes('sensitive skin')) phrases.push('sensitive skin', 'reactive skin');
    if (lowerCond.includes('sensitive teeth')) {
      phrases.push('sensitive teeth', 'dentin hypersensitivity', 'enamel');
    }

    for (const ing of ingredients) {
      const ingText = `${ing.normalizedName} ${ing.originalName} ${ing.category} ${
        ing.knownEvidenceNotes || ''
      }`.toLowerCase();

      // 1. Direct match on ingredient name or category using word-boundary/substring
      const directHit = tokens.some((t) =>
        t.length <= 4
          ? matchesExactWord(ing.normalizedName, t) || matchesExactWord(ing.originalName, t)
          : ing.normalizedName.toLowerCase().includes(t) ||
            ing.originalName.toLowerCase().includes(t)
      );

      if (directHit) {
        pushConflict({
          userCondition: cond,
          ingredient: ing.normalizedName,
          reason: `Listed ingredient "${ing.normalizedName}" (${ing.category}) directly matches "${cond}".`,
          evidenceBasis: 'allergen_advisory',
        });
        continue;
      }

      // 2. Match against comprehensive Allergen & Condition Family dictionary (all product categories)
      let familyMatched = false;
      for (const fam of ALLERGEN_FAMILIES) {
        const categoryApplies =
          fam.categories.includes('all') || fam.categories.includes(category);
        if (!categoryApplies) continue;

        const userTriggeredFamily = fam.triggerKeywords.some((kw) =>
          kw.length <= 4
            ? matchesExactWord(lowerCond, kw)
            : lowerCond.includes(kw) || tokens.includes(kw)
        );
        if (!userTriggeredFamily) continue;

        const ingMatchesTerm = fam.ingredientTerms.some((term) => ingText.includes(term));
        const ingMatchesExactWord = (fam.exactWordTerms || []).some((w) =>
          matchesExactWord(ingText, w)
        );

        if (ingMatchesTerm || ingMatchesExactWord) {
          pushConflict({
            userCondition: cond,
            ingredient: ing.normalizedName,
            reason: `Ingredient "${ing.normalizedName}" belongs to or contains a member of the ${fam.familyLabel}, which relates to "${cond}".`,
            evidenceBasis: 'allergen_advisory',
          });
          familyMatched = true;
          break;
        }
      }
      if (familyMatched) continue;

      // 3. Match against documented potentialConcerns on curated ingredients
      for (const concern of ing.potentialConcerns || []) {
        const concernHaystack = `${concern.conditionOrGroup} ${concern.summary}`.toLowerCase();
        const concernMatch =
          tokens.some((t) =>
            t.length <= 4 ? matchesExactWord(concernHaystack, t) : concernHaystack.includes(t)
          ) || phrases.some((p) => concernHaystack.includes(p));

        if (concernMatch) {
          pushConflict({
            userCondition: cond,
            ingredient: ing.normalizedName,
            reason: `${concern.conditionOrGroup}: ${concern.summary}`,
            evidenceBasis: concern.evidenceBasis,
          });
          break;
        }
      }

      // 4. Umbrella / undisclosed spice/flavour/fragrance warning for severe allergies
      const hasUmbrellaTerm =
        /\b(spices|condiments|flavouring|flavoring|flavour|flavor|parfum|fragrance|aroma)\b/i.test(
          ing.originalName
        );
      const isSpecificFoodOrScentAllergy =
        tokens.length > 0 &&
        !lowerCond.includes('sugar') &&
        !lowerCond.includes('diabetes') &&
        !lowerCond.includes('sodium');

      if (hasUmbrellaTerm && isSpecificFoodOrScentAllergy) {
        pushConflict({
          userCondition: cond,
          ingredient: ing.normalizedName,
          reason: `Umbrella term "${ing.originalName}" does not list individual sub-ingredients (spices, flavourings, or fragrance components). Verify directly with the manufacturer for "${cond}".`,
          evidenceBasis: 'allergen_advisory',
        });
      }
    }
  }

  if (matchedConflicts.length > 0) {
    return {
      userConditions: cleanConditions,
      status: 'attention_flagged',
      headline: `Attention: ${matchedConflicts.length} potential conflict(s) flagged for your profile`,
      summary: `Based on ${ingredients.length} listed ingredient(s) in this ${category} product, ${matchedConflicts.length} item(s) may be problematic or require verification for: ${cleanConditions.join(', ')}.`,
      matchedConflicts,
      disclaimer,
    };
  }

  const unverifiedCount = ingredients.filter((i) => i.verificationStatus === 'unverified').length;
  return {
    userConditions: cleanConditions,
    status: 'no_known_conflict_found',
    headline: 'No known conflicts flagged among verified ingredients',
    summary:
      unverifiedCount > 0
        ? `No documented conflicts matched "${cleanConditions.join(', ')}" among matched ingredients. However, ${unverifiedCount} ingredient(s) could not be verified in the curated database and exact concentrations are unknown.`
        : `No documented conflicts matched "${cleanConditions.join(', ')}" across the verified ingredients (concentrations remain unknown unless disclosed).`,
    matchedConflicts: [],
    disclaimer,
  };
}
