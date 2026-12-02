import { RegulationModel, type IRegulation } from '../models/Regulation.js';
import { EvidenceModel, type IEvidence } from '../models/Evidence.js';
import type {
  EvidenceSourceInput,
  Jurisdiction,
  NormalizedIngredient,
  ProductCategory,
  RegulatoryFinding,
  RegulatoryStatus,
} from '../types/index.js';

/**
 * DETERMINISTIC REGULATORY ENGINE
 *
 * EVIDENCE FIREWALL NOTICE:
 * This module has ZERO dependencies on AI / LLM services.
 * Regulatory determinations are computed solely from structured, curated rules
 * and explicit concentration inputs. AI failures never alter regulatory outcomes.
 */

function convertUnit(
  value: number,
  fromUnit: string | null,
  toUnit: string | null
): { compatible: boolean; convertedValue: number | null } {
  if (!fromUnit || !toUnit) return { compatible: false, convertedValue: null };
  const f = fromUnit.trim().toLowerCase();
  const t = toUnit.trim().toLowerCase();

  if (f === t) return { compatible: true, convertedValue: value };
  if ((f === 'ppm' && t === 'mg/kg') || (f === 'mg/kg' && t === 'ppm')) {
    return { compatible: true, convertedValue: value };
  }
  if ((f === 'ppm' && t === 'mg/l') || (f === 'mg/l' && t === 'ppm')) {
    return { compatible: true, convertedValue: value };
  }
  if ((f === 'mg/kg' && t === 'mg/l') || (f === 'mg/l' && t === 'mg/kg')) {
    return { compatible: true, convertedValue: value };
  }
  // 1% = 10,000 ppm (w/w or mg/kg approximation for aqueous/screening comparison)
  if (f === '%' && (t === 'ppm' || t === 'mg/kg')) {
    return { compatible: true, convertedValue: value * 10000 };
  }
  if ((f === 'ppm' || f === 'mg/kg') && t === '%') {
    return { compatible: true, convertedValue: value / 10000 };
  }
  return { compatible: false, convertedValue: null };
}

function selectBestRule(
  rules: IRegulation[],
  ingredient: NormalizedIngredient,
  jurisdiction: Jurisdiction,
  category: ProductCategory
): IRegulation | undefined {
  const candidates = rules.filter((r) => {
    if (!r.isActive) return false;
    const idMatch = r.ingredientId.toLowerCase() === ingredient.identifier.toLowerCase();
    const aliasMatch = (r.aliases || []).some(
      (a) => a.toLowerCase() === ingredient.normalizedName.toLowerCase()
    );
    return idMatch || aliasMatch;
  });

  if (candidates.length === 0) return undefined;

  // Prefer exact jurisdiction + exact category, then exact jurisdiction + related category (cosmetics<->skincare/haircare/personal_care), then GLOBAL
  const exact = candidates.find(
    (r) => r.jurisdiction === jurisdiction && r.category === category
  );
  if (exact) return exact;

  const isCosmeticFamily = (c: ProductCategory) =>
    ['cosmetics', 'skincare', 'haircare', 'personal_care'].includes(c);

  if (isCosmeticFamily(category)) {
    const familyMatch = candidates.find(
      (r) => r.jurisdiction === jurisdiction && isCosmeticFamily(r.category)
    );
    if (familyMatch) return familyMatch;
  }

  const globalMatch = candidates.find(
    (r) => r.jurisdiction === 'GLOBAL' && r.category === category
  );
  return globalMatch;
}

