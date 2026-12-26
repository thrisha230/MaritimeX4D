import React, { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { PieChart, ArrowUpRight } from 'lucide-react';

export default function DelayBreakdownChart({
  totalDelay = '+2h 30m',
  factors = [
    { name: 'Port Congestion', value: 48, delay: '+1h 20m', color: '#EF4444' },
    { name: 'Weather', value: 27, delay: '+40m', color: '#F97316' },
    { name: 'Slow Steaming', value: 18, delay: '+30m', color: '#F59E0B' },
    { name: 'Route Deviation', value: 7, delay: '+10m', color: '#00F0FF' }
  ],
  onOpenDetailedAnalysis = null
}) {
  const chartOption = useMemo(() => {
    return {
      tooltip: {
        trigger: 'item',
        backgroundColor: '#070D1E',
        borderColor: '#00F0FF',
        borderWidth: 1,
        textStyle: { color: '#F8FAFC', fontFamily: 'monospace', fontSize: 11 },
        formatter: (params) => {
          const item = factors.find(f => f.name === params.name);
          return `<div style="font-weight:bold;margin-bottom:2px;color:${params.color}">${params.name}</div>
                  <div>Share: <strong>${params.value}%</strong></div>
                  <div>Delay Impact: <strong>${item ? item.delay : ''}</strong></div>`;
        }
      },
      legend: { show: false },
      series: [
        {
          name: 'Delay Breakdown',
          type: 'pie',
          radius: ['58%', '82%'],
          center: ['50%', '50%'],
          avoidLabelOverlap: false,
          itemStyle: {
            borderRadius: 4,
            borderColor: '#070D1E',
            borderWidth: 2
          },
          label: { show: false },
          emphasis: {
            scale: true,
            scaleSize: 6,
            itemStyle: {
              shadowBlur: 15,
              shadowOffsetX: 0,
              shadowColor: 'rgba(0, 240, 255, 0.5)'
            }
          },
          data: factors.map(f => ({
            name: f.name,
            value: f.value,
            itemStyle: { color: f.color }
          }))
        }
      ]
    };
  }, [factors]);

  return (
    <div
      className="w-full bg-[#070D1E]/90 backdrop-blur-xl border border-[#1E293B] rounded-2xl p-4 text-xs font-mono shadow-2xl space-y-3 pointer-events-auto select-none transition-all duration-300 hover:border-cyan-500/30 flex flex-col justify-between"
      style={{
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.85), 0 0 20px rgba(0, 240, 255, 0.08)'
      }}
    >
      {/* ── Header ── */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#EF4444]" />
          <h3 className="text-xs font-black text-white uppercase tracking-wider">
            DELAY BREAKDOWN
          </h3>
        </div>
        <span className="text-[11px] font-black text-[#EF4444]">
          Total Delay: {totalDelay}
        </span>
      </div>

      {/* ── Donut Chart + Custom Legend Grid ── */}
      <div className="flex items-center justify-between gap-2 py-1">
        {/* Left: Donut Chart with Center Text */}
        <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
          <ReactECharts
            option={chartOption}
            style={{ width: '100%', height: '100%' }}
            opts={{ renderer: 'svg' }}
          />
          {/* Centered Donut Label */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-sm font-black text-white leading-tight">
              2h 30m
            </span>
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">
              Total
            </span>
          </div>
        </div>

        {/* Right: Legend List */}
        <div className="flex-1 space-y-2 pl-2">
          {factors.map((item) => (
            <div key={item.name} className="flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-slate-300 font-medium truncate">
                  {item.name}
                </span>
              </div>
              <span className="text-white font-extrabold shrink-0 text-right">
                {item.value}% <span className="text-slate-400 font-normal">({item.delay})</span>
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Bottom Button: VIEW DETAILED ANALYSIS ── */}
      <button
        onClick={onOpenDetailedAnalysis}
        className="w-full py-2 px-3 rounded-xl bg-[#0B132B] hover:bg-[#00F0FF]/15 text-[#00F0FF] border border-cyan-500/50 hover:border-[#00F0FF] text-[11px] font-black uppercase tracking-wider transition-all duration-200 flex items-center justify-center gap-2 shadow-lg group"
      >
        <span>VIEW DETAILED ANALYSIS</span>
        <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
      </button>
    </div>
  );
}
