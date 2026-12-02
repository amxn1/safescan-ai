import type {
  AiExplanation,
  AnalysisSummaryCounts,
  EvidenceSourceInput,
  Jurisdiction,
  NormalizedIngredient,
  OverallAssessment,
  ProductCategory,
  RegulatoryFinding,
  TrustScoreBreakdown,
} from '../types/index.js';

const FIREWALL_NOTICE =
  'Regulatory results are calculated using structured rules. Explanations are synthesized strictly from retrieved evidence without external LLM API keys.';

export async function generateAiExplanation(params: {
  productName: string;
  brand: string;
  category: ProductCategory;
  jurisdiction: Jurisdiction;
  ingredients: NormalizedIngredient[];
  findings: RegulatoryFinding[];
  summaryCounts: AnalysisSummaryCounts;
  overallAssessment: OverallAssessment;
  trustScore: TrustScoreBreakdown;
  evidenceCatalog: EvidenceSourceInput[];
}): Promise<AiExplanation> {
  const {
    productName,
    category,
    jurisdiction,
    findings,
    summaryCounts,
    overallAssessment,
    trustScore,
    evidenceCatalog,
  } = params;

  const knownFacts: string[] = [
    `Analyzed ${findings.length} ingredient(s) for "${productName}" under ${jurisdiction} (${category}) rules.`,
    `Deterministic summary: ${summaryCounts.withinLimit} within limit, ${summaryCounts.exceedsLimit} exceedances/prohibited, ${summaryCounts.restrictedConditional} restricted/conditional, ${summaryCounts.cautionEvidenceNote} scientific caution notes, and ${summaryCounts.insufficientData} insufficient data.`,
    `Evidence & Trust Score is ${trustScore.overall}/100 (measures evidence completeness, not product safety).`,
  ];

  const unknownsSet = new Set<string>();
  for (const f of findings) {
    for (const u of f.unknowns) unknownsSet.add(u);
  }
  if (unknownsSet.size === 0) {
    unknownsSet.add('Manufacturing batch-level laboratory assay results are not available.');
  }

  const evidenceSummary = evidenceCatalog
    .slice(0, 5)
    .map((e) => `${e.title} (${e.publisher}, Reliability ${e.reliability}/5)`);

  let recommendedNextStep =
    'Review individual ingredient cards and cited regulatory sources. Where concentrations are unknown, request a Certificate of Analysis or full disclosure from the manufacturer.';

  if (summaryCounts.exceedsLimit > 0) {
    recommendedNextStep =
      'Review the flagged exceedance or prohibited ingredient finding and verify product label accuracy before generating a neutral complaint-support report.';
  } else if (summaryCounts.restrictedConditional > 0) {
    recommendedNextStep =
      'Verify whether mandatory regulatory warning statements and product sub-category conditions appear on the physical product packaging.';
  }

  return {
    summary: `${overallAssessment}. SafeScan AI screened ${findings.length} listed ingredient(s) against curated ${jurisdiction} regulatory rules for ${category}.`,
    whyThisMatters:
      'Product labels frequently omit exact ingredient percentages. Separating verified facts from missing concentration data helps consumers avoid false assumptions while identifying items that merit closer verification.',
    knownFacts,
    unknowns: Array.from(unknownsSet).slice(0, 6),
    evidenceSummary:
      evidenceSummary.length > 0
        ? evidenceSummary
        : ['No external citations matched all unverified ingredients; check individual cards.'],
    recommendedNextStep,
    generatedBy: 'deterministic_fallback',
    firewallNotice: FIREWALL_NOTICE,
  };
}
