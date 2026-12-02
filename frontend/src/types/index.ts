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

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  preferredJurisdiction: Jurisdiction;
  createdAt?: string;
}

export interface ProductLookupResult {
  _id?: string;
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
  lastUpdated?: string;
  completenessScore: number;
  isDemoProduct?: boolean;
}

export interface IngredientSubmission {
  rawName: string;
  concentration?: number | null;
  unit?: '%' | 'mg/kg' | 'ppm' | 'mg/L' | null;
  concentrationSource?: 'label_disclosed' | 'user_supplied' | 'demo_sample' | 'unknown';
}

export interface NormalizedIngredient {
  originalName: string;
  normalizedName: string;
  identifier: string;
  casNumber?: string;
  insOrENumber?: string;
  category: string;
  function: string;
  source: string;
  matchConfidence: 'high' | 'medium' | 'low';
  verificationStatus: 'verified' | 'partial' | 'unverified';
  concentration: number | null;
  unit: string | null;
  concentrationSource: string;
  knownEvidenceNotes?: string;
  evidenceIds: string[];
}

export interface EvidenceSource {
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
  evidenceRefs: EvidenceSource[];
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
  type: string;
  label: string;
  previousValue?: string | number | null;
  currentValue?: string | number | null;
  details: string;
}

export interface ProductSnapshot {
  _id: string;
  productId: string;
  analysisId: string;
  jurisdiction: Jurisdiction;
  productName: string;
  brand: string;
  category: ProductCategory;
  ingredients: string[];
  regulatoryStatuses: Array<{ ingredient: string; status: string }>;
  evidenceUrls: string[];
  trustScore: number;
  analysisStatus: string;
  changesFromPrevious: TimelineChange[];
  createdAt: string;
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

export interface ViableAlternative {
  productName: string;
  brand: string;
  category: ProductCategory;
  barcode?: string;
  source: string;
  ingredientsCount: number;
  sampleIngredients: string[];
  compatibilityNote: string;
  ecommerceLinks: Array<{ store: string; url: string }>;
}

export interface AnalysisRecord {
  _id: string;
  userId?: string | null;
  productId: string;
  productSnapshotMeta: {
    name: string;
    brand: string;
    category: ProductCategory;
    description?: string;
    barcode?: string;
    image?: string;
    manufacturer?: string;
    source: string;
    completenessScore: number;
  };
  jurisdiction: Jurisdiction;
  ingredients: NormalizedIngredient[];
  regulatoryFindings: RegulatoryFinding[];
  conditionConsiderations?: ConditionConsideration[];
  personalCompatibility?: PersonalCompatibilityResult;
  viableAlternatives?: ViableAlternative[];
  evidence: EvidenceSource[];
  trustScore: TrustScoreBreakdown;
  summaryCounts: AnalysisSummaryCounts;
  overallAssessment: string;
  aiExplanation: AiExplanation;
  unknowns: string[];
  createdAt: string;
}

export interface LocalScanHistoryItem {
  analysisId: string;
  productId: string;
  productName: string;
  brand: string;
  category: ProductCategory;
  barcode?: string;
  jurisdiction: Jurisdiction;
  trustScore: number;
  overallAssessment: string;
  ingredientCount: number;
  scannedAt: string;
}

export interface RegulationRule {
  _id: string;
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
}
