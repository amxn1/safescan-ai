import { useState } from 'react';
import { jsPDF } from 'jspdf';
import { Check, Copy, Download, Edit3, FileText, Loader2 } from 'lucide-react';
import { analysisApi } from '../services/api';
import type { AnalysisRecord } from '../types';

export function ReportPanel({ analysis }: { analysis: AnalysisRecord }) {
  const [content, setContent] = useState<string>(() => buildInitialText(analysis));
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  function buildInitialText(a: AnalysisRecord): string {
    const meta = a.productSnapshotMeta;
    const dateStr = new Date(a.createdAt || Date.now()).toISOString().split('T')[0];
    const lines: string[] = [
      'PRODUCT ASSESSMENT REPORT',
      '=========================',
      '',
      'PRODUCT INFORMATION',
      `Product: ${meta.name}`,
      `Brand: ${meta.brand}`,
      `Category: ${meta.category}`,
      `Barcode: ${meta.barcode || 'Not provided'}`,
      `Jurisdiction Screened: ${a.jurisdiction}`,
      `Analysis Date: ${dateStr}`,
      `Evidence & Trust Score: ${a.trustScore.overall}/100 (Evidence quality metric, not safety score)`,
      `Overall Assessment: ${a.overallAssessment}`,
      '',
      'FINDINGS',
      '--------',
    ];

    a.regulatoryFindings.forEach((f, idx) => {
      lines.push(`${idx + 1}. ${f.normalizedName} (Label: ${f.ingredientName})`);
      lines.push(
        `   Concentration: ${
          f.detectedConcentration !== null
            ? `${f.detectedConcentration} ${f.detectedUnit}`
            : 'Unknown'
        }`
      );
      lines.push(
        `   Applicable maximum: ${
          f.permittedMaximum !== null
            ? `${f.permittedMaximum} ${f.permittedUnit}`
            : 'Not specified / Insufficient data'
        }`
      );
      if (f.limitUtilizationPercent !== null) {
        lines.push(`   Limit Utilization: ${f.limitUtilizationPercent}%`);
      }
      lines.push(`   Status: ${f.status.replace(/_/g, ' ')}`);
      lines.push(`   Explanation: ${f.whySeeingThis}`);
      if (f.applicableRegulation) {
        lines.push(`   Evidence: ${f.applicableRegulation}`);
      }
      lines.push('');
    });

    lines.push('SOURCE REFERENCES');
    lines.push('-----------------');
    a.evidence.forEach((ev, idx) => {
      lines.push(
        `${idx + 1}. ${ev.title} | ${ev.publisher} | ${ev.url} | Accessed ${ev.accessedDate}`
      );
    });
    lines.push('');
    lines.push('LIMITATIONS');
    lines.push('-----------');
    lines.push(
      'This report is an information and screening aid. It is not laboratory verification, medical advice, legal advice or a definitive determination of manufacturer liability.'
    );

    return lines.join('\n');
  }

  const handleCopy = async () => {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveToServer = async () => {
    setSaving(true);
    setSavedNotice(null);
    try {
      await analysisApi.generateReport(analysis._id, content);
      setSavedNotice('Report saved to your SafeScan archive.');
    } catch {
      setSavedNotice('Could not persist report to archive; PDF & Copy remain available.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = async () => {
    // Also record generation if possible
    handleSaveToServer();

    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const margin = 44;
    const maxWidth = doc.internal.pageSize.getWidth() - margin * 2;
    const pageHeight = doc.internal.pageSize.getHeight();

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('SafeScan AI — Product Assessment Report', margin, 48);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);

    const wrappedLines = doc.splitTextToSize(content, maxWidth);
    let y = 74;
    for (const line of wrappedLines) {
      if (y > pageHeight - 44) {
        doc.addPage();
        y = 48;
      }
      doc.text(line, margin, y);
      y += 13;
    }

    const slug = analysis.productSnapshotMeta.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 40);
    doc.save(`safescan-report-${slug || 'product'}.pdf`);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FileText className="h-4 w-4 text-teal-700" />
            Product Assessment Report (Neutral Screening Aid)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Structured neutral summary suitable for consumer records or regulatory inquiry
            preparation.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setEditing(!editing)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Edit3 className="h-3.5 w-3.5" />
            {editing ? 'Preview Report' : 'Edit Report'}
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy Report'}
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            Download PDF
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs text-teal-900">
          {savedNotice}
        </div>
      )}

      {editing ? (
        <textarea
          rows={20}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full rounded-xl border border-slate-300 p-4 text-xs font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-teal-600"
        />
      ) : (
        <pre className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-xs font-mono text-slate-800 whitespace-pre-wrap leading-relaxed overflow-x-auto">
          {content}
        </pre>
      )}
    </div>
  );
}
