import React from 'react';
import ReactECharts from 'echarts-for-react';
import * as echarts from 'echarts';
import { TrendingUp, Clock, AlertTriangle, Sparkles } from 'lucide-react';

export default function CongestionForecastChart({ forecast = [] }) {
  // Default exact Section 20 X-axis if forecast is missing or custom
  const defaultHours = ['NOW', '+3h', '+6h', '+9h', '+12h', '+15h', '+18h', '+21h', '+24h'];
  const defaultCurrentScores = [82, 82, null, null, null, null, null, null, null];
  const defaultAiScores = [82, 86, 91, 88, 80, 71, 62, 53, 45];
  const defaultWaitTimes = [6.33, 6.75, 7.50, 6.83, 5.67, 4.50, 3.33, 2.75, 2.17];

  const hours = forecast.length > 0 ? forecast.map(f => f.hour) : defaultHours;
  const aiScores = forecast.length > 0 ? forecast.map(f => f.congestion) : defaultAiScores;
  const waitTimes = forecast.length > 0 ? forecast.map(f => f.avg_wait_hours || (f.waiting_time ? parseFloat(f.waiting_time.replace('h', '.')) : 5.0)) : defaultWaitTimes;

  // Current congestion baseline vs AI predicted curve
  const currentScores = hours.map((_, i) => (i === 0 ? aiScores[0] : null));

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
        type: 'cross',
        lineStyle: { color: '#00F0FF', type: 'dashed', width: 1.5 }
      },
      formatter: (params) => {
        let title = `<div style="font-weight:bold;margin-bottom:6px;color:#00F0FF;border-bottom:1px solid #1E293B;padding-bottom:3px;">HORIZON: ${params[0].axisValue}</div>`;
        params.forEach(p => {
          if (p.value !== null && p.value !== undefined) {
            title += `<div style="display:flex;justify-content:space-between;gap:16px;margin-top:3px;">
              <span style="color:${p.color}">● ${p.seriesName}:</span>
              <strong style="color:#FFF">${p.value} ${p.seriesName.includes('INDEX') ? '/ 100' : 'hours'}</strong>
            </div>`;
          }
        });
        return title;
      }
    },
    legend: {
      data: ['CURRENT CONGESTION', 'AI PREDICTED CONGESTION', 'AVERAGE WAITING TIME (HRS)'],
      textStyle: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace' },
      top: 0,
      right: 10
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '10%',
      top: '20%',
      containLabel: true
    },
    dataZoom: [
      {
        type: 'inside',
        xAxisIndex: [0],
        start: 0,
        end: 100
      }
    ],
    xAxis: {
      type: 'category',
      data: hours,
      boundaryGap: false,
      axisLine: { lineStyle: { color: '#334155' } },
      axisLabel: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace', fontWeight: 'bold' }
    },
    yAxis: [
      {
        type: 'value',
        name: 'CONGESTION INDEX',
        min: 0,
        max: 100,
        nameTextStyle: { color: '#00F0FF', fontSize: 10, fontFamily: 'monospace', fontWeight: 'bold', padding: [0, 0, 8, 0] },
        splitLine: { lineStyle: { color: '#1E293B', type: 'dashed' } },
        axisLabel: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace' }
      },
      {
        type: 'value',
        name: 'AVG WAIT (HOURS)',
        min: 0,
        max: 12,
        nameTextStyle: { color: '#F59E0B', fontSize: 9, fontFamily: 'monospace', padding: [0, 0, 8, 0] },
        splitLine: { show: false },
        axisLabel: { color: '#F59E0B', fontSize: 10, fontFamily: 'monospace' }
      }
    ],
    series: [
      {
        name: 'CURRENT CONGESTION',
        type: 'scatter',
        symbolSize: 12,
        data: currentScores,
        itemStyle: { color: '#EF4444', shadowBlur: 10, shadowColor: '#EF4444' }
      },
      {
        name: 'AI PREDICTED CONGESTION',
        type: 'line',
        smooth: true,
        data: aiScores,
        lineStyle: { width: 3, color: '#00F0FF' },
        itemStyle: { color: '#00F0FF' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(0, 240, 255, 0.40)' },
            { offset: 0.8, color: 'rgba(0, 240, 255, 0.02)' }
          ])
        },
        markLine: {
          symbol: 'none',
          data: [
            {
              yAxis: 80,
              lineStyle: { color: '#EF4444', type: 'dashed', width: 1.5 },
              label: {
                show: true,
                formatter: 'HIGH CONGESTION (80)',
                position: 'insideEndTop',
                color: '#EF4444',
                fontSize: 9,
                fontFamily: 'monospace'
              }
            }
          ]
        }
      },
      {
        name: 'AVERAGE WAITING TIME (HRS)',
        type: 'line',
        yAxisIndex: 1,
        smooth: true,
        data: waitTimes,
        lineStyle: { width: 2.5, color: '#F59E0B', type: 'dashed' },
        itemStyle: { color: '#F59E0B' }
      }
    ]
  };

  return (
    <div className="bg-[#070D1E]/95 backdrop-blur-xl border border-slate-700/80 rounded-xl p-3.5 shadow-2xl text-slate-100 flex flex-col gap-2 select-none w-full">
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[#00F0FF]" />
          <h3 className="text-xs font-bold uppercase tracking-wider font-mono text-white">
            CONGESTION FORECAST
          </h3>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] font-mono text-cyan-400">
          <Sparkles className="w-3 h-3" />
          <span>STATIC FORECAST EXAMPLE · deployed prediction uses ExtraTrees classification</span>
        </div>
      </div>

      <div className="h-52 w-full mt-1">
        <ReactECharts option={option} style={{ height: '100%', width: '100%' }} notMerge={true} />
      </div>
    </div>
  );
}
