import React, { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { TrendingUp, Clock, AlertTriangle } from 'lucide-react';

export default function DelayTrendChart({
  currentDelayMin = 150 // 2h 30m
}) {
  const chartOption = useMemo(() => {
    const timePoints = ['07 May', '08 May', '08 May 18h', '09 May 06h', '09 May 18h', '10 May 06h', '10 May (Now)', '11 May (ETA)'];
    const actualDelay = [0, 8, 12, 38, 75, 110, 150, null];
    const predictedDelay = [null, null, null, null, null, 110, 150, 190]; // +3h 10m
    const lowerBand = [null, null, null, null, null, 95, 130, 160];
    const upperBand = [null, null, null, null, null, 125, 170, 220];

    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#070D1E',
        borderColor: '#00F0FF',
        borderWidth: 1,
        textStyle: { color: '#F8FAFC', fontFamily: 'monospace', fontSize: 11 },
        formatter: (params) => {
          let str = `<div style="font-weight:bold;margin-bottom:4px;color:#00F0FF">${params[0].axisValue}</div>`;
          params.forEach(p => {
            if (p.value !== null && p.value !== undefined && p.seriesName !== 'Lower Band') {
              const mins = p.value;
              const h = Math.floor(mins / 60);
              const m = mins % 60;
              const timeStr = `${h > 0 ? h + 'h ' : ''}${m}m`;
              str += `<div style="display:flex;justify-content:space-between;gap:12px">
                        <span style="color:${p.color}">● ${p.seriesName}:</span>
                        <strong>+${timeStr} (${mins} min)</strong>
                      </div>`;
            }
          });
          return str;
        }
      },
      legend: {
        data: ['Observed Delay', 'Predicted Forecast', '95% Confidence Band'],
        textStyle: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace' },
        top: 0,
        right: 10
      },
      grid: {
        top: '16%',
        left: '6%',
        right: '4%',
        bottom: '12%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        data: timePoints,
        boundaryGap: false,
        axisLine: { lineStyle: { color: '#1E293B' } },
        axisLabel: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace' }
      },
      yAxis: {
        type: 'value',
        name: 'Delay (Minutes)',
        nameTextStyle: { color: '#64748B', fontSize: 9, fontFamily: 'monospace' },
        axisLine: { lineStyle: { color: '#1E293B' } },
        splitLine: { lineStyle: { color: '#1E293B', type: 'dashed' } },
        axisLabel: {
          color: '#94A3B8',
          fontSize: 10,
          formatter: (val) => `+${val}m`
        }
      },
      series: [
        // Upper confidence band (transparent stacked for area fill)
        {
          name: '95% Confidence Band',
          type: 'line',
          data: upperBand,
          lineStyle: { opacity: 0 },
          stack: 'confidence-band',
          symbol: 'none',
          areaStyle: {
            color: 'rgba(239, 68, 68, 0.18)'
          }
        },
        // Lower confidence band base
        {
          name: 'Lower Band',
          type: 'line',
          data: lowerBand,
          lineStyle: { opacity: 0 },
          stack: 'confidence-band',
          symbol: 'none',
          areaStyle: {
            color: '#070D1E'
          }
        },
        // Historical / Observed Delay Line (Solid Red)
        {
          name: 'Observed Delay',
          type: 'line',
          data: actualDelay,
          smooth: true,
          lineStyle: { color: '#EF4444', width: 3 },
          itemStyle: { color: '#EF4444' },
          symbolSize: 6,
          markPoint: {
            data: [
              {
                coord: ['10 May (Now)', 150],
                value: '+2h 30m',
                itemStyle: { color: '#EF4444' },
                label: { color: '#FFFFFF', fontSize: 9, fontWeight: 'bold' }
              }
            ]
          }
        },
        // Predicted Continuation (Dashed Amber)
        {
          name: 'Predicted Forecast',
          type: 'line',
          data: predictedDelay,
          smooth: true,
          lineStyle: { color: '#F59E0B', width: 2.5, type: 'dashed' },
          itemStyle: { color: '#F59E0B' },
          symbolSize: 5
        }
      ]
    };
  }, []);

  return (
    <div className="w-full bg-[#070D1E]/90 backdrop-blur-xl border border-[#1E293B] rounded-2xl p-4 text-xs font-mono shadow-2xl space-y-3">
      {/* ── Header ── */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-amber-400" />
          <h3 className="text-xs font-black text-white uppercase tracking-wider">
            DELAY ACCUMULATION &amp; FORECAST TREND
          </h3>
        </div>
        <div className="flex items-center gap-2 text-[10px]">
          <span className="text-slate-400">Current Rate:</span>
          <strong className="text-[#EF4444]">+18 min/100 NM</strong>
        </div>
      </div>

      {/* ── Chart ── */}
      <div className="w-full h-56">
        <ReactECharts
          option={chartOption}
          style={{ width: '100%', height: '100%' }}
          opts={{ renderer: 'svg' }}
        />
      </div>

      {/* ── Legend / Telemetry Subtext ── */}
      <div className="flex items-center justify-between text-[9px] text-slate-400 border-t border-slate-800/80 pt-2 px-1">
        <span>Baseline On-Time Transit: 0 min delay</span>
        <span className="text-amber-400 font-bold">Predicted Final Delay at Colombo Berth: +3h 10m (±25m)</span>
      </div>
    </div>
  );
}
