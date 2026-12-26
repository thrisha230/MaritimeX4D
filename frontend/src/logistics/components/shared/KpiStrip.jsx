/**
 * KpiStrip — horizontal row of metric cards used in all maritime pages
 */
import React from 'react';

export default function KpiStrip({ kpis = [], equalWidth = false }) {
  // kpis: [{label, value, sub, color, icon, bg, border}]
  return (
    <div className={equalWidth
      ? 'grid min-w-[1050px] grid-cols-6 items-stretch gap-2 pb-0.5 xl:min-w-0'
      : 'flex items-center gap-2 overflow-x-auto custom-scrollbar pb-0.5'}>
      {kpis.map((k, i) => (
        <div
          key={i}
          className={`flex min-w-0 items-center gap-2.5 px-3 py-2 rounded-xl border ${equalWidth ? '' : 'shrink-0'} ${k.bg || 'bg-[#0B132B]'} ${k.border || 'border-[#1E293B]'}`}
        >
          {k.icon && (
            <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${k.iconBg || 'bg-slate-800'}`}>
              {k.icon}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-[8px] text-slate-400 uppercase tracking-wider font-bold whitespace-nowrap">{k.label}</div>
            <div
              className={`${k.wrap ? 'whitespace-normal text-[12px] leading-tight' : 'truncate text-[15px] leading-none'} mt-0.5 font-extrabold ${k.color || 'text-white'}`}
              title={String(k.value)}
            >
              {k.value}
            </div>
            {k.sub && <div className="text-[8px] text-slate-500 mt-0.5 whitespace-nowrap">{k.sub}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}
