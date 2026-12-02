import type {
  EvidenceSourceInput,
  NormalizedIngredient,
  RegulatoryFinding,
  TrustScoreBreakdown,
} from '../types/index.js';

export interface ProductIdentityMeta {
  name: string;
  brand: string;
  barcode?: string;
  manufacturer?: string;
  source: string;
  completenessScore?: number;
}

/**
 * Calculates the Evidence & Trust Score (0-100).
 * IMPORTANT: This score reflects EVIDENCE QUALITY & COMPLETENESS — NOT product safety.
 */
export function calculateTrustScore(
  product: ProductIdentityMeta,
  ingredients: NormalizedIngredient[],
  findings: RegulatoryFinding[],
  evidenceCatalog: EvidenceSourceInput[]
): TrustScoreBreakdown {
  // 1. Product Identity (0-100)
  let productIdentity = 35;
  if (product.name && product.name.trim().length > 2) productIdentity += 20;
  if (product.brand && product.brand !== 'Unknown Brand') productIdentity += 15;
  if (product.barcode && product.barcode.trim().length >= 8) productIdentity += 15;
  if (product.manufacturer) productIdentity += 5;
  if (product.source.includes('Open Food Facts') || product.source.includes('Curated')) {
    productIdentity += 10;
  }
  productIdentity = Math.min(100, productIdentity);

  // 2. Ingredient Data Quality (0-100)
  const totalIng = Math.max(1, ingredients.length);
  const verifiedCount = ingredients.filter((i) => i.verificationStatus === 'verified').length;
  const partialCount = ingredients.filter((i) => i.verificationStatus === 'partial').length;
  const ingredientData =
    ingredients.length === 0
      ? 0
      : Math.round(((verifiedCount + partialCount * 0.5) / totalIng) * 100);

  // 3. Regulatory Evidence Coverage (0-100)
  const ruledCount = findings.filter((f) => f.applicableRegulation !== null).length;
  const regulatoryEvidence =
    ingredients.length === 0
      ? 0
      : Math.min(100, Math.round((ruledCount / totalIng) * 100 * 0.75 + 25));

  // 4. Scientific Evidence Quality (0-100)
  let scientificEvidence = 25;
  if (evidenceCatalog.length > 0) {
    const avgReliability =
      evidenceCatalog.reduce((acc, ev) => acc + ev.reliability, 0) / evidenceCatalog.length;
    const sciCount = evidenceCatalog.filter(
      (ev) => ev.type === 'scientific_publication' || ev.type === 'official_government'
    ).length;
    scientificEvidence = Math.min(
      100,
      Math.round((avgReliability / 5) * 70 + Math.min(30, sciCount * 6))
    );
  }

  // 5. Concentration Availability (0-100)
  const concKnownCount = ingredients.filter((i) => i.concentration !== null).length;
  const concentrationAvailability =
    ingredients.length === 0 ? 0 : Math.round((concKnownCount / totalIng) * 100);

  // Weighted composite Evidence & Trust Score
  const overall = Math.round(
    productIdentity * 0.2 +
      ingredientData * 0.25 +
      regulatoryEvidence * 0.25 +
      scientificEvidence * 0.15 +
      concentrationAvailability * 0.15
  );

  return {
    overall,
    productIdentity,
    ingredientData,
    regulatoryEvidence,
    scientificEvidence,
    concentrationAvailability,
    disclaimer: 'Trust Score reflects evidence quality, not product safety.',
  };
}
