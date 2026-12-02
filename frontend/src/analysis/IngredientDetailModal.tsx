import { ExternalLink, HelpCircle, X } from 'lucide-react';
import type { NormalizedIngredient, RegulatoryFinding } from '../types';
import { RegulatoryStatusBadge, SourceReliabilityBadge } from '../components/StatusBadge';

interface IngredientDetailModalProps {
  ingredient: NormalizedIngredient;
  finding: RegulatoryFinding;
  onClose: () => void;
}

export function IngredientDetailModal({
  ingredient,
  finding,
  onClose,
}: IngredientDetailModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">{finding.normalizedName}</h2>
              <RegulatoryStatusBadge status={finding.status} />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Label name: <span className="font-medium text-slate-700">{ingredient.originalName}</span>{' '}
              • Category: <span className="font-medium text-slate-700">{ingredient.category}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-sm">
          {/* Identifiers & Function */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 rounded-xl p-4 border border-slate-200">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                Identifier / CAS / INS
              </div>
              <div className="font-mono text-xs text-slate-900 mt-1">
                ID: {ingredient.identifier}
                {ingredient.casNumber ? ` • CAS ${ingredient.casNumber}` : ''}
                {ingredient.insOrENumber ? ` • ${ingredient.insOrENumber}` : ''}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                Function &amp; Match Confidence
              </div>
              <div className="text-xs text-slate-900 mt-1">
                {ingredient.function} ({finding.confidence} confidence)
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                Detected Concentration
              </div>
              <div className="font-mono text-xs font-semibold text-slate-900 mt-1">
                {finding.detectedConcentration !== null
                  ? `${finding.detectedConcentration} ${finding.detectedUnit}`
                  : 'Unknown (not disclosed)'}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                Permitted Maximum ({finding.jurisdiction})
              </div>
              <div className="font-mono text-xs font-semibold text-slate-900 mt-1">
                {finding.permittedMaximum !== null
                  ? `${finding.permittedMaximum} ${finding.permittedUnit}`
                  : 'Not specified / Insufficient data'}
                {finding.limitUtilizationPercent !== null && (
                  <span className="ml-2 text-teal-700">
                    ({finding.limitUtilizationPercent}% utilization)
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Why am I seeing this? */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
            <div className="flex items-center gap-2 font-semibold text-amber-950 text-xs uppercase tracking-wider">
              <HelpCircle className="h-4 w-4 text-amber-700" />
              Why am I seeing this?
            </div>
            <p className="text-xs text-slate-800 leading-relaxed">{finding.whySeeingThis}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="bg-white/80 rounded-lg p-3 border border-amber-200/70">
                <div className="text-[11px] font-semibold text-emerald-800 uppercase">Known</div>
                <ul className="mt-1 space-y-1 text-xs text-slate-700 list-disc pl-4">
                  {finding.knownFacts.map((k, i) => (
                    <li key={i}>{k}</li>
                  ))}
                </ul>
              </div>
              <div className="bg-white/80 rounded-lg p-3 border border-amber-200/70">
                <div className="text-[11px] font-semibold text-slate-600 uppercase">Unknown</div>
                {finding.unknowns.length === 0 ? (
                  <p className="mt-1 text-xs text-slate-500">No major data gaps flagged.</p>
                ) : (
                  <ul className="mt-1 space-y-1 text-xs text-slate-700 list-disc pl-4">
                    {finding.unknowns.map((u, i) => (
                      <li key={i}>{u}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="text-xs font-medium text-slate-900 pt-1">
              Regulatory conclusion: {finding.regulatoryConclusion}
            </div>
          </div>

          {/* Applicable Regulation */}
          {finding.applicableRegulation && (
            <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-900">
                  Applicable Regulation: {finding.applicableRegulation}
                </div>
                {finding.isDemoRule && (
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-purple-100 text-purple-800">
                    Demo Rule Only
                  </span>
                )}
              </div>
              {finding.conditions && (
                <p className="text-xs text-slate-600">{finding.conditions}</p>
              )}
            </div>
          )}

          {/* Evidence & Citations */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Source References &amp; Scientific Evidence
            </h3>
            {finding.evidenceRefs.length === 0 ? (
              <p className="text-xs text-slate-500">
                No linked source references for this entry. Use the Evidence Research tool to look
                up publications.
              </p>
            ) : (
              <div className="space-y-2">
                {finding.evidenceRefs.map((ev, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-slate-200 p-3 flex flex-col gap-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">{ev.title}</span>
                      <SourceReliabilityBadge type={ev.type} reliability={ev.reliability} />
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {ev.publisher} • Accessed {ev.accessedDate}
                    </div>
                    {ev.excerpt && <p className="text-xs text-slate-600">{ev.excerpt}</p>}
                    <a
                      href={ev.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline w-fit"
                    >
                      View source <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
