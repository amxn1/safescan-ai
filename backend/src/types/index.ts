export type UserRole = 'consumer' | 'admin';

export type ProductCategory =
  | 'food'
  | 'cosmetics'
  | 'skincare'
  | 'haircare'
  | 'personal_care';

export type Jurisdiction = 'IN' | 'EU' | 'US' | 'GLOBAL';

export type RegulatoryStatus =
  | 'within_limit'
  | 'exceeds_limit'
  | 'restricted_conditional'
  | 'caution_evidence_note'
  | 'insufficient_data';

export type SourceType =
  | 'official_government'
  | 'scientific_publication'
  | 'manufacturer_documentation'
  | 'recognized_database'
  | 'general_website'
  | 'unverified_source';

export type IngredientCategory =
  | 'Preservative'
  | 'Colour'
  | 'Sweetener'
  | 'Fragrance'
  | 'Emulsifier'
  | 'Acidity regulator'
  | 'Allergen'
  | 'Potential irritant'
  | 'Antioxidant'
  | 'Humectant'
  | 'Surfactant'
  | 'Active'
  | 'Solvent'
  | 'Other regulated substance';

export interface EvidenceSourceInput {
  id?: string;
  title: string;
  publisher: string;
  type: SourceType;
  url: string;
  publishedDate?: string;
  accessedDate: string;
  reliability: 1 | 2 | 3 | 4 | 5;
  excerpt?: string;
  isDemo?: boolean;
}

export interface IngredientSubmission {
  rawName: string;
  concentration?: number | null;
  unit?: '%' | 'mg/kg' | 'ppm' | 'mg/L' | null;
  concentrationSource?: 'label_disclosed' | 'user_supplied' | 'demo_sample' | 'unknown';
}

export interface ConditionConcernNote {
  conditionOrGroup: string;
  summary: string;
  evidenceBasis: 'regulatory_warning' | 'scientific_literature' | 'allergen_advisory';
}

export interface ConditionConsideration {
  conditionOrGroup: string;
  summary: string;
  affectedIngredients: string[];
  evidenceBasis: 'regulatory_warning' | 'scientific_literature' | 'allergen_advisory';
  unknownFactors: string;
}

export interface PersonalCompatibilityResult {
  userConditions: string[];
  status: 'attention_flagged' | 'no_known_conflict_found' | 'insufficient_ingredient_data';
  headline: string;
  summary: string;
  matchedConflicts: Array<{
    userCondition: string;
    ingredient: string;
    reason: string;
    evidenceBasis: string;
  }>;
  disclaimer: string;
}

export interface EcommerceLink {
  store: string;
  url: string;
}

export interface ViableAlternative {
  productName: string;
  brand: string;
  category: ProductCategory;
  barcode?: string;
  source: string;
  ingredientsCount: number;
  sampleIngredients: string[];
  compatibilityNote: string;
  ecommerceLinks: EcommerceLink[];
}

export interface NormalizedIngredient {
  originalName: string;
  normalizedName: string;
  identifier: string;
  casNumber?: string;
  insOrENumber?: string;
  category: IngredientCategory;
  function: string;
  source: string;
  matchConfidence: 'high' | 'medium' | 'low';
  verificationStatus: 'verified' | 'partial' | 'unverified';
  concentration: number | null;
  unit: string | null;
  concentrationSource: 'label_disclosed' | 'user_supplied' | 'demo_sample' | 'unknown';
  knownEvidenceNotes?: string;
  potentialConcerns?: ConditionConcernNote[];
  evidenceIds: string[];
}

export interface RegulatoryRuleRecord {
  id: string;
  ingredientId: string;
  ingredientName: string;
  aliases?: string[];
  category: ProductCategory;
  jurisdiction: Jurisdiction;
  maximumValue: number | null;
  unit: string | null;
  conditions: string;
  prohibitionStatus: 'allowed_with_limit' | 'restricted' | 'prohibited' | 'insufficient_data';
  regulationName: string;
  officialSource: string;
  sourceUrl: string;
  effectiveFrom: string;
  reviewDate: string;
  lastVerified: string;
  curatorStatus: 'verified' | 'needs_verification' | 'demo_only';
  version: string;
  isActive: boolean;
  isDemoRule?: boolean;
}

export interface RegulatoryFinding {
  ingredientIdentifier: string;
  ingredientName: string;
  normalizedName: string;
  status: RegulatoryStatus;
  detectedConcentration: number | null;
  detectedUnit: string | null;
  permittedMaximum: number | null;
  permittedUnit: string | null;
  limitUtilizationPercent: number | null;
  applicableRegulation: string | null;
  jurisdiction: Jurisdiction;
  category: ProductCategory;
  conditions: string | null;
  prohibitionStatus: string | null;
  isDemoRule: boolean;
  confidence: 'High' | 'Medium' | 'Low';
  whySeeingThis: string;
  knownFacts: string[];
  unknowns: string[];
  regulatoryConclusion: string;
  evidenceRefs: EvidenceSourceInput[];
}

export interface TrustScoreBreakdown {
  overall: number;
  productIdentity: number;
  ingredientData: number;
  regulatoryEvidence: number;
  scientificEvidence: number;
  concentrationAvailability: number;
  disclaimer: string;
}

export interface AnalysisSummaryCounts {
  withinLimit: number;
  exceedsLimit: number;
  restrictedConditional: number;
  cautionEvidenceNote: number;
  insufficientData: number;
}

export type OverallAssessment =
  | 'Verified regulatory issue detected'
  | 'Review Recommended'
  | 'Verified information available'
  | 'Insufficient evidence for a complete assessment';

export interface AiExplanation {
  summary: string;
  whyThisMatters: string;
  knownFacts: string[];
  unknowns: string[];
  evidenceSummary: string[];
  recommendedNextStep: string;
  generatedBy: 'deterministic_fallback';
  modelUsed?: string;
  firewallNotice: string;
}

export interface TimelineChange {
  type:
    | 'ingredient_added'
    | 'ingredient_removed'
    | 'ingredient_changed'
    | 'product_info_changed'
    | 'regulatory_rule_changed'
    | 'evidence_source_changed'
    | 'trust_score_changed';
  label: string;
  previousValue?: string | number | null;
  currentValue?: string | number | null;
  details: string;
}
