import React from 'react';

export default function SafetyPage({ title, subtitle, icon: Icon, actions, children }) {
  return (
    <div className="min-h-full bg-[#070D1E] p-4 font-mono text-slate-100 sm:p-6">
      <div className="mx-auto max-w-[1600px] space-y-4">
        <header className="page-header page-header-success gap-4">
          <div className="flex items-center gap-3">
            {Icon && <div className="rounded-lg border border-emerald-400/40 bg-emerald-500/10 p-2"><Icon className="h-5 w-5 text-emerald-300" /></div>}
            <div>
              <h1 className="text-sm font-black uppercase tracking-[0.18em] text-white">{title}</h1>
              <p className="mt-1 text-[10px] text-slate-400">{subtitle}</p>
            </div>
          </div>
          {actions}
        </header>
        {children}
      </div>
    </div>
  );
}

export function Panel({ title, subtitle, action, children, className = '' }) {
  return (
    <section className={`glass-panel rounded-xl border border-[#1E293B] ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 border-b border-[#1E293B] px-4 py-3">
          <div><h2 className="text-xs font-black uppercase tracking-wider text-white">{title}</h2>{subtitle && <p className="mt-0.5 text-[9px] text-slate-500">{subtitle}</p>}</div>
          {action}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function EmptyState({ title, detail }) {
  return <div className="rounded-lg border border-dashed border-slate-700 bg-black/15 px-4 py-8 text-center"><p className="text-xs font-bold text-slate-300">{title}</p><p className="mt-1 text-[10px] text-slate-500">{detail}</p></div>;
}

