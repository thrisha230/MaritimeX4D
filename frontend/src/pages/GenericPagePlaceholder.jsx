import React from 'react';
import ReactECharts from 'echarts-for-react';
import { Compass, Activity, Clock, ShieldAlert, Cpu } from 'lucide-react';

export default function GenericPagePlaceholder({ title = "Module Page", subtitle = "Maritime AI Analytics & Feature Analysis" }) {
  const chartOption = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00'], axisLine: { lineStyle: { color: '#3A506B' } } },
    yAxis: { type: 'value', axisLine: { lineStyle: { color: '#3A506B' } }, splitLine: { lineStyle: { color: 'rgba(58,80,107,0.3)' } } },
    series: [
      { name: 'Model Prediction Metric', type: 'line', data: [82, 85, 88, 92, 90, 94], smooth: true, itemStyle: { color: '#00F0FF' } }
    ]
  };

  return (
    <div className="p-6 space-y-6">
      <div className="glass-panel p-5 rounded-xl border-l-4 border-maritime-accent flex items-center justify-between">
        <div>
          <span className="text-xs font-mono text-maritime-accent tracking-widest uppercase">MARITIME AI MODULE</span>
          <h2 className="text-xl font-bold text-white font-mono mt-1">{title.toUpperCase()}</h2>
          <p className="text-xs text-slate-400 font-mono">{subtitle}</p>
        </div>
        <div className="px-3 py-1 bg-maritime-card border border-maritime-border rounded text-xs font-mono text-emerald-400 font-bold">
          STATUS: ONLINE & PREDICTING
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-panel p-5 rounded-xl space-y-2">
          <p className="text-xs font-mono text-slate-400">FEATURE IMPORTANCE (SHAP)</p>
          <h3 className="text-lg font-bold font-mono text-white">Vessel Speed Deviation</h3>
          <p className="text-xs text-emerald-400 font-mono">+42.5 minutes impact</p>
        </div>
        <div className="glass-panel p-5 rounded-xl space-y-2">
          <p className="text-xs font-mono text-slate-400">PREDICTION UNCERTAINTY</p>
          <h3 className="text-lg font-bold font-mono text-white">± 14.5 Minutes</h3>
          <p className="text-xs text-slate-400 font-mono">94.2% Calibrated Confidence</p>
        </div>
        <div className="glass-panel p-5 rounded-xl space-y-2">
          <p className="text-xs font-mono text-slate-400">CHAMPION MODEL</p>
          <h3 className="text-lg font-bold font-mono text-maritime-accent">CatBoost / YOLO11</h3>
          <p className="text-xs text-slate-400 font-mono">v1.4.2 Production Deployed</p>
        </div>
      </div>

      <div className="glass-panel p-5 rounded-xl">
        <h3 className="font-bold text-sm text-white font-mono mb-2">{title.toUpperCase()} PERFORMANCE & FORECAST TREND</h3>
        <ReactECharts option={chartOption} style={{ height: '280px' }} />
      </div>
    </div>
  );
}
