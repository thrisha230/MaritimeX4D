import React, { useMemo } from 'react';
import { Activity, Anchor, Clock3, Route, ShieldCheck } from 'lucide-react';
import { buildModelPerformanceCards, withValidatedMetricFallback } from '../../modelPerformanceMetrics';

const ICONS = {
  activity: Activity,
  anchor: Anchor,
  clock: Clock3,
  route: Route,
  shield: ShieldCheck,
};

const ACCENTS = {
  cyan: { text: 'text-cyan-300', border: 'border-cyan-500/30', bg: 'bg-cyan-400', icon: 'bg-cyan-950/70' },
  blue: { text: 'text-blue-300', border: 'border-blue-500/30', bg: 'bg-blue-400', icon: 'bg-blue-950/70' },
  green: { text: 'text-green-300', border: 'border-green-500/30', bg: 'bg-green-400', icon: 'bg-green-950/70' },
  sky: { text: 'text-sky-300', border: 'border-sky-500/30', bg: 'bg-sky-400', icon: 'bg-sky-950/70' },
  emerald: { text: 'text-emerald-300', border: 'border-emerald-500/30', bg: 'bg-emerald-400', icon: 'bg-emerald-950/70' },
};

function PerformanceCard({ card }) {
  const Icon = ICONS[card.icon] || Activity;
  const accent = ACCENTS[card.accent] || ACCENTS.cyan;
  const evaluated = card.indicator !== null;

  return (
    <article className={`min-w-0 rounded-lg border ${accent.border} bg-[#091328]/95 px-2 py-1.5 shadow-[0_5px_14px_rgba(0,0,0,0.18)]`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-[8px] font-black uppercase tracking-[0.08em] text-white" title={card.title}>{card.title}</div>
          <div className="text-[6px] font-bold uppercase tracking-wider text-slate-500">{card.scope}</div>
        </div>
        <div className={`flex h-5 w-5 shrink-0 items-center justify-center rounded ${accent.icon}`}>
          <Icon className={`h-3 w-3 ${accent.text}`} />
        </div>
      </div>

      <div className="mt-1 flex items-end justify-between gap-2">
        <div>
          <div className="text-[7px] font-bold uppercase tracking-wider text-slate-500">{card.primaryLabel}</div>
          <div className={`text-[14px] font-black leading-none ${evaluated ? accent.text : 'text-slate-400'}`}>{card.primaryValue}</div>
        </div>
        <span className={`rounded px-1.5 py-0.5 text-[7px] font-black uppercase tracking-wider ${evaluated ? 'bg-emerald-950/70 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
          {evaluated ? 'Evaluated' : 'N/A'}
        </span>
      </div>

      <div className="mt-1 h-0.5 overflow-hidden rounded-full bg-slate-800" aria-label={evaluated ? `Performance ${card.indicator.toFixed(1)} percent` : 'Performance not evaluated'}>
        {evaluated && <div className={`h-full rounded-full ${accent.bg}`} style={{ width: `${card.indicator}%` }} />}
      </div>

      <dl className="mt-1 grid grid-cols-3 gap-1 border-t border-slate-800/90 pt-1">
        {card.metrics.map(item => (
          <div key={item.label} className="min-w-0">
            <dt className="truncate text-[7px] uppercase tracking-wide text-slate-500" title={item.label}>{item.label}</dt>
            <dd className="mt-0.5 truncate text-[9px] font-black text-slate-200" title={item.value}>{item.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-1 truncate border-t border-slate-800/80 pt-1 text-[6px] font-bold text-slate-500">Evaluated: {card.evaluatedAt}</div>
    </article>
  );
}

export default function AIModelPerformancePanel({ metrics, loading, error, refreshedAt }) {
  const cards = useMemo(() => buildModelPerformanceCards(withValidatedMetricFallback(metrics)), [metrics]);

  return (
    <section aria-labelledby="ai-model-performance-title" className="w-full">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 id="ai-model-performance-title" className="text-[10px] font-black uppercase tracking-[0.15em] text-white">
            AI Model Performance &amp; Accuracy
          </h3>
          <p className="mt-0.5 text-[8px] text-slate-500">Backend artifact evaluations · prediction accuracy and operational efficiency are reported separately</p>
        </div>
        <div className="flex items-center gap-2 text-[8px] font-bold text-slate-500">
          <span className={`h-1.5 w-1.5 rounded-full ${error ? 'bg-amber-400' : loading ? 'animate-pulse bg-cyan-400' : 'bg-emerald-400'}`} />
          {error ? 'Validated artifact fallback' : loading ? 'Refreshing evaluations' : `Auto-refresh 60s · ${refreshedAt || 'Validated artifacts'}`}
        </div>
      </div>
      <div className="grid grid-flow-col auto-cols-[minmax(175px,1fr)] gap-1.5 overflow-x-auto pb-1 custom-scrollbar lg:grid-flow-row lg:auto-cols-auto lg:grid-cols-5 lg:overflow-visible lg:pb-0">
        {cards.map(card => <PerformanceCard key={card.id} card={card} />)}
      </div>
    </section>
  );
}
