import { Bell, Clock, GitCommitHorizontal } from 'lucide-react';
import type { ProductSnapshot } from '../types';

export function TimelinePanel({ snapshots }: { snapshots: ProductSnapshot[] }) {
  if (snapshots.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        No historical snapshots recorded for this product yet. Re-scan this product later to track
        formulation, rule, or evidence changes over time.
      </div>
    );
  }

  const ordered = [...snapshots].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const latestChanges = ordered[0]?.changesFromPrevious || [];

  return (
    <div className="space-y-4">
      {latestChanges.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-950">
            <Bell className="h-4 w-4 text-amber-700" />
            Product information changed since your previous scan.
          </div>
          <div className="space-y-1.5">
            {latestChanges.map((ch, idx) => (
              <div
                key={idx}
                className="rounded-lg bg-white/80 border border-amber-200/70 px-3 py-2 text-xs text-slate-800"
              >
                <span className="font-semibold">{ch.label}:</span> {ch.details}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-5">
          <Clock className="h-4 w-4 text-teal-700" />
          Product Risk &amp; Evidence Timeline ({ordered.length} snapshot{ordered.length > 1 ? 's' : ''})
        </h3>

        <div className="relative pl-6 border-l-2 border-slate-200 space-y-6">
          {ordered.map((snap, idx) => (
            <div key={snap._id} className="relative">
              <span className="absolute -left-[31px] top-1 h-4 w-4 rounded-full bg-teal-600 ring-4 ring-white flex items-center justify-center">
                <GitCommitHorizontal className="h-2.5 w-2.5 text-white" />
              </span>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-900">
                    {new Date(snap.createdAt).toLocaleString()} • {snap.jurisdiction}
                    {idx === 0 && (
                      <span className="ml-2 px-2 py-0.5 rounded bg-teal-100 text-teal-800 text-[10px] font-bold uppercase">
                        Latest
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-mono font-semibold text-slate-700">
                    Trust Score: {snap.trustScore}/100 • {snap.ingredients.length} ingredients
                  </div>
                </div>

                <div className="text-xs text-slate-600">
                  Assessment: <span className="font-medium text-slate-900">{snap.analysisStatus}</span>
                </div>

                {snap.changesFromPrevious.length > 0 && (
                  <div className="pt-1 space-y-1">
                    {snap.changesFromPrevious.map((c, ci) => (
                      <div key={ci} className="text-xs text-amber-800">
                        • <strong>{c.label}</strong> — {c.details}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
