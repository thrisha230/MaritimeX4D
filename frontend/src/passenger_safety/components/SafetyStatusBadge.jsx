import React from 'react';

const colors = {
  COMPLETED: 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300',
  PROCESSING: 'border-cyan-500/40 bg-cyan-950/60 text-cyan-300',
  PENDING: 'border-amber-500/40 bg-amber-950/60 text-amber-300',
  FAILED: 'border-red-500/40 bg-red-950/60 text-red-300',
  CRITICAL: 'border-red-500/40 bg-red-950/60 text-red-300',
  HIGH: 'border-orange-500/40 bg-orange-950/60 text-orange-300',
  MEDIUM: 'border-amber-500/40 bg-amber-950/60 text-amber-300',
  LOW: 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300',
  AI_DETECTED: 'border-purple-500/40 bg-purple-950/60 text-purple-300',
  OPERATOR_ACKNOWLEDGED: 'border-cyan-500/40 bg-cyan-950/60 text-cyan-300',
  WEARING: 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300',
  NOT_WEARING: 'border-red-500/40 bg-red-950/60 text-red-300',
  UNKNOWN: 'border-amber-500/40 bg-amber-950/60 text-amber-300',
};

export default function SafetyStatusBadge({ value }) {
  const key = String(value || 'UNKNOWN').toUpperCase();
  return <span className={`inline-flex rounded border px-2 py-0.5 text-[9px] font-black tracking-wider ${colors[key] || 'border-slate-600 bg-slate-900 text-slate-300'}`}>{key.replaceAll('_', ' ')}</span>;
}
