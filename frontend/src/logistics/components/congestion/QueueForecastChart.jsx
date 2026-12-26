import React from 'react';
import ReactECharts from 'echarts-for-react';
import * as echarts from 'echarts';
import { Anchor, ShieldAlert, Users, TrendingUp } from 'lucide-react';

export default function QueueForecastChart({ forecast = [] }) {
  // Section 21 exact spec: NOW: 18, +6h: 27, +12h: 33, +18h: 26, +24h: 18
  const timeLabels = ['NOW', '+6h', '+12h', '+18h', '+24h'];
  const queueValues = [18, 27, 33, 26, 18];

  const option = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#070D1E',
      borderColor: '#00F0FF',
      borderWidth: 1.5,
      padding: [8, 12],
      textStyle: { color: '#F8FAFC', fontSize: 11, fontFamily: 'monospace' },
      axisPointer: {
        type: 'shadow'
      },
      formatter: (params) => {
        const item = params[0];
        return `<div style="font-weight:bold;color:#00F0FF;border-bottom:1px solid #1E293B;padding-bottom:3px;">TIME: ${item.axisValue}</div>
          <div style="margin-top:4px;display:flex;justify-content:space-between;gap:12px;">
            <span style="color:#94A3B8;">VESSELS IN QUEUE:</span>
            <strong style="color:#EF4444;font-size:13px;">${item.value} VESSELS</strong>
          </div>`;
      }
    },
    grid: {
      left: '4%',
      right: '4%',
      bottom: '8%',
      top: '18%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      name: 'TIME',
      nameLocation: 'middle',
      nameGap: 24,
      nameTextStyle: { color: '#64748B', fontSize: 10, fontFamily: 'monospace', fontWeight: 'bold' },
      data: timeLabels,
      axisLine: { lineStyle: { color: '#334155' } },
      axisLabel: { color: '#CBD5E1', fontSize: 11, fontFamily: 'monospace', fontWeight: 'bold' }
    },
    yAxis: {
      type: 'value',
      name: 'VESSELS',
      nameTextStyle: { color: '#00F0FF', fontSize: 10, fontFamily: 'monospace', fontWeight: 'bold', padding: [0, 0, 8, 0] },
      splitLine: { lineStyle: { color: '#1E293B', type: 'dashed' } },
      axisLabel: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace' }
    },
    series: [
      {
        name: 'VESSELS IN QUEUE',
        type: 'bar',
        barWidth: '42%',
        data: queueValues,
        label: {
          show: true,
          position: 'top',
          color: '#FFF',
          fontFamily: 'monospace',
          fontWeight: 'bold',
          fontSize: 11,
          formatter: '{c}'
        },
        itemStyle: {
          borderRadius: [6, 6, 0, 0],
          color: (params) => {
            if (params.value >= 30) {
              return new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: '#EF4444' },
                { offset: 1, color: 'rgba(239,68,68,0.2)' }
              ]);
            }
            if (params.value >= 24) {
              return new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: '#F97316' },
                { offset: 1, color: 'rgba(249,115,22,0.2)' }
              ]);
            }
            return new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#00F0FF' },
              { offset: 1, color: 'rgba(0,240,255,0.2)' }
            ]);
          }
        },
        markLine: {
          symbol: 'none',
          data: [
            {
              yAxis: 25,
              lineStyle: { color: '#EF4444', type: 'dashed', width: 1.5 },
              label: {
                show: true,
                formatter: 'QUEUE CRITICAL (25)',
                position: 'insideEndTop',
                color: '#EF4444',
                fontSize: 9,
                fontFamily: 'monospace'
              }
            }
          ]
        }
      }
    ]
  };

  return (
    <div className="bg-[#070D1E]/95 backdrop-blur-xl border border-slate-700/80 rounded-xl p-3.5 shadow-2xl text-slate-100 flex flex-col gap-2 select-none w-full">
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
        <div className="flex items-center gap-2">
          <Anchor className="w-4 h-4 text-[#00F0FF]" />
          <h3 className="text-xs font-bold uppercase tracking-wider font-mono text-white">
            QUEUE LENGTH FORECAST
          </h3>
        </div>
        <span className="text-[10px] font-mono text-red-400 font-bold bg-red-950/60 px-2 py-0.5 rounded border border-red-800/60 flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-ping" />
          <span>PEAK: 33 VESSELS AT +12H</span>
        </span>
      </div>

      <div className="h-44 w-full mt-1">
        <ReactECharts option={option} style={{ height: '100%', width: '100%' }} notMerge={true} />
      </div>
    </div>
  );
}
