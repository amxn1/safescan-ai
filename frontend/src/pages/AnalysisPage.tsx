import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ExternalLink,
  HelpCircle,
  Loader2,
  Package,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { analysisApi, productApi } from '../services/api';
import { getSavedUserConditions, setSavedUserConditions } from '../utils/localHistory';
import type { AnalysisRecord, NormalizedIngredient, ProductSnapshot, RegulatoryFinding } from '../types';
import {
  EvidenceFirewallBanner,
  RegulatoryStatusBadge,
  SourceReliabilityBadge,
} from '../components/StatusBadge';
import { TrustScoreChart } from '../charts/TrustScoreChart';
import { IngredientDetailModal } from '../analysis/IngredientDetailModal';
import { TimelinePanel } from '../timeline/TimelinePanel';
import { ReportPanel } from '../reports/ReportPanel';

type AnalysisTab =
  | 'overview'
  | 'ingredients'
  | 'regulations'
  | 'evidence'
  | 'timeline'
  | 'report';

export function AnalysisPage() {
  const { id } = useParams<{ id: string }>();
  const [analysis, setAnalysis] = useState<AnalysisRecord | null>(null);
  const [timeline, setTimeline] = useState<ProductSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AnalysisTab>('overview');
  const [selectedPair, setSelectedPair] = useState<{
    ingredient: NormalizedIngredient;
    finding: RegulatoryFinding;
  } | null>(null);
  const [allergyInput, setAllergyInput] = useState<string>(() =>
    getSavedUserConditions().join(', ')
  );
  const [checkingAllergy, setCheckingAllergy] = useState(false);

  const handleCheckAllergy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!analysis) return;
    const conditions = allergyInput
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    setSavedUserConditions(conditions);
    setCheckingAllergy(true);
    try {
      const res = await productApi.analyze({
        productId: analysis.productId,
        barcode: analysis.productSnapshotMeta.barcode,
        productName: analysis.productSnapshotMeta.name,
        brand: analysis.productSnapshotMeta.brand,
        category: analysis.productSnapshotMeta.category,
        description: analysis.productSnapshotMeta.description,
        manufacturer: analysis.productSnapshotMeta.manufacturer,
        image: analysis.productSnapshotMeta.image,
        source: analysis.productSnapshotMeta.source,
        jurisdiction: analysis.jurisdiction,
        userConditions: conditions,
        ingredients: analysis.ingredients.map((i) => ({
          rawName: i.originalName,
          concentration: i.concentration,
          unit: (i.unit as '%' | 'mg/kg' | 'ppm' | 'mg/L' | null) || null,
          concentrationSource:
            (i.concentrationSource as
              | 'label_disclosed'
              | 'user_supplied'
              | 'demo_sample'
              | 'unknown') || 'unknown',
        })),
      });
      setAnalysis(res.analysis);
    } finally {
      setCheckingAllergy(false);
    }
  };

  const fetchAnalysis = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await analysisApi.getById(id);
      setAnalysis(res.analysis);
      setTimeline(res.timeline);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Could not load analysis record.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalysis();
  }, [id]);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center py-20 text-slate-500 gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-teal-700" />
          <p className="text-sm">Loading product evidence &amp; deterministic analysis...</p>
        </div>
      </DashboardLayout>
    );
  }

  if (error || !analysis) {
    return (
      <DashboardLayout>
        <div className="bg-white rounded-xl border border-rose-200 p-8 text-center space-y-4">
          <AlertCircle className="h-8 w-8 text-rose-600 mx-auto" />
          <p className="text-sm text-rose-800 font-medium">{error || 'Analysis not found.'}</p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={fetchAnalysis}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
            <Link
              to="/scan"
              className="px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold"
            >
              Back to Scanner
            </Link>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const meta = analysis.productSnapshotMeta;
  const counts = analysis.summaryCounts;

  const openModalForFinding = (f: RegulatoryFinding) => {
    const ing =
      analysis.ingredients.find((i) => i.identifier === f.ingredientIdentifier) ||
      analysis.ingredients[0];
    if (ing) setSelectedPair({ ingredient: ing, finding: f });
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-teal-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </Link>
          <span className="text-xs text-slate-400 font-mono">
            Screened: {new Date(analysis.createdAt).toLocaleString()}
          </span>
        </div>

        {/* Top Product Summary Header */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            {meta.image ? (
              <img
                src={meta.image}
                alt={meta.name}
                className="h-20 w-20 rounded-xl object-cover border border-slate-200 bg-slate-50 shrink-0"
              />
            ) : (
              <div className="h-20 w-20 rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                <Package className="h-8 w-8" />
              </div>
            )}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{meta.name}</h1>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold uppercase">
                  {meta.category}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 text-xs font-semibold">
                  Jurisdiction: {analysis.jurisdiction}
                </span>
              </div>
              <p className="text-sm text-slate-600">
                Brand: <strong className="text-slate-800">{meta.brand}</strong>
                {meta.barcode && (
                  <span className="ml-3 font-mono text-xs text-slate-500">
                    Barcode: {meta.barcode}
                  </span>
                )}
              </p>
              {meta.description && (
                <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 max-w-2xl">
                  <strong className="text-slate-900">Product Description:</strong>{' '}
                  {meta.description}
                </p>
              )}
              <p className="text-xs text-slate-500">
                Source: {meta.source} • Product Info Reliability:{' '}
                <strong className="font-mono text-slate-700">{meta.completenessScore}/100</strong>{' '}
                (completeness metric, not safety)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 bg-slate-50 rounded-xl border border-slate-200 px-5 py-3 shrink-0">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Evidence &amp; Trust Score
              </div>
              <div className="text-xs text-slate-500">Evidence quality, not safety</div>
            </div>
            <div className="text-3xl font-extrabold font-mono text-teal-700">
              {analysis.trustScore.overall}
              <span className="text-sm font-normal text-slate-400">/100</span>
            </div>
          </div>
        </div>

        <EvidenceFirewallBanner />

        {/* Navigation Tabs */}
        <div className="flex overflow-x-auto border-b border-slate-200 bg-white rounded-t-xl px-2">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'ingredients', label: `Ingredients (${analysis.ingredients.length})` },
              { id: 'regulations', label: 'Regulations' },
              { id: 'evidence', label: `Evidence (${analysis.evidence.length})` },
              { id: 'timeline', label: `Timeline (${timeline.length})` },
              { id: 'report', label: 'Report' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-3 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 transition-colors ${
                activeTab === t.id
                  ? 'border-teal-700 text-teal-800'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Interactive Allergy / Condition Checker */}
            <form
              onSubmit={handleCheckAllergy}
              className="bg-white rounded-xl border border-teal-200 p-5 space-y-3"
            >
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Check This Product Against Your Allergy or Condition
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Type any allergy or skin/health condition (e.g. <span className="font-mono">fragrance, SLS, fluoride, sensitive teeth, eczema, strawberry</span>) to check if it conflicts and compare viable e-commerce alternatives.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={allergyInput}
                  onChange={(e) => setAllergyInput(e.target.value)}
                  placeholder="Write your allergy or condition here..."
                  className="flex-1 min-w-[240px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <button
                  type="submit"
                  disabled={checkingAllergy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-60"
                >
                  {checkingAllergy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Checking...
                    </>
                  ) : (
                    <>
                      <Search className="h-4 w-4" />
                      Check Allergy
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Quick Listed Ingredients Preview */}
            {analysis.ingredients.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Detected Ingredients ({analysis.ingredients.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('ingredients')}
                    className="text-xs font-semibold text-teal-700 hover:underline"
                  >
                    Inspect full details →
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.ingredients.map((ing, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-xs text-slate-800"
                    >
                      {ing.normalizedName}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Personal Allergy & Condition Compatibility Screening */}
            {analysis.personalCompatibility && (
              <div
                className={`rounded-xl border p-6 space-y-4 ${
                  analysis.personalCompatibility.status === 'attention_flagged'
                    ? 'border-rose-300 bg-rose-50/70'
                    : analysis.personalCompatibility.status === 'insufficient_ingredient_data'
                    ? 'border-amber-300 bg-amber-50/70'
                    : 'border-emerald-300 bg-emerald-50/70'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      Personal Allergy &amp; Condition Check (
                      {analysis.personalCompatibility.userConditions.join(', ')})
                    </div>
                    <h3 className="text-base font-bold text-slate-900">
                      {analysis.personalCompatibility.headline}
                    </h3>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {analysis.personalCompatibility.summary}
                    </p>
                  </div>
                </div>

                {analysis.personalCompatibility.matchedConflicts.length > 0 && (
                  <div className="space-y-2">
                    {analysis.personalCompatibility.matchedConflicts.map((m, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg bg-white border border-rose-200 p-3 text-xs space-y-1"
                      >
                        <div className="font-semibold text-rose-900">
                          {m.ingredient} ↔ {m.userCondition}
                        </div>
                        <p className="text-slate-700">{m.reason}</p>
                      </div>
                    ))}
                  </div>
                )}

                <p className="text-[11px] text-slate-600">
                  {analysis.personalCompatibility.disclaimer}
                </p>
              </div>
            )}

            {/* Condition-Viable Alternatives & E-Commerce Comparison */}
            {analysis.viableAlternatives && analysis.viableAlternatives.length > 0 && (
              <div className="bg-white rounded-xl border border-teal-200 p-6 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Condition-Viable Alternatives &amp; E-Commerce Comparison
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Screened against your selected allergies/conditions across open product
                    databases. Always verify the live ingredient label on the e-commerce product
                    page before ordering.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {analysis.viableAlternatives.map((alt, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                    >
                      <div>
                        <div className="font-bold text-sm text-slate-900">{alt.productName}</div>
                        <div className="text-xs text-slate-500">
                          {alt.brand} • {alt.source}
                        </div>
                      </div>

                      <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                        {alt.compatibilityNote}
                      </p>

                      {alt.sampleIngredients.length > 0 && (
                        <div className="text-[11px] text-slate-600">
                          <strong>Sample listed ingredients:</strong>{' '}
                          {alt.sampleIngredients.join(', ')}
                          {alt.ingredientsCount > alt.sampleIngredients.length ? '…' : ''}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2 pt-1">
                        {alt.ecommerceLinks.map((link) => (
                          <a
                            key={link.store}
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-teal-800 hover:border-teal-600 hover:bg-teal-50"
                          >
                            {link.store}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Risk / Attention Summary */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Overall Assessment
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                    {analysis.overallAssessment}
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
                  <div className="text-xs font-medium text-emerald-900">🟢 Within limits</div>
                  <div className="text-2xl font-bold font-mono text-emerald-800 mt-1">
                    {counts.withinLimit}
                  </div>
                </div>
                <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3">
                  <div className="text-xs font-medium text-rose-900">🔴 Exceedances</div>
                  <div className="text-2xl font-bold font-mono text-rose-800 mt-1">
                    {counts.exceedsLimit}
                  </div>
                </div>
                <div className="rounded-lg border border-orange-200 bg-orange-50/70 p-3">
                  <div className="text-xs font-medium text-orange-900">🟠 Restricted</div>
                  <div className="text-2xl font-bold font-mono text-orange-800 mt-1">
                    {counts.restrictedConditional}
                  </div>
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3">
                  <div className="text-xs font-medium text-amber-900">🟡 Evidence cautions</div>
                  <div className="text-2xl font-bold font-mono text-amber-800 mt-1">
                    {counts.cautionEvidenceNote}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-100/70 p-3">
                  <div className="text-xs font-medium text-slate-700">⚪ Insufficient data</div>
                  <div className="text-2xl font-bold font-mono text-slate-800 mt-1">
                    {counts.insufficientData}
                  </div>
                </div>
              </div>
            </div>

            {/* Literature-Documented Sensitivity & Condition Considerations */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Documented Sensitivities &amp; Condition Considerations
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    General skin, allergy, or population advisories documented in regulatory and
                    scientific literature for the listed ingredients. Informational screening only —
                    not a medical diagnosis.
                  </p>
                </div>
              </div>

              {!analysis.conditionConsiderations ||
              analysis.conditionConsiderations.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No specific condition or allergen advisories matched for the verified ingredients
                  in this product. Unknown or undisclosed concentrations still apply.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {analysis.conditionConsiderations.map((c, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-slate-900">
                          {c.conditionOrGroup}
                        </span>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                          {c.evidenceBasis.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="text-xs text-teal-800 font-medium">
                        Linked ingredient(s): {c.affectedIngredients.join(', ')}
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{c.summary}</p>
                      <p className="text-[11px] text-slate-500 border-t border-amber-200/60 pt-2">
                        <strong>Unknown / Context:</strong> {c.unknownFactors}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* AI Explanation Panel */}
              <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-teal-700" />
                    Explainable Analysis Summary
                  </h3>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                    Structured Evidence Engine
                  </span>
                </div>

                <p className="text-sm text-slate-800 leading-relaxed">
                  {analysis.aiExplanation.summary}
                </p>

                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700 space-y-1">
                  <div className="font-semibold text-slate-900">Why this matters</div>
                  <p>{analysis.aiExplanation.whyThisMatters}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3">
                    <div className="font-semibold text-emerald-900 mb-1">Verified / Known</div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-700">
                      {analysis.aiExplanation.knownFacts.map((k, i) => (
                        <li key={i}>{k}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="font-semibold text-slate-800 mb-1">Unknown / Missing</div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-600">
                      {analysis.aiExplanation.unknowns.map((u, i) => (
                        <li key={i}>{u}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-3 text-xs text-teal-950">
                  <strong>Recommended Next Step:</strong>{' '}
                  {analysis.aiExplanation.recommendedNextStep}
                </div>
              </div>

              <TrustScoreChart score={analysis.trustScore} />
            </div>
          </div>
        )}

        {/* INGREDIENTS TAB */}
        {activeTab === 'ingredients' && (
          <div className="space-y-6">
            {/* Ingredient Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {analysis.regulatoryFindings.map((f, idx) => {
                const ing = analysis.ingredients[idx];
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => openModalForFinding(f)}
                    className="text-left bg-white rounded-xl border border-slate-200 p-4 hover:border-teal-500 hover:shadow-xs transition-all space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900 text-sm">{f.normalizedName}</div>
                        <div className="text-[11px] text-slate-500">{ing?.function}</div>
                      </div>
                      <RegulatoryStatusBadge status={f.status} />
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-100">
                      <div>
                        <span className="text-slate-400 block">Concentration</span>
                        <span className="font-mono font-semibold text-slate-800">
                          {f.detectedConcentration !== null
                            ? `${f.detectedConcentration}${f.detectedUnit}`
                            : 'Unknown'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Permitted Max</span>
                        <span className="font-mono font-semibold text-slate-800">
                          {f.permittedMaximum !== null
                            ? `${f.permittedMaximum}${f.permittedUnit}`
                            : 'Insufficient data'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-teal-700 font-medium pt-1">
                      <span className="inline-flex items-center gap-1">
                        <HelpCircle className="h-3.5 w-3.5" />
                        Why am I seeing this?
                      </span>
                      <span>View details →</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Structured Ingredient Table (Section 24) */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-sm text-slate-900">
                Ingredient Verification Table
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-3">Ingredient</th>
                      <th className="px-4 py-3">Function</th>
                      <th className="px-4 py-3">Concentration</th>
                      <th className="px-4 py-3">Regulatory Limit</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Evidence</th>
                      <th className="px-4 py-3">Confidence</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analysis.regulatoryFindings.map((f, idx) => {
                      const ing = analysis.ingredients[idx];
                      return (
                        <tr
                          key={idx}
                          onClick={() => openModalForFinding(f)}
                          className="hover:bg-slate-50 cursor-pointer"
                        >
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            {f.normalizedName}
                            {f.isDemoRule && (
                              <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-purple-100 text-purple-800">
                                DEMO
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-slate-600 max-w-[200px] truncate">
                            {ing?.function}
                          </td>
                          <td className="px-4 py-3 font-mono">
                            {f.detectedConcentration !== null
                              ? `${f.detectedConcentration} ${f.detectedUnit}`
                              : 'Unknown'}
                          </td>
                          <td className="px-4 py-3 font-mono">
                            {f.permittedMaximum !== null
                              ? `${f.permittedMaximum} ${f.permittedUnit}`
                              : 'Unknown'}
                            {f.limitUtilizationPercent !== null && (
                              <span className="block text-[11px] text-teal-700">
                                {f.limitUtilizationPercent}% util.
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <RegulatoryStatusBadge status={f.status} />
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {f.evidenceRefs.length} source(s)
                          </td>
                          <td className="px-4 py-3 font-medium">{f.confidence}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* REGULATIONS TAB */}
        {activeTab === 'regulations' && (
          <div className="space-y-4">
            {analysis.regulatoryFindings.map((f, idx) => (
              <div
                key={idx}
                className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900">{f.normalizedName}</h3>
                    {f.isDemoRule && (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-purple-100 text-purple-800">
                        Demonstration Rule
                      </span>
                    )}
                  </div>
                  <RegulatoryStatusBadge status={f.status} />
                </div>

                {f.limitUtilizationPercent !== null && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-mono">
                      <span>
                        Detected: {f.detectedConcentration} {f.detectedUnit} / Max:{' '}
                        {f.permittedMaximum} {f.permittedUnit}
                      </span>
                      <span
                        className={
                          f.limitUtilizationPercent > 100
                            ? 'text-rose-700 font-bold'
                            : 'text-emerald-700 font-bold'
                        }
                      >
                        Utilization: {f.limitUtilizationPercent}%
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          f.limitUtilizationPercent > 100 ? 'bg-rose-600' : 'bg-emerald-600'
                        }`}
                        style={{ width: `${Math.min(100, f.limitUtilizationPercent)}%` }}
                      />
                    </div>
                  </div>
                )}

                <p className="text-xs text-slate-700 leading-relaxed">{f.whySeeingThis}</p>
                {f.applicableRegulation && (
                  <div className="text-xs text-slate-500">
                    Rule: <strong className="text-slate-700">{f.applicableRegulation}</strong>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* EVIDENCE TAB */}
        {activeTab === 'evidence' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">
              Retrieved Evidence &amp; Source Reliability
            </h3>
            {analysis.evidence.length === 0 ? (
              <p className="text-xs text-slate-500">No curated sources matched this ingredient set.</p>
            ) : (
              <div className="space-y-3">
                {analysis.evidence.map((ev, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-slate-200 p-4 flex flex-col gap-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-sm text-slate-900">{ev.title}</div>
                      <SourceReliabilityBadge type={ev.type} reliability={ev.reliability} />
                    </div>
                    <div className="text-xs text-slate-500">
                      Publisher: {ev.publisher} • Accessed: {ev.accessedDate}
                      {ev.publishedDate ? ` • Published: ${ev.publishedDate}` : ''}
                    </div>
                    {ev.excerpt && <p className="text-xs text-slate-700">{ev.excerpt}</p>}
                    <a
                      href={ev.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline w-fit"
                    >
                      Open Source Reference <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TIMELINE TAB */}
        {activeTab === 'timeline' && <TimelinePanel snapshots={timeline} />}

        {/* REPORT TAB */}
        {activeTab === 'report' && <ReportPanel analysis={analysis} />}
      </div>

      {selectedPair && (
        <IngredientDetailModal
          ingredient={selectedPair.ingredient}
          finding={selectedPair.finding}
          onClose={() => setSelectedPair(null)}
        />
      )}
    </DashboardLayout>
  );
}