export async function evaluateRegulations(
  ingredients: NormalizedIngredient[],
  jurisdiction: Jurisdiction,
  category: ProductCategory
): Promise<{ findings: RegulatoryFinding[]; evidenceCatalog: EvidenceSourceInput[] }> {
  const [rules, allEvidence] = await Promise.all([
    RegulationModel.find({ isActive: true }).lean<IRegulation[]>(),
    EvidenceModel.find({}).lean<IEvidence[]>(),
  ]);

  const evidenceById = new Map<string, EvidenceSourceInput>();
  for (const ev of allEvidence) {
    evidenceById.set(ev.evidenceId, {
      id: ev.evidenceId,
      title: ev.title,
      publisher: ev.publisher,
      type: ev.type,
      url: ev.url,
      publishedDate: ev.publishedDate,
      accessedDate: ev.accessedDate,
      reliability: ev.reliability,
      excerpt: ev.excerpt,
      isDemo: ev.isDemo,
    });
  }

  const usedEvidenceMap = new Map<string, EvidenceSourceInput>();

  const findings: RegulatoryFinding[] = ingredients.map((ing) => {
    const rule = selectBestRule(rules, ing, jurisdiction, category);

    // Collect ingredient's curated evidence references
    const ingEvidence: EvidenceSourceInput[] = [];
    for (const evId of ing.evidenceIds) {
      const ev = evidenceById.get(evId);
      if (ev) {
        ingEvidence.push(ev);
        usedEvidenceMap.set(ev.url, ev);
      }
    }

    if (rule) {
      const ruleEv: EvidenceSourceInput = {
        id: rule.ruleId,
        title: rule.regulationName,
        publisher: rule.source,
        type: rule.isDemoRule ? 'unverified_source' : 'official_government',
        url: rule.sourceUrl,
        publishedDate: rule.effectiveFrom,
        accessedDate: rule.lastVerified,
        reliability: rule.isDemoRule ? 1 : 5,
        excerpt: rule.conditions,
        isDemo: rule.isDemoRule,
      };
      if (!ingEvidence.some((e) => e.url === ruleEv.url)) {
        ingEvidence.unshift(ruleEv);
      }
      usedEvidenceMap.set(ruleEv.url, ruleEv);
    }

    let status: RegulatoryStatus = 'insufficient_data';
    let limitUtilizationPercent: number | null = null;
    let whySeeingThis = '';
    const knownFacts: string[] = [`Ingredient "${ing.originalName}" was identified on the product input.`];
    const unknowns: string[] = [];
    let regulatoryConclusion = '';

    if (ing.verificationStatus === 'verified') {
      knownFacts.push(`Normalized to "${ing.normalizedName}" (${ing.category}).`);
    } else {
      unknowns.push('Ingredient was not fully verified against curated reference records.');
    }

    if (ing.concentration !== null && ing.unit) {
      knownFacts.push(
        `Concentration provided (${ing.concentrationSource.replace(/_/g, ' ')}): ${ing.concentration} ${ing.unit}.`
      );
    } else {
      unknowns.push('Exact ingredient concentration is not disclosed on the label.');
    }

    // Case 1: Matching regulatory rule exists
    if (rule) {
      knownFacts.push(
        `Applicable rule found: ${rule.regulationName} (${rule.jurisdiction}, ${rule.category}).`
      );

      // Subcase 1A: Prohibited substance -> never calculate percentage
      if (rule.prohibitionStatus === 'prohibited') {
        status = 'exceeds_limit';
        limitUtilizationPercent = null;
        whySeeingThis = `This ingredient is listed as prohibited under ${rule.regulationName} for ${rule.category} in ${rule.jurisdiction}. ${rule.conditions}`;
        regulatoryConclusion = `Prohibited substance in ${rule.jurisdiction} (${rule.category}) under ${rule.regulationName}.`;
      }
      // Subcase 1B: Curator marked insufficient data or unverified numeric limit
      else if (
        rule.prohibitionStatus === 'insufficient_data' ||
        (rule.prohibitionStatus === 'allowed_with_limit' && rule.maximumValue === null)
      ) {
        status = 'insufficient_data';
        whySeeingThis = `An entry exists in ${rule.regulationName}, but a verified numeric maximum for this exact product context has not been confirmed.`;
        unknowns.push('Verified numeric regulatory ceiling for this sub-category.');
        regulatoryConclusion = 'Insufficient verified regulatory limit data.';
      }
      // Subcase 1C: Restricted / conditional rule
      else if (rule.prohibitionStatus === 'restricted') {
        if (
          rule.maximumValue !== null &&
          rule.unit &&
          ing.concentration !== null &&
          ing.unit
        ) {
          const conv = convertUnit(ing.concentration, ing.unit, rule.unit);
          if (conv.compatible && conv.convertedValue !== null && rule.maximumValue > 0) {
            limitUtilizationPercent = Number(
              ((conv.convertedValue / rule.maximumValue) * 100).toFixed(2)
            );
            if (conv.convertedValue > rule.maximumValue) {
              status = 'exceeds_limit';
              whySeeingThis = `Provided concentration (${ing.concentration}${ing.unit}) exceeds the conditional ceiling (${rule.maximumValue}${rule.unit}) under ${rule.regulationName}.`;
              regulatoryConclusion = `Exceeds conditional limit (${limitUtilizationPercent}% of maximum).`;
            } else {
              status = 'restricted_conditional';
              whySeeingThis = `Provided concentration is within the numeric cap (${rule.maximumValue}${rule.unit}), but the ingredient remains subject to statutory restrictions or mandatory warnings: ${rule.conditions}`;
              regulatoryConclusion = `Restricted / conditional use applies (${limitUtilizationPercent}% of ceiling).`;
            }
          } else {
            status = 'restricted_conditional';
            whySeeingThis = `This ingredient is subject to restrictions or mandatory labeling conditions under ${rule.regulationName}. ${rule.conditions}`;
            unknowns.push('Compatible concentration unit verification.');
            regulatoryConclusion = 'Restricted / conditional; compliance depends on product sub-category and label warnings.';
          }
        } else {
          status = 'restricted_conditional';
          whySeeingThis = `${rule.conditions} Because exact concentration or sub-category disclosure is missing, full numeric compliance cannot be calculated.`;
          regulatoryConclusion = 'Subject to regulatory conditions / restrictions; verify label warnings and sub-category limits.';
        }
      }
      // Subcase 1D: Allowed with numeric maximum
      else if (rule.prohibitionStatus === 'allowed_with_limit' && rule.maximumValue !== null) {
        if (ing.concentration === null || !ing.unit) {
          // CRITICAL RULE: Never classify as exceeding limit when concentration is unknown!
          status = 'insufficient_data';
          whySeeingThis = `${rule.regulationName} specifies a maximum of ${rule.maximumValue} ${rule.unit}. However, the available product information does not disclose the concentration, so this system cannot determine concentration-based regulatory compliance.`;
          regulatoryConclusion = 'Cannot be determined (concentration unknown).';
        } else {
          const conv = convertUnit(ing.concentration, ing.unit, rule.unit);
          if (!conv.compatible || conv.convertedValue === null || rule.maximumValue <= 0) {
            status = 'insufficient_data';
            unknowns.push(
              `Unit compatibility between supplied (${ing.unit}) and regulated (${rule.unit}) values.`
            );
            whySeeingThis = `Concentration was supplied in ${ing.unit}, while the rule uses ${rule.unit}. Incompatible units prevent deterministic limit calculation.`;
            regulatoryConclusion = 'Cannot be determined due to incompatible units.';
          } else {
            limitUtilizationPercent = Number(
              ((conv.convertedValue / rule.maximumValue) * 100).toFixed(2)
            );
            if (conv.convertedValue > rule.maximumValue) {
              status = 'exceeds_limit';
              whySeeingThis = `Supplied concentration (${ing.concentration} ${ing.unit}) exceeds the applicable limit of ${rule.maximumValue} ${rule.unit} (${limitUtilizationPercent}% utilization) under ${rule.regulationName}.`;
              regulatoryConclusion = `Exceeds applicable limit (${limitUtilizationPercent}% utilization).`;
            } else {
              status = 'within_limit';
              whySeeingThis = `Supplied concentration (${ing.concentration} ${ing.unit}) is within the permitted maximum of ${rule.maximumValue} ${rule.unit} (${limitUtilizationPercent}% utilization) under ${rule.regulationName}.`;
              regulatoryConclusion = `Within permitted limit (${limitUtilizationPercent}% utilization).`;
            }
          }
        }
      }
    }
    // Case 2: No matching regulatory rule for this jurisdiction + category
    else {
      unknowns.push(
        `No curated numeric statutory cap matched for ${jurisdiction} (${category}) in the current rule database.`
      );
      if (
        ing.knownEvidenceNotes &&
        (ing.category === 'Potential irritant' ||
          ing.category === 'Surfactant' ||
          ing.category === 'Fragrance' ||
          ing.category === 'Allergen' ||
          /concern|irritat|sensitiz|restrict|genotox|benzene|banned/i.test(ing.knownEvidenceNotes))
      ) {
        status = 'caution_evidence_note';
        whySeeingThis = `The ingredient was identified on the product label. Scientific sources describe potential exposure or irritation considerations (${ing.knownEvidenceNotes}). However, this does NOT automatically indicate a regulatory violation, and concentration is ${ing.concentration !== null ? `${ing.concentration}${ing.unit}` : 'unknown'}.`;
        regulatoryConclusion = 'Scientific caution / evidence note present; no regulatory violation established.';
      } else {
        status = 'insufficient_data';
        whySeeingThis = `No applicable numeric concentration violation was found in curated ${jurisdiction} rules for ${category}, and ${ing.concentration === null ? 'exact concentration is unavailable' : 'no specific statutory ceiling is defined in the rule set'}.`;
        regulatoryConclusion = 'Insufficient data for deterministic limit check.';
      }
    }

    const confidence: 'High' | 'Medium' | 'Low' =
      rule && rule.curatorStatus === 'verified' && ing.concentration !== null
        ? 'High'
        : rule || ing.verificationStatus === 'verified'
        ? 'Medium'
        : 'Low';

    return {
      ingredientIdentifier: ing.identifier,
      ingredientName: ing.originalName,
      normalizedName: ing.normalizedName,
      status,
      detectedConcentration: ing.concentration,
      detectedUnit: ing.unit,
      permittedMaximum: rule?.maximumValue ?? null,
      permittedUnit: rule?.unit ?? null,
      limitUtilizationPercent,
      applicableRegulation: rule?.regulationName ?? null,
      jurisdiction,
      category,
      conditions: rule?.conditions ?? null,
      prohibitionStatus: rule?.prohibitionStatus ?? null,
      isDemoRule: Boolean(rule?.isDemoRule),
      confidence,
      whySeeingThis,
      knownFacts,
      unknowns,
      regulatoryConclusion,
      evidenceRefs: ingEvidence,
    };
  });

  return {
    findings,
    evidenceCatalog: Array.from(usedEvidenceMap.values()),
  };
}
