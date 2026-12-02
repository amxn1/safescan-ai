import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  FileText,
  FlaskConical,
  ScanBarcode,
  ShieldCheck,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { analysisApi } from '../services/api';
import { getLocalScanHistory } from '../utils/localHistory';
import type { AnalysisRecord, LocalScanHistoryItem } from '../types';

export function DashboardPage() {
  const { user } = useAuth();
  const [serverAnalyses, setServerAnalyses] = useState<AnalysisRecord[]>([]);
  const [reportsCount, setReportsCount] = useState(0);
  const [localHistory, setLocalHistory] = useState<LocalScanHistoryItem[]>(() =>
    getLocalScanHistory()
  );

  useEffect(() => {
    setLocalHistory(getLocalScanHistory());
    if (user) {
      analysisApi
        .list()
        .then((res) => setServerAnalyses(res.analyses))
        .catch(() => {});
      analysisApi
        .listReports()
        .then((res) => setReportsCount(res.reports.length))
        .catch(() => {});
    }
  }, [user]);

  const combinedRows =
    serverAnalyses.length > 0
      ? serverAnalyses.map((a) => ({
          id: a._id,
          name: a.productSnapshotMeta.name,
          brand: a.productSnapshotMeta.brand,
          category: a.productSnapshotMeta.category,
          trustScore: a.trustScore.overall,
          status: a.overallAssessment,
          date: a.createdAt,
          findingsCount: a.evidence.length,
          attention:
            a.summaryCounts.exceedsLimit > 0 || a.summaryCounts.restrictedConditional > 0,
        }))
      : localHistory.map((h) => ({
          id: h.analysisId,
          name: h.productName,
          brand: h.brand,
          category: h.category,
          trustScore: h.trustScore,
          status: h.overallAssessment,
          date: h.scannedAt,
          findingsCount: h.ingredientCount,
          attention:
            h.overallAssessment.includes('issue') ||
            h.overallAssessment.includes('Review'),
        }));

  const uniqueProducts = new Set(combinedRows.map((r) => r.name.toLowerCase())).size;
  const totalEvidenceFindings = combinedRows.reduce((acc, r) => acc + r.findingsCount, 0);
  const attentionRows = combinedRows.filter((r) => r.attention);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {user ? `Welcome back, ${user.name}` : 'SafeScan AI Dashboard'}
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Consumer regulatory screening overview, recent analyses, and items requiring
              attention.
            </p>
          </div>
          <Link
            to="/scan"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800"
          >
            <ScanBarcode className="h-4 w-4" />
            New Product Scan
          </Link>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Scans', value: combinedRows.length, icon: ScanBarcode },
            { label: 'Products Analyzed', value: uniqueProducts, icon: FlaskConical },
            {
              label: 'Evidence-backed Findings',
              value: totalEvidenceFindings,
              icon: Activity,
            },
            { label: 'Reports Generated', value: reportsCount, icon: FileText },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="bg-white rounded-xl border border-slate-200 p-5 flex items-center justify-between"
              >
                <div>
                  <div className="text-xs font-medium text-slate-500">{card.label}</div>
                  <div className="text-2xl font-extrabold font-mono text-slate-900 mt-1">
                    {card.value}
                  </div>
                </div>
                <div className="h-10 w-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent Analyses */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Recent Analyses</h2>
              <Link
                to="/analyses"
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                View All →
              </Link>
            </div>

            {combinedRows.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <ShieldCheck className="h-8 w-8 text-slate-300 mx-auto" />
                <p className="text-sm text-slate-500">
                  No scans recorded yet. Scan a product or run a demonstration scenario.
                </p>
                <Link
                  to="/scan"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold"
                >
                  Scan First Product
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Trust Score</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {combinedRows.slice(0, 8).map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <Link
                            to={`/analysis/${row.id}`}
                            className="font-semibold text-slate-900 hover:text-teal-700"
                          >
                            {row.name}
                          </Link>
                          <div className="text-[11px] text-slate-400">{row.brand}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-500 font-mono">
                          {new Date(row.date).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 capitalize text-slate-700">{row.category}</td>
                        <td className="px-4 py-3 font-mono font-bold text-teal-700">
                          {row.trustScore}/100
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            to={`/analysis/${row.id}`}
                            className="inline-flex items-center gap-1 text-slate-700 hover:text-teal-700 font-medium"
                          >
                            {row.status}
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Attention Required */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <h2 className="text-sm font-bold text-slate-900">Attention Required</h2>
            </div>

            {attentionRows.length === 0 ? (
              <p className="text-xs text-slate-500 leading-relaxed">
                No scanned products currently show verified exceedances or restricted
                ingredients.
              </p>
            ) : (
              <div className="space-y-2.5">
                {attentionRows.slice(0, 5).map((item) => (
                  <Link
                    key={item.id}
                    to={`/analysis/${item.id}`}
                    className="block rounded-lg border border-amber-200 bg-amber-50/50 p-3 hover:bg-amber-50 transition-colors"
                  >
                    <div className="text-xs font-semibold text-slate-900">{item.name}</div>
                    <div className="text-[11px] text-amber-900 mt-0.5">{item.status}</div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
