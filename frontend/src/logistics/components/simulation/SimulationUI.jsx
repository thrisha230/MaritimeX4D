import React from 'react';
import { AlertTriangle, CheckCircle2, RotateCcw, ShieldCheck, Sparkles, X, XCircle } from 'lucide-react';

export function SimulationModeBanner({ title, approved = false }) {
  return (
    <div className={`rounded-xl px-4 py-2.5 flex items-center justify-between gap-4 ${
      approved ? 'bg-emerald-950/55 text-emerald-200' : 'bg-cyan-950/55 text-cyan-100'
    }`}>
      <div className="flex items-center gap-3">
        {approved ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <AlertTriangle className="w-4 h-4 text-cyan-300" />}
        <div>
          <div className="text-sm font-black uppercase tracking-[0.12em]">
            {approved ? 'Operator Approved Simulation Plan' : title}
          </div>
          <div className="mt-1 text-sm opacity-75">Simulation mode — not live. Hypothetical scenario; live operational data remains unchanged.</div>
        </div>
      </div>
      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-black tracking-wider ${
        approved ? 'bg-emerald-500/20 text-emerald-300' : 'bg-cyan-500/20 text-cyan-300'
      }`}>{approved ? 'OPERATOR APPROVED' : 'SIMULATED'}</span>
    </div>
  );
}

export function BeforeAfterComparison({
  title = 'Before vs After',
  rows = [],
  beforeLabel = 'Live',
  afterLabel = 'Simulated',
}) {
  return (
    <div className="rounded-xl bg-[#091326] p-4 h-full">
      <div className="text-sm font-black uppercase tracking-[0.12em] text-white">{title}</div>
      <div className="mt-3 space-y-1.5">
        <div className="grid grid-cols-[1fr_1fr_18px_1fr] gap-2 px-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          <span>Metric</span><span>{beforeLabel}</span><span /><span>{afterLabel}</span>
        </div>
        {rows.map(row => (
          <div key={row.label} className="grid grid-cols-[1fr_1fr_18px_1fr] items-center gap-2 rounded-lg bg-[#070D1E]/65 px-2.5 py-2 text-sm">
            <span className="text-slate-400">{row.label}</span>
            <span className={`font-bold truncate ${row.beforeTone === 'danger' ? 'text-red-400' : row.beforeTone === 'caution' ? 'text-amber-300' : 'text-white'}`}>{row.before}</span>
            <span className="text-slate-600">→</span>
            <span className={`font-black truncate ${row.tone === 'worse' ? 'text-amber-300' : row.tone === 'neutral' ? 'text-cyan-300' : 'text-emerald-300'}`}>
              {row.after}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AIRecommendationCard({ title = 'AI Recommended Plan', children }) {
  return (
    <div className="rounded-xl bg-teal-950/35 p-4 h-full">
      <div className="flex items-center gap-2 text-sm font-black uppercase tracking-[0.12em] text-teal-300">
        <Sparkles className="w-4 h-4" /> {title}
      </div>
      <div className="mt-2 text-base leading-relaxed text-slate-200 font-sans">{children}</div>
      <div className="mt-2 text-xs text-slate-500">Decision support only. Projected outcomes are estimates, not guarantees.</div>
    </div>
  );
}

export function SimulationActions({ onApprove, onCompare, onReset, onExit, approveLabel = 'Approve Plan' }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={onApprove} className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-slate-950 text-sm font-black uppercase tracking-wider flex items-center gap-1.5">
        <ShieldCheck className="w-4 h-4" /> {approveLabel}
      </button>
      {onCompare && <button type="button" onClick={onCompare} className="px-4 py-2.5 rounded-lg bg-cyan-950/70 hover:bg-cyan-900/70 text-cyan-300 text-sm font-bold uppercase">Compare Strategies</button>}
      <button type="button" onClick={onReset} className="px-4 py-2.5 rounded-lg bg-[#101B31] hover:bg-[#17243D] text-slate-300 text-sm font-bold uppercase flex items-center gap-1.5">
        <RotateCcw className="w-3.5 h-3.5" /> Reset
      </button>
      <button type="button" onClick={onExit} className="px-4 py-2.5 rounded-lg text-slate-400 hover:text-white text-sm font-bold uppercase flex items-center gap-1.5">
        <XCircle className="w-3.5 h-3.5" /> Exit Simulation
      </button>
    </div>
  );
}

export function ApprovalConfirmationModal({ open, title, rows = [], onCancel, onConfirm }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[200] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onCancel(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="simulation-confirmation-title" className="w-full max-w-md rounded-2xl bg-[#091326] shadow-[0_30px_100px_rgba(0,0,0,0.7)] p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div id="simulation-confirmation-title" className="text-sm font-black uppercase tracking-[0.12em] text-white">{title}</div>
            <div className="mt-1.5 text-sm text-amber-300">Operator approval of a proposed plan only. No vessel control command will be sent.</div>
          </div>
          <button type="button" aria-label="Close confirmation" onClick={onCancel} className="text-slate-500 hover:text-white"><X className="w-4 h-4" /></button>
        </div>
        <div className="mt-4 space-y-1.5">
          {rows.map(row => (
            <div key={row.label} className="flex items-center justify-between gap-4 rounded-lg bg-[#070D1E] px-3 py-2.5 text-sm">
              <span className="text-slate-400">{row.label}</span>
              <strong className="text-white text-right">{row.value}</strong>
            </div>
          ))}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="px-4 py-2.5 rounded-lg text-sm font-bold uppercase text-slate-300 hover:bg-slate-800">Cancel</button>
          <button type="button" onClick={onConfirm} className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-slate-950 text-sm font-black uppercase flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" /> Confirm Approval
          </button>
        </div>
      </div>
    </div>
  );
}
