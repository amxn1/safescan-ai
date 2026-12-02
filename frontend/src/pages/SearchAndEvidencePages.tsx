import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Clock,
  ExternalLink,
  FileText,
  GitCompare,
  Loader2,
  Search,
  Trash2,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { analysisApi, productApi, referenceApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  deleteLocalScanHistory,
  getLocalScanHistory,
  getPreferredJurisdiction,
  setPreferredJurisdiction,
} from '../utils/localHistory';
import type {
  AnalysisRecord,
  EvidenceSource,
  Jurisdiction,
  LocalScanHistoryItem,
  ProductLookupResult,
  RegulationRule,
} from '../types';
import { SourceReliabilityBadge } from '../components/StatusBadge';

export function SearchPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [products, setProducts] = useState<ProductLookupResult[]>([]);
  const [ingredients, setIngredients] = useState<Array<{ identifier: string; name: string; category: string; function: string }>>([]);
  const [loading, setLoading] = useState(false);

  const runSearch = async (q: string) => {
    if (!q.trim()) return;
    setLoading(true);
    try {
      const [prodRes, ingRes] = await Promise.all([
        productApi.search(q),
        referenceApi.listIngredients(q),
      ]);
      setProducts(prodRes.products);
      setIngredients(ingRes.ingredients || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initial = searchParams.get('q');
    if (initial) {
      setQuery(initial);
      runSearch(initial);
    }
  }, [searchParams]);

  const handleAnalyzeDirect = async (p: ProductLookupResult) => {
    const res = await productApi.analyze({
      productId: p._id,
      barcode: p.barcode,
      productName: p.name,
      brand: p.brand,
      category: p.category,
      source: p.source,
      jurisdiction: getPreferredJurisdiction(),
      ingredients:
        p.ingredients.length > 0
          ? p.ingredients.map((i) => ({ rawName: i }))
          : [{ rawName: 'Water' }],
    });
    navigate(`/analysis/${res.analysis._id}`);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Global Product &amp; Ingredient Search</h1>
          <p className="text-sm text-slate-600 mt-1">
            Search Open Food Facts, SafeScan curated products, and normalized ingredient records.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(query);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by product name, brand, barcode, or ingredient (e.g., Niacinamide, Tartrazine)..."
            className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            Search
          </button>
        </form>

        {products.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Product Matches</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {products.map((p, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="font-semibold text-sm text-slate-900">{p.name}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {p.brand} • {p.category} • {p.source}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAnalyzeDirect(p)}
                    className="px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 shrink-0"
                  >
                    Analyze
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {ingredients.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Ingredient Reference Matches</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {ingredients.map((ing) => (
                <div
                  key={ing.identifier}
                  className="bg-white rounded-xl border border-slate-200 p-4 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-slate-900">{ing.name}</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {ing.category}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{ing.function}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export function AnalysesHistoryPage() {
  const { user } = useAuth();
  const [serverAnalyses, setServerAnalyses] = useState<AnalysisRecord[]>([]);
  const [localHistory, setLocalHistory] = useState<LocalScanHistoryItem[]>(() =>
    getLocalScanHistory()
  );
  const [compareIds, setCompareIds] = useState<string[]>([]);

  useEffect(() => {
    if (user) {
      analysisApi
        .list()
        .then((res) => setServerAnalyses(res.analyses))
        .catch(() => {});
    }
  }, [user]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(-2)
    );
  };

  const handleDeleteLocal = (id: string) => {
    setLocalHistory(deleteLocalScanHistory(id));
  };

  const handleDeleteServer = async (id: string) => {
    await analysisApi.remove(id);
    setServerAnalyses((prev) => prev.filter((a) => a._id !== id));
  };

  const comparedLocal = localHistory.filter((i) => compareIds.includes(i.analysisId));

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Analyses &amp; Scan History</h1>
          <p className="text-sm text-slate-600 mt-1">
            Review saved analyses, manage local scan history, or compare two scans side by side.
          </p>
        </div>

        {comparedLocal.length === 2 && (
          <div className="bg-white rounded-xl border border-teal-200 p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-teal-900">
              <GitCompare className="h-4 w-4" />
              Side-by-Side Comparison
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {comparedLocal.map((c) => (
                <div key={c.analysisId} className="rounded-lg border border-slate-200 p-4 space-y-1">
                  <div className="font-bold text-sm text-slate-900">{c.productName}</div>
                  <div>Brand: {c.brand}</div>
                  <div>Category: {c.category} • Jurisdiction: {c.jurisdiction}</div>
                  <div>Trust Score: <strong className="font-mono">{c.trustScore}/100</strong></div>
                  <div>Ingredients: {c.ingredientCount}</div>
                  <div>Assessment: <strong>{c.overallAssessment}</strong></div>
                </div>
              ))}
            </div>
          </div>
        )}

        {user && serverAnalyses.length > 0 && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-sm">
              Authenticated Cloud Analyses
            </div>
            <div className="divide-y divide-slate-100">
              {serverAnalyses.map((a) => (
                <div
                  key={a._id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <Link
                      to={`/analysis/${a._id}`}
                      className="font-semibold text-sm text-slate-900 hover:text-teal-700"
                    >
                      {a.productSnapshotMeta.name}
                    </Link>
                    <div className="text-xs text-slate-500">
                      {new Date(a.createdAt).toLocaleString()} • {a.jurisdiction} • Trust{' '}
                      {a.trustScore.overall}/100
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/analysis/${a._id}`}
                      className="px-3 py-1 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50"
                    >
                      View
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDeleteServer(a._id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-sm">
            Local Scan History (Browser)
          </div>
          {localHistory.length === 0 ? (
            <div className="p-6 text-xs text-slate-500">No local scan history recorded yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {localHistory.map((item) => (
                <div
                  key={item.analysisId}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <Link
                      to={`/analysis/${item.analysisId}`}
                      className="font-semibold text-sm text-slate-900 hover:text-teal-700"
                    >
                      {item.productName}
                    </Link>
                    <div className="text-xs text-slate-500">
                      {new Date(item.scannedAt).toLocaleString()} • {item.category} • Trust{' '}
                      {item.trustScore}/100 • {item.overallAssessment}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleCompare(item.analysisId)}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-medium ${
                        compareIds.includes(item.analysisId)
                          ? 'border-teal-600 bg-teal-50 text-teal-800'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      {compareIds.includes(item.analysisId) ? 'Selected' : 'Compare'}
                    </button>
                    <Link
                      to={`/analysis/${item.analysisId}`}
                      className="px-3 py-1 rounded-lg bg-teal-700 text-white text-xs font-semibold"
                    >
                      View
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDeleteLocal(item.analysisId)}
                      className="p-1.5 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

export function EvidencePage() {
  const [query, setQuery] = useState('Phenoxyethanol');
  const [jurisdiction, setJurisdiction] = useState<Jurisdiction>('IN');
  const [sources, setSources] = useState<EvidenceSource[]>([]);
  const [rules, setRules] = useState<RegulationRule[]>([]);
  const [disclaimer, setDisclaimer] = useState('');
  const [loading, setLoading] = useState(false);

  const runResearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    try {
      const [resData, regData] = await Promise.all([
        referenceApi.research(query, jurisdiction),
        referenceApi.searchRegulations({ q: query }),
      ]);
      setSources(resData.sources || []);
      setDisclaimer(resData.disclaimer || '');
      setRules(regData.regulations || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runResearch();
  }, []);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Evidence &amp; Regulatory Research</h1>
          <p className="text-sm text-slate-600 mt-1">
            Query curated FSSAI, CDSCO, EU 1223/2009 rules and authoritative scientific references.
          </p>
        </div>

        <form onSubmit={runResearch} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ingredient or additive (e.g. Salicylic Acid, Tartrazine, Phenoxyethanol)"
            className="flex-1 min-w-[220px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm"
          />
          <select
            value={jurisdiction}
            onChange={(e) => setJurisdiction(e.target.value as Jurisdiction)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
          >
            <option value="IN">India</option>
            <option value="EU">EU</option>
            <option value="US">US</option>
            <option value="GLOBAL">Global</option>
          </select>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800"
          >
            {loading ? 'Researching...' : 'Search Evidence'}
          </button>
        </form>

        {disclaimer && (
          <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-600">
            {disclaimer}
          </div>
        )}

        {rules.length > 0 && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Matching Deterministic Rules</h2>
            <div className="space-y-2">
              {rules.map((r) => (
                <div key={r.ruleId} className="rounded-lg border border-slate-200 p-3 text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">
                      {r.ingredientName} ({r.jurisdiction} • {r.category})
                    </span>
                    <span className="font-mono text-teal-800 font-semibold">
                      {r.maximumValue !== null ? `Max: ${r.maximumValue} ${r.unit}` : r.prohibitionStatus}
                    </span>
                  </div>
                  <div className="text-slate-600">{r.conditions}</div>
                  <div className="text-slate-400">
                    {r.regulationName} • Last verified {r.lastVerified}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-3">
          {sources.map((s, idx) => (
            <div key={idx} className="bg-white rounded-xl border border-slate-200 p-4 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-sm text-slate-900">{s.title}</span>
                <SourceReliabilityBadge type={s.type} reliability={s.reliability} />
              </div>
              <div className="text-xs text-slate-500">
                {s.publisher} • Accessed {s.accessedDate}
              </div>
              {s.excerpt && <p className="text-xs text-slate-700">{s.excerpt}</p>}
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
              >
                Open source <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}

export function TimelineDirectoryPage() {
  const history = getLocalScanHistory();
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Product Risk Timeline</h1>
          <p className="text-sm text-slate-600 mt-1">
            Select a previously scanned product to inspect formulation and regulatory changes over
            time.
          </p>
        </div>
        {history.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            No products scanned yet. Run a scan to start tracking changes over time.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {history.map((h) => (
              <Link
                key={h.analysisId}
                to={`/analysis/${h.analysisId}`}
                className="bg-white rounded-xl border border-slate-200 p-4 hover:border-teal-500 transition-colors flex items-center justify-between"
              >
                <div>
                  <div className="font-semibold text-sm text-slate-900">{h.productName}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {h.brand} • Last scanned {new Date(h.scannedAt).toLocaleDateString()}
                  </div>
                </div>
                <Clock className="h-4 w-4 text-teal-700" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export function ReportsDirectoryPage() {
  const { user } = useAuth();
  const [reports, setReports] = useState<
    Array<{ _id: string; analysisId: string; title: string; content: string; createdAt: string }>
  >([]);

  useEffect(() => {
    if (user) {
      analysisApi
        .listReports()
        .then((res) => setReports(res.reports))
        .catch(() => {});
    }
  }, [user]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Generated Assessment Reports</h1>
          <p className="text-sm text-slate-600 mt-1">
            Neutral, evidence-backed screening reports exported from product analyses.
          </p>
        </div>

        {!user ? (
          <div className="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-600">
            Sign in to access saved cloud reports, or open any product analysis and use the{' '}
            <strong>Report</strong> tab to edit, copy, or export a PDF directly.
          </div>
        ) : reports.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            No saved reports yet. Open any analysis and click Download PDF under the Report tab.
          </div>
        ) : (
          <div className="space-y-3">
            {reports.map((r) => (
              <div
                key={r._id}
                className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-teal-700" />
                  <div>
                    <div className="font-semibold text-sm text-slate-900">{r.title}</div>
                    <div className="text-xs text-slate-500">
                      Generated {new Date(r.createdAt).toLocaleString()}
                    </div>
                  </div>
                </div>
                <Link
                  to={`/analysis/${r.analysisId}`}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50"
                >
                  Open Analysis
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export function ProfileAndSettingsPage({ mode }: { mode: 'profile' | 'settings' }) {
  const { user } = useAuth();
  const [jurisdiction, setJurisdiction] = useState<Jurisdiction>(getPreferredJurisdiction());
  const [saved, setSaved] = useState(false);

  const saveSettings = () => {
    setPreferredJurisdiction(jurisdiction);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <DashboardLayout>
      <div className="max-w-2xl space-y-6">
        <h1 className="text-2xl font-bold text-slate-900">
          {mode === 'profile' ? 'User Profile' : 'Platform Settings'}
        </h1>

        {mode === 'profile' ? (
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3 text-sm">
            {user ? (
              <>
                <div>
                  <span className="text-slate-500">Name:</span>{' '}
                  <strong className="text-slate-900">{user.name}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Email:</span>{' '}
                  <strong className="text-slate-900">{user.email}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Role:</span>{' '}
                  <strong className="capitalize text-slate-900">{user.role}</strong>
                </div>
              </>
            ) : (
              <p className="text-slate-600">
                You are currently browsing as a guest.{' '}
                <Link to="/login" className="text-teal-700 font-semibold underline">
                  Sign in
                </Link>{' '}
                to sync analyses and reports to your account.
              </p>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Default Regulatory Screening Jurisdiction
              </label>
              <select
                value={jurisdiction}
                onChange={(e) => setJurisdiction(e.target.value as Jurisdiction)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="IN">India (FSSAI / CDSCO &amp; BIS)</option>
                <option value="EU">European Union (EFSA / EC 1223/2009)</option>
                <option value="US">United States</option>
                <option value="GLOBAL">Global Reference</option>
              </select>
            </div>
            <button
              type="button"
              onClick={saveSettings}
              className="px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800"
            >
              Save Preferences
            </button>
            {saved && <p className="text-xs text-emerald-700">Preferences saved.</p>}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
