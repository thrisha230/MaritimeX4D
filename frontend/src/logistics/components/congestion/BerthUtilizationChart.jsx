import React from 'react';
import ReactECharts from 'echarts-for-react';
import * as echarts from 'echarts';
import { Layers, Crosshair } from 'lucide-react';

export default function BerthUtilizationChart({ onSelectBerth }) {
  // Section 33 exact specifications:
  // B101: 92%, B102: 88%, B103: 95%, B104: 90%, B105: 42%, B106: MAINTENANCE
  const berthLabels = ['B101', 'B102', 'B103', 'B104', 'B105', 'B106'];
  const utilizations = [92, 88, 95, 90, 42, 0];

  const option = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#070D1E',
      borderColor: '#00F0FF',
      borderWidth: 1.5,
      padding: [8, 12],
      textStyle: { color: '#F8FAFC', fontSize: 11, fontFamily: 'monospace' },
      axisPointer: { type: 'shadow' },
      formatter: (params) => {
        const p = params[0];
        const valText = p.name === 'B106' ? 'MAINTENANCE (OFFLINE)' : `${p.value}% OCCUPIED`;
        return `<div style="font-weight:bold;color:#00F0FF;border-bottom:1px solid #1E293B;padding-bottom:3px;">BERTH: ${p.name}</div>
          <div style="margin-top:4px;display:flex;justify-content:space-between;gap:12px;">
            <span style="color:#94A3B8;">UTILIZATION:</span>
            <strong style="color:${p.name === 'B106' ? '#38BDF8' : p.value >= 85 ? '#EF4444' : '#10B981'};font-size:12px;">${valText}</strong>
          </div>
          <div style="font-size:9px;color:#64748B;margin-top:4px;">Click to highlight berth on 3D map</div>`;
      }
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '8%',
      top: '18%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: berthLabels,
      axisLine: { lineStyle: { color: '#334155' } },
      axisLabel: { color: '#CBD5E1', fontSize: 11, fontFamily: 'monospace', fontWeight: 'bold' }
    },
    yAxis: {
      type: 'value',
      name: 'OCCUPANCY %',
      min: 0,
      max: 100,
      nameTextStyle: { color: '#00F0FF', fontSize: 10, fontFamily: 'monospace', fontWeight: 'bold', padding: [0, 0, 8, 0] },
      splitLine: { lineStyle: { color: '#1E293B', type: 'dashed' } },
      axisLabel: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace' }
    },
    series: [
      {
        name: 'BERTH UTILIZATION',
        type: 'bar',
        barWidth: '40%',
        data: utilizations,
        label: {
          show: true,
          position: 'top',
          color: '#FFF',
          fontFamily: 'monospace',
          fontWeight: 'bold',
          fontSize: 10,
          formatter: (params) => {
            if (params.name === 'B106') return 'MAINT';
            return `${params.value}%`;
          }
        },
        itemStyle: {
          borderRadius: [4, 4, 0, 0],
          color: (params) => {
            if (params.name === 'B106') {
              return '#38BDF8';
            }
            if (params.value >= 90) {
              return new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: '#EF4444' },
                { offset: 1, color: 'rgba(239,68,68,0.2)' }
              ]);
            }
            if (params.value >= 80) {
              return new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: '#F97316' },
                { offset: 1, color: 'rgba(249,115,22,0.2)' }
              ]);
            }
            return new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#10B981' },
              { offset: 1, color: 'rgba(16,185,129,0.2)' }
            ]);
          }
        }
      }
    ]
  };

  const onEvents = {
    click: (params) => {
      if (onSelectBerth) {
        onSelectBerth(params.name);
      }
    }
  };

  return (
    <div className="bg-[#070D1E]/95 backdrop-blur-xl border border-slate-700/80 rounded-xl p-3.5 shadow-2xl text-slate-100 flex flex-col gap-2 select-none w-full">
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#00F0FF]" />
          <h3 className="text-xs font-bold uppercase tracking-wider font-mono text-white">
            BERTH UTILIZATION
          </h3>
        </div>
        <span className="text-[10px] font-mono text-cyan-400 flex items-center gap-1">
          <Crosshair className="w-3 h-3" />
          <span>Click bar to highlight on map</span>
        </span>
      </div>

      <div className="h-44 w-full mt-1">
        <ReactECharts
          option={option}
          onEvents={onEvents}
          style={{ height: '100%', width: '100%' }}
          notMerge={true}
        />
      </div>
    </div>
  );
}
