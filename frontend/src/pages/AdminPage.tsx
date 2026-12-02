import React, { useEffect, useState } from 'react';
import { Plus, Shield, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { adminApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { Jurisdiction, ProductCategory, RegulationRule } from '../types';

export function AdminPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    totalRules: 0,
    pendingReviews: 0,
    totalIngredients: 0,
    totalEvidence: 0,
  });
  const [rules, setRules] = useState<RegulationRule[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    ingredientId: '',
    ingredientName: '',
    jurisdiction: 'IN' as Jurisdiction,
    category: 'skincare' as ProductCategory,
    maximumValue: '',
    unit: '%',
    prohibitionStatus: 'allowed_with_limit' as
      | 'allowed_with_limit'
      | 'restricted'
      | 'prohibited'
      | 'insufficient_data',
    conditions: '',
    regulationName: '',
    source: '',
    sourceUrl: 'https://cdsco.gov.in/',
    effectiveFrom: '2026-01-01',
    reviewDate: '2027-06-01',
    version: '1.0.0',
  });

  const loadData = async () => {
    try {
      const res = await adminApi.overview();
      setStats(res.stats);
      setRules(res.regulations);
      setError(null);
    } catch {
      setError('Admin curator access required.');
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      loadData();
    }
  }, [user]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await adminApi.createRule({
        ...form,
        maximumValue: form.maximumValue !== '' ? Number(form.maximumValue) : null,
      });
      setForm({
        ...form,
        ingredientId: '',
        ingredientName: '',
        maximumValue: '',
        conditions: '',
        regulationName: '',
        source: '',
      });
      await loadData();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Failed to create regulatory rule.';
      setError(msg);
    }
  };

  const toggleActive = async (rule: RegulationRule) => {
    await adminApi.updateRule(rule._id, { isActive: !rule.isActive });
    await loadData();
  };

  const handleDelete = async (ruleId: string) => {
    await adminApi.deleteRule(ruleId);
    await loadData();
  };

  if (!user || user.role !== 'admin') {
    return (
      <DashboardLayout>
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-2">
          <Shield className="h-8 w-8 text-slate-400 mx-auto" />
          <h1 className="text-lg font-bold text-slate-900">Curator / Admin Access Required</h1>
          <p className="text-xs text-slate-500">
            Sign in with an Admin / Curator account to manage deterministic regulatory rules.
          </p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Regulatory Rule Management (Curator Console)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Add, verify, version, or disable deterministic rules. Every rule requires a verified
            source, effective date, and review date.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Regulatory Rules', value: stats.totalRules },
            { label: 'Pending Reviews', value: stats.pendingReviews },
            { label: 'Curated Ingredients', value: stats.totalIngredients },
            { label: 'Evidence Sources', value: stats.totalEvidence },
          ].map((c) => (
            <div key={c.label} className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">{c.label}</div>
              <div className="text-2xl font-bold font-mono text-slate-900 mt-1">{c.value}</div>
            </div>
          ))}
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            {error}
          </div>
        )}

        {/* Create Rule Form */}
        <form
          onSubmit={handleCreate}
          className="bg-white rounded-xl border border-slate-200 p-6 space-y-4"
        >
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Plus className="h-4 w-4 text-teal-700" />
            Add Verified Regulatory Rule
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input
              required
              placeholder="Ingredient ID (e.g. phenoxyethanol)"
              value={form.ingredientId}
              onChange={(e) => setForm({ ...form, ingredientId: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <input
              required
              placeholder="Ingredient Name"
              value={form.ingredientName}
              onChange={(e) => setForm({ ...form, ingredientName: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <select
              value={form.jurisdiction}
              onChange={(e) => setForm({ ...form, jurisdiction: e.target.value as Jurisdiction })}
              className="rounded-lg border border-slate-300 px-3 py-2 bg-white"
            >
              <option value="IN">IN</option>
              <option value="EU">EU</option>
              <option value="US">US</option>
              <option value="GLOBAL">GLOBAL</option>
            </select>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as ProductCategory })}
              className="rounded-lg border border-slate-300 px-3 py-2 bg-white"
            >
              <option value="food">food</option>
              <option value="cosmetics">cosmetics</option>
              <option value="skincare">skincare</option>
              <option value="haircare">haircare</option>
              <option value="personal_care">personal_care</option>
            </select>
            <select
              value={form.prohibitionStatus}
              onChange={(e) =>
                setForm({
                  ...form,
                  prohibitionStatus: e.target.value as typeof form.prohibitionStatus,
                })
              }
              className="rounded-lg border border-slate-300 px-3 py-2 bg-white"
            >
              <option value="allowed_with_limit">Allowed with limit</option>
              <option value="restricted">Restricted / Conditional</option>
              <option value="prohibited">Prohibited</option>
              <option value="insufficient_data">Insufficient data</option>
            </select>
            <div className="flex gap-2">
              <input
                type="number"
                step="any"
                placeholder="Max value (blank if none)"
                value={form.maximumValue}
                onChange={(e) => setForm({ ...form, maximumValue: e.target.value })}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2"
              />
              <input
                placeholder="Unit"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-20 rounded-lg border border-slate-300 px-2 py-2"
              />
            </div>
            <input
              required
              placeholder="Regulation Name"
              value={form.regulationName}
              onChange={(e) => setForm({ ...form, regulationName: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <input
              required
              placeholder="Official Publisher / Source"
              value={form.source}
              onChange={(e) => setForm({ ...form, source: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <input
              required
              type="url"
              placeholder="Official Source URL"
              value={form.sourceUrl}
              onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <input
            required
            placeholder="Statutory conditions & labeling requirements"
            value={form.conditions}
            onChange={(e) => setForm({ ...form, conditions: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800"
          >
            Save Rule
          </button>
        </form>

        {/* Rules Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Ingredient</th>
                  <th className="px-4 py-3">Jurisdiction / Cat</th>
                  <th className="px-4 py-3">Limit</th>
                  <th className="px-4 py-3">Regulation</th>
                  <th className="px-4 py-3">Last Verified</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rules.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {r.ingredientName}
                      {r.isDemoRule && (
                        <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-purple-100 text-purple-800">
                          DEMO
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {r.jurisdiction} • {r.category}
                    </td>
                    <td className="px-4 py-3 font-mono">
                      {r.maximumValue !== null ? `${r.maximumValue} ${r.unit}` : r.prohibitionStatus}
                    </td>
                    <td className="px-4 py-3 max-w-[240px] truncate">{r.regulationName}</td>
                    <td className="px-4 py-3 font-mono">{r.lastVerified}</td>
                    <td className="px-4 py-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleActive(r)}
                        className={`px-2 py-1 rounded border text-[11px] font-medium ${
                          r.isActive
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-slate-100 text-slate-500'
                        }`}
                      >
                        {r.isActive ? 'Active' : 'Disabled'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(r._id)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
