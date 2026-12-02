import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  ShieldAlert,
  ShieldCheck,
  Star,
} from 'lucide-react';
import type { RegulatoryStatus, SourceType } from '../types';

const STATUS_CONFIG: Record<
  RegulatoryStatus,
  { label: string; dot: string; classes: string; Icon: typeof CheckCircle2 }
> = {
  within_limit: {
    label: 'Within Limit',
    dot: 'bg-emerald-500',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Icon: CheckCircle2,
  },
  exceeds_limit: {
    label: 'Exceeds / Prohibited',
    dot: 'bg-rose-500',
    classes: 'bg-rose-50 text-rose-800 border-rose-200',
    Icon: AlertOctagon,
  },
  restricted_conditional: {
    label: 'Restricted / Conditional',
    dot: 'bg-orange-500',
    classes: 'bg-orange-50 text-orange-800 border-orange-200',
    Icon: ShieldAlert,
  },
  caution_evidence_note: {
    label: 'Caution / Evidence Note',
    dot: 'bg-amber-500',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: AlertTriangle,
  },
  insufficient_data: {
    label: 'Insufficient Data',
    dot: 'bg-slate-400',
    classes: 'bg-slate-100 text-slate-700 border-slate-300',
    Icon: HelpCircle,
  },
};

export function RegulatoryStatusBadge({ status }: { status: RegulatoryStatus }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.insufficient_data;
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      {cfg.label}
    </span>
  );
}

const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
  official_government: 'Official Government',
  scientific_publication: 'Scientific Publication',
  manufacturer_documentation: 'Manufacturer Docs',
  recognized_database: 'Recognized Database',
  general_website: 'General Website',
  unverified_source: 'Unverified / Demo Source',
};

export function SourceReliabilityBadge({
  type,
  reliability,
}: {
  type: SourceType;
  reliability: 1 | 2 | 3 | 4 | 5;
}) {
  return (
    <div className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700">
      <span className="font-medium">{SOURCE_TYPE_LABELS[type]}</span>
      <span className="flex items-center gap-0.5 text-amber-500" title={`${reliability}/5 reliability`}>
        {Array.from({ length: 5 }).map((_, i) => (
          <Star
            key={i}
            className={`h-3 w-3 ${i < reliability ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`}
          />
        ))}
      </span>
    </div>
  );
}

export function EvidenceFirewallBanner() {
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-teal-200 bg-teal-50/70 px-3.5 py-2 text-xs text-teal-900">
      <ShieldCheck className="h-4 w-4 shrink-0 text-teal-700" />
      <span>
        <strong className="font-semibold">Evidence Firewall:</strong> Regulatory results are
        calculated using structured rules. AI is used only to explain retrieved evidence.
      </span>
    </div>
  );
}
