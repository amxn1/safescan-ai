import type { IAnalysis } from '../models/Analysis.js';

export const REPORT_LIMITATIONS_TEXT =
  'This report is an information and screening aid. It is not laboratory verification, medical advice, legal advice or a definitive determination of manufacturer liability.';

export function generateNeutralReportContent(analysis: IAnalysis): {
  title: string;
  content: string;
  structuredData: Record<string, unknown>;
} {
  const meta = analysis.productSnapshotMeta;
  const dateStr = new Date(analysis.createdAt || Date.now()).toISOString().split('T')[0];

  const lines: string[] = [];
  lines.push('PRODUCT ASSESSMENT REPORT');
  lines.push('=========================');
  lines.push('');
  lines.push('PRODUCT INFORMATION');
  lines.push(`Product: ${meta.name}`);
  lines.push(`Brand: ${meta.brand}`);
  lines.push(`Category: ${meta.category}`);
  lines.push(`Barcode: ${meta.barcode || 'Not provided'}`);
  lines.push(`Jurisdiction Screened: ${analysis.jurisdiction}`);
  lines.push(`Analysis Date: ${dateStr}`);
  lines.push(`Evidence & Trust Score: ${analysis.trustScore.overall}/100 (Evidence quality metric, not safety score)`);
  lines.push(`Overall Assessment: ${analysis.overallAssessment}`);
  lines.push('');
  lines.push('FINDINGS');
  lines.push('--------');

  analysis.regulatoryFindings.forEach((f, idx) => {
    lines.push(`${idx + 1}. ${f.normalizedName} (Label: ${f.ingredientName})`);
    lines.push(
      `   Concentration: ${
        f.detectedConcentration !== null ? `${f.detectedConcentration} ${f.detectedUnit}` : 'Unknown'
      }`
    );
    lines.push(
      `   Applicable Maximum: ${
        f.permittedMaximum !== null ? `${f.permittedMaximum} ${f.permittedUnit}` : 'Not specified / Insufficient data'
      }`
    );
    if (f.limitUtilizationPercent !== null) {
      lines.push(`   Limit Utilization: ${f.limitUtilizationPercent}%`);
    }
    lines.push(`   Status: ${f.status.replace(/_/g, ' ')}`);
    lines.push(`   Explanation: ${f.whySeeingThis}`);
    if (f.applicableRegulation) {
      lines.push(`   Regulation Reference: ${f.applicableRegulation}`);
    }
    lines.push('');
  });

  lines.push('UNKNOWN INFORMATION');
  lines.push('-------------------');
  if (analysis.unknowns.length === 0) {
    lines.push('- No major missing label metadata flagged; batch laboratory verification remains unperformed.');
  } else {
    for (const u of analysis.unknowns) {
      lines.push(`- ${u}`);
    }
  }
  lines.push('');

  lines.push('SOURCE REFERENCES');
  lines.push('-----------------');
  if (analysis.evidence.length === 0) {
    lines.push('- No authoritative sources linked.');
  } else {
    analysis.evidence.forEach((ev, i) => {
      lines.push(
        `${i + 1}. ${ev.title} | Publisher: ${ev.publisher} | URL: ${ev.url} | Accessed: ${ev.accessedDate} | Reliability: ${ev.reliability}/5`
      );
    });
  }
  lines.push('');
  lines.push('LIMITATIONS');
  lines.push('-----------');
  lines.push(REPORT_LIMITATIONS_TEXT);

  return {
    title: `Product Assessment Report — ${meta.name}`,
    content: lines.join('\n'),
    structuredData: {
      product: meta,
      jurisdiction: analysis.jurisdiction,
      analysisDate: dateStr,
      trustScore: analysis.trustScore,
      overallAssessment: analysis.overallAssessment,
      findings: analysis.regulatoryFindings,
      unknowns: analysis.unknowns,
      sources: analysis.evidence,
      limitations: REPORT_LIMITATIONS_TEXT,
    },
  };
}
