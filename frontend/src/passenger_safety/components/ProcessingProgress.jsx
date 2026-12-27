import React from 'react';
import SafetyStatusBadge from './SafetyStatusBadge';

export default function ProcessingProgress({ job }) {
  if (!job) return null;
  return (
    <div className="space-y-2 rounded-lg border border-[#1E293B] bg-[#0B132B]/80 p-3">
      <div className="flex items-center justify-between"><span className="truncate text-[10px] font-bold text-white">{job.original_filename}</span><SafetyStatusBadge value={job.status} /></div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-900"><div className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all" style={{ width: `${Math.max(2, job.progress_pct || 0)}%` }} /></div>
      <div className="flex justify-between text-[9px] text-slate-500"><span>Job {job.id}</span><span>{job.progress_pct || 0}%</span></div>
      {job.model_status?.inference_mode === 'hosted' && <p className="text-[10px] text-cyan-300">Roboflow Cloud inference</p>}
      {job.error_message && <p className="rounded border border-red-500/30 bg-red-950/40 p-2 text-[10px] text-red-300">{job.error_message}</p>}
    </div>
  );
}

