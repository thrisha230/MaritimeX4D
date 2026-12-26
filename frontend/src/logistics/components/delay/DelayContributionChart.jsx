import React, { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { BarChart3 } from 'lucide-react';

export default function DelayContributionChart({
  totalDelay = '+2h 30m',
  factors = [
    { name: 'Port Congestion', value: 48, delay: '+1h 12m', color: '#F59E0B' },
    { name: 'Adverse Weather', value: 27, delay: '+41m', color: '#F97316' },
    { name: 'Speed Reduction', value: 18, delay: '+27m', color: '#14B8A6' },
    { name: 'Route Deviation', value: 7, delay: '+10m', color: '#22D3EE' },
  ],
}) {
  const option = useMemo(() => ({
    animationDuration: 650,
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      backgroundColor: '#070D1E',
      borderColor: '#334155',
      borderWidth: 1,
      textStyle: { color: '#F8FAFC', fontFamily: 'monospace', fontSize: 11 },
      formatter: params => {
        const point = params[0];
        const factor = factors.find(item => item.name === point.name);
        return `<strong>${point.name}</strong><br/>Contribution: ${point.value}%<br/>Delay: ${factor?.delay || ''}`;
      },
    },
    grid: { top: 8, left: 138, right: 90, bottom: 24 },
    xAxis: {
      type: 'value',
      max: Math.max(55, ...factors.map(item => Math.ceil((Number(item.value) + 10) / 10) * 10)),
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: 'rgba(51,65,85,0.45)', type: 'dashed' } },
      axisLabel: { color: '#64748B', fontSize: 10, formatter: '{value}%' },
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: factors.map(item => item.name),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: '#CBD5E1', fontSize: 11, fontFamily: 'monospace' },
    },
    series: [{
      type: 'bar',
      barWidth: 18,
      data: factors.map(item => ({
        value: item.value,
        itemStyle: { color: item.color, borderRadius: [0, 5, 5, 0] },
      })),
      label: {
        show: true,
        position: 'right',
        distance: 10,
        color: '#F8FAFC',
        fontSize: 11,
        fontWeight: 700,
        formatter: params => {
          const factor = factors[params.dataIndex];
          return `${params.value}%  ${factor.delay}`;
        },
      },
    }],
  }), [factors]);

  return (
    <div className="w-full rounded-2xl bg-[#0A1225] p-5 shadow-[0_14px_40px_rgba(0,0,0,0.22)]">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-[11px] font-black text-white uppercase tracking-[0.14em]">
            <BarChart3 className="w-4 h-4 text-cyan-300" />
            Delay Contribution Analysis
          </h2>
          <p className="mt-1 text-[10px] text-slate-500">Share of the current scenario delay by operational factor</p>
        </div>
        <div className="text-right shrink-0">
          <div className="text-[8px] uppercase tracking-wider text-slate-500">Total delay</div>
          <div className="mt-0.5 text-xl font-black text-amber-300">{totalDelay}</div>
        </div>
      </div>
      <div className="mt-4 h-[230px] w-full">
        <ReactECharts option={option} style={{ width: '100%', height: '100%' }} opts={{ renderer: 'svg' }} />
      </div>
    </div>
  );
}
