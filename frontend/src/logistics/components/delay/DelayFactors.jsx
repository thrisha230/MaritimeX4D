import React from 'react';
import {
  Anchor, CloudRain, Gauge, Route,
  TrendingDown, AlertCircle, ArrowUpRight, CheckCircle2
} from 'lucide-react';

export default function DelayFactors({
  factors = [
    {
      id: 'PORT',
      title: 'Port Congestion',
      impact: '+1h 20m',
      share: 48,
      location: 'Port of Colombo (LKCMB)',
      severity: 'CRITICAL',
      severityColor: 'text-red-400 bg-red-950/80 border-red-500/40',
      icon: Anchor,
      evidence: '19 vessels in outer anchorage queue; average berth waiting time 13.8 hours; terminal operating at 84% utilization.',
      metrics: [
        { label: 'Anchorage Queue', value: '19 Vessels' },
        { label: 'Avg Waiting Time', value: '13.8 hrs' },
        { label: 'Berth Assigned', value: 'LKCMB-04' }
      ]
    },
    {
      id: 'WEATHER',
      title: 'Adverse Monsoon Weather',
      impact: '+40m',
      share: 27,
      location: 'Laccadive Sea / Approach Corridor',
      severity: 'HIGH',
      severityColor: 'text-orange-400 bg-orange-950/80 border-orange-500/40',
      icon: CloudRain,
      evidence: 'Significant wave height 4.5m with opposing 28 kn WSW winds; ship forced into heavy pitching in open sea.',
      metrics: [
        { label: 'Wave Height', value: '4.5 m (Hs)' },
        { label: 'Wind Speed', value: '28.4 kn (WSW)' },
        { label: 'Opposing Current', value: '1.8 kn' }
      ]
    },
    {
      id: 'SPEED',
      title: 'Speed Reduction (Bow Slamming)',
      impact: '+20m',
      share: 18,
      location: 'Arabian Sea (06° 12\' N, 80° 04\' E)',
      severity: 'MEDIUM',
      severityColor: 'text-amber-400 bg-amber-950/80 border-amber-500/40',
      icon: Gauge,
      evidence: 'Master reduced engine load from 82% to 61% (14.2 kn down to 8.7 kn) to mitigate container tier acceleration risks.',
      metrics: [
        { label: 'Planned Speed', value: '14.2 kn' },
        { label: 'Actual Speed', value: '8.7 kn' },
        { label: 'Engine RPM', value: '62 RPM' }
      ]
    },
    {
      id: 'ROUTE',
      title: 'Tactical Route Deviation',
      impact: '+10m',
      share: 7,
      location: 'South Sri Lanka Separation Scheme',
      severity: 'LOW',
      severityColor: 'text-cyan-400 bg-cyan-950/80 border-cyan-500/40',
      icon: Route,
      evidence: '18.4 NM tactical course shift southward away from shallow reef and unlit artisanal fishing fleet clusters.',
      metrics: [
        { label: 'Distance Added', value: '+18.4 NM' },
        { label: 'Course Deviation', value: '22° South' },
        { label: 'Fuel Delta', value: '+1.4 MT' }
      ]
    }
  ],
  selectedFactor = null,
  onSelectFactor = null
}) {
  return (
    <div className="w-full bg-[#070D1E]/90 backdrop-blur-xl border border-[#1E293B] rounded-2xl p-4 text-xs font-mono shadow-2xl space-y-4">
      {/* ── Header ── */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444] animate-pulse" />
          <h3 className="text-xs font-black text-white uppercase tracking-wider">
            PRIMARY DELAY FACTORS BREAKDOWN
          </h3>
        </div>
        <span className="text-[11px] font-bold text-slate-400">
          Total Net Delay: <strong className="text-[#EF4444]">+2h 30m</strong>
        </span>
      </div>

      {/* ── Factor Cards Grid ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {factors.map((item) => {
          const Icon = item.icon;
          const isSelected = selectedFactor === item.title || selectedFactor === item.id;

          return (
            <div
              key={item.id}
              onClick={() => onSelectFactor && onSelectFactor(item)}
              className={`p-3.5 rounded-xl border transition-all cursor-pointer select-none relative flex flex-col justify-between ${
                isSelected
                  ? 'bg-cyan-950/50 border-[#00F0FF] shadow-[0_0_15px_rgba(0,240,255,0.25)]'
                  : 'bg-[#0B132B]/80 border-slate-800/80 hover:border-slate-600 hover:bg-[#0B132B]'
              }`}
            >
              {/* Card Top: Icon, Title & Impact */}
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-slate-800/90 text-cyan-300 border border-slate-700">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-white">{item.title}</h4>
                      <span className="text-[9px] text-slate-400 block mt-0.5">{item.location}</span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-sm font-black text-[#EF4444] block">
                      {item.impact}
                    </span>
                    <span className="text-[9px] text-slate-400 font-bold">
                      {item.share}% share
                    </span>
                  </div>
                </div>

                {/* Evidence Details */}
                <p className="text-[10px] text-slate-300 mt-2.5 leading-relaxed bg-[#070D1E]/60 p-2 rounded-lg border border-slate-800/50">
                  {item.evidence}
                </p>
              </div>

              {/* Metrics Row */}
              <div className="mt-3 pt-2.5 border-t border-slate-800/80 grid grid-cols-3 gap-2 text-[9px]">
                {item.metrics.map((m, idx) => (
                  <div key={idx} className="bg-[#070D1E]/40 p-1 rounded border border-slate-800/40 text-center">
                    <span className="text-slate-400 block text-[8px] truncate">{m.label}</span>
                    <span className="text-white font-bold block truncate mt-0.5">{m.value}</span>
                  </div>
                ))}
              </div>

              {/* Footer Tag */}
              <div className="flex items-center justify-between mt-2.5 text-[9px]">
                <span className={`px-2 py-0.5 rounded border text-[8px] font-bold ${item.severityColor}`}>
                  ● {item.severity}
                </span>
                <span className="text-cyan-400 hover:text-white flex items-center gap-1 font-bold">
                  Inspect Geo Layer <ArrowUpRight className="w-3 h-3" />
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
