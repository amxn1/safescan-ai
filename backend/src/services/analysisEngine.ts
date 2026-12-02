import type {
  AnalysisSummaryCounts,
  OverallAssessment,
  RegulatoryFinding,
  TimelineChange,
} from '../types/index.js';
import type { IProductSnapshot } from '../models/ProductSnapshot.js';

export function buildSummaryCounts(findings: RegulatoryFinding[]): AnalysisSummaryCounts {
  const counts: AnalysisSummaryCounts = {
    withinLimit: 0,
    exceedsLimit: 0,
    restrictedConditional: 0,
    cautionEvidenceNote: 0,
    insufficientData: 0,
  };

  for (const f of findings) {
    switch (f.status) {
      case 'within_limit':
        counts.withinLimit++;
        break;
      case 'exceeds_limit':
        counts.exceedsLimit++;
        break;
      case 'restricted_conditional':
        counts.restrictedConditional++;
        break;
      case 'caution_evidence_note':
        counts.cautionEvidenceNote++;
        break;
      case 'insufficient_data':
      default:
        counts.insufficientData++;
        break;
    }
  }

  return counts;
}

export function determineOverallAssessment(counts: AnalysisSummaryCounts): OverallAssessment {
  if (counts.exceedsLimit > 0) {
    return 'Verified regulatory issue detected';
  }
  if (counts.restrictedConditional > 0 || counts.cautionEvidenceNote > 0) {
    return 'Review Recommended';
  }
  if (counts.withinLimit > 0 && counts.insufficientData === 0) {
    return 'Verified information available';
  }
  return 'Insufficient evidence for a complete assessment';
}

export function computeTimelineDiff(
  previous: IProductSnapshot | null,
  current: {
    productName: string;
    brand: string;
    category: string;
    ingredients: string[];
    regulatoryStatuses: Array<{ ingredient: string; status: string }>;
    evidenceUrls: string[];
    trustScore: number;
  }
): TimelineChange[] {
  if (!previous) return [];

  const changes: TimelineChange[] = [];
  const prevIngSet = new Set(previous.ingredients.map((i) => i.toLowerCase()));
  const currIngSet = new Set(current.ingredients.map((i) => i.toLowerCase()));

  const added = current.ingredients.filter((i) => !prevIngSet.has(i.toLowerCase()));
  const removed = previous.ingredients.filter((i) => !currIngSet.has(i.toLowerCase()));

  if (added.length > 0) {
    changes.push({
      type: 'ingredient_added',
      label: `Added ${added.length} ingredient(s)`,
      previousValue: previous.ingredients.length,
      currentValue: current.ingredients.length,
      details: `Added: ${added.join(', ')}`,
    });
  }

  if (removed.length > 0) {
    changes.push({
      type: 'ingredient_removed',
      label: `Removed ${removed.length} ingredient(s)`,
      previousValue: previous.ingredients.length,
      currentValue: current.ingredients.length,
      details: `Removed: ${removed.join(', ')}`,
    });
  }

  if (
    previous.productName !== current.productName ||
    previous.brand !== current.brand ||
    previous.category !== current.category
  ) {
    changes.push({
      type: 'product_info_changed',
      label: 'Product metadata updated',
      previousValue: `${previous.productName} (${previous.category})`,
      currentValue: `${current.productName} (${current.category})`,
      details: 'Product name, brand, or category changed compared to previous snapshot.',
    });
  }

  const prevStatusMap = new Map(
    (previous.regulatoryStatuses || []).map((s) => [s.ingredient.toLowerCase(), s.status])
  );
  for (const currStat of current.regulatoryStatuses) {
    const prevStat = prevStatusMap.get(currStat.ingredient.toLowerCase());
    if (prevStat && prevStat !== currStat.status) {
      changes.push({
        type: 'regulatory_rule_changed',
        label: `Regulatory status changed for ${currStat.ingredient}`,
        previousValue: prevStat,
        currentValue: currStat.status,
        details: `${currStat.ingredient}: ${prevStat} -> ${currStat.status}`,
      });
    }
  }

  const prevEvSet = new Set(previous.evidenceUrls || []);
  const newEvCount = current.evidenceUrls.filter((u) => !prevEvSet.has(u)).length;
  if (newEvCount > 0 || current.evidenceUrls.length !== prevEvSet.size) {
    changes.push({
      type: 'evidence_source_changed',
      label: 'Evidence sources updated',
      previousValue: prevEvSet.size,
      currentValue: current.evidenceUrls.length,
      details: `${newEvCount} new evidence source(s) linked in this analysis.`,
    });
  }

  if (Math.abs(previous.trustScore - current.trustScore) >= 3) {
    changes.push({
      type: 'trust_score_changed',
      label: 'Evidence & Trust Score shifted',
      previousValue: previous.trustScore,
      currentValue: current.trustScore,
      details: `Trust Score moved from ${previous.trustScore}/100 to ${current.trustScore}/100.`,
    });
  }

  return changes;
}
