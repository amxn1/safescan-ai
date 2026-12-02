import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import type { TrustScoreBreakdown } from '../types';
import { Info } from 'lucide-react';

export function TrustScoreChart({ score }: { score: TrustScoreBreakdown }) {
  const data = [
    { metric: 'Product Identity', value: score.productIdentity },
    { metric: 'Ingredient Data', value: score.ingredientData },
    { metric: 'Regulatory Evidence', value: score.regulatoryEvidence },
    { metric: 'Scientific Evidence', value: score.scientificEvidence },
    { metric: 'Concentrations', value: score.concentrationAvailability },
  ];

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Evidence &amp; Trust Score</h3>
          <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
            <Info className="h-3.5 w-3.5 text-teal-700 shrink-0" />
            <span>{score.disclaimer}</span>
          </p>
        </div>
        <div className="text-right">
          <div className="text-3xl font-extrabold font-mono text-teal-700">
            {score.overall}
            <span className="text-sm font-medium text-slate-400">/100</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="72%" data={data}>
              <PolarGrid stroke="#e2e8f0" />
              <PolarAngleAxis dataKey="metric" tick={{ fontSize: 11, fill: '#475569' }} />
              <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
              <Radar
                name="Evidence Score"
                dataKey="value"
                stroke="#0f766e"
                fill="#0f766e"
                fillOpacity={0.22}
              />
              <Tooltip />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        <div className="space-y-3">
          {data.map((d) => (
            <div key={d.metric} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-slate-700">{d.metric}</span>
                <span className="font-mono font-semibold text-slate-900">{d.value}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-teal-600 transition-all duration-500"
                  style={{ width: `${d.value}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
