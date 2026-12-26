import React, { useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import {
  X, AlertTriangle, Wind, Waves, Anchor, Gauge,
  TrendingDown, TrendingUp, History, Network, ShieldCheck,
  CheckCircle2, Clock, Box, Truck, ArrowRight, ExternalLink
} from 'lucide-react';

export default function DetailedAnalysisModal({
  isOpen = false,
  onClose = null,
  vesselName = 'MSC LONDON',
  totalDelay = '+2h 30m'
}) {
  const [activeTab, setActiveTab] = useState('root_causes'); // 'root_causes' | 'attribution' | 'weather_port' | 'downstream' | 'trend' | 'history'

  // Delay Trend Chart Option (Historical -> NOW -> Predicted + Uncertainty Band)
  const trendChartOption = useMemo(() => {
    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#070D1E',
        borderColor: '#00F0FF',
        textStyle: { color: '#F8FAFC', fontFamily: 'monospace', fontSize: 11 },
        formatter: (params) => {
          let time = params[0].axisValue;
          let content = `<div style="font-weight:bold;margin-bottom:4px;color:#00F0FF">${time} UTC</div>`;
          params.forEach(p => {
            content += `<div>${p.marker} ${p.seriesName}: <strong>+${p.value}m</strong></div>`;
          });
          return content;
        }
      },
      legend: {
        data: ['Historical Delay', 'Predicted Delay', 'Confidence Upper Band', 'Confidence Lower Band'],
        textStyle: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace' },
        top: 0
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
        data: ['00:00', '03:00', '06:00', '09:00', '12:00 (NOW)', '15:00', '18:00', '21:00', '00:00 (+1d)'],
        axisLine: { lineStyle: { color: '#334155' } },
        axisLabel: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace' }
      },
      yAxis: {
        type: 'value',
        name: 'Delay (minutes)',
        nameTextStyle: { color: '#64748B', fontSize: 10 },
        splitLine: { lineStyle: { color: '#1E293B' } },
        axisLabel: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace' }
      },
      series: [
        {
          name: 'Historical Delay',
          type: 'line',
          smooth: true,
          data: [10, 15, 30, 85, 150, null, null, null, null],
          itemStyle: { color: '#EF4444' },
          lineStyle: { width: 3 }
        },
        {
          name: 'Predicted Delay',
          type: 'line',
          smooth: true,
          data: [null, null, null, null, 150, 165, 175, 185, 190],
          lineStyle: { type: 'dashed', color: '#F59E0B', width: 3 },
          itemStyle: { color: '#F59E0B' }
        },
        {
          name: 'Confidence Upper Band',
          type: 'line',
          data: [null, null, null, null, 165, 190, 210, 225, 235],
          lineStyle: { opacity: 0 },
          stack: 'confidence',
          symbol: 'none'
        },
        {
          name: 'Confidence Lower Band',
          type: 'line',
          data: [null, null, null, null, 135, 140, 145, 150, 155],
          lineStyle: { opacity: 0 },
          areaStyle: { color: 'rgba(245, 158, 11, 0.15)' },
          stack: 'confidence',
          symbol: 'none'
        }
      ]
    };
  }, []);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 select-none animate-fade-in font-mono">
      <div
        className="w-full max-w-4xl bg-[#070D1E] border border-cyan-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        style={{
          boxShadow: '0 25px 70px rgba(0, 0, 0, 0.95), 0 0 35px rgba(0, 240, 255, 0.2)'
        }}
      >
        {/* ── Modal Header ── */}
        <div className="px-5 py-3.5 bg-[#0B132B] border-b border-[#1E293B] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-cyan-950/80 border border-cyan-500/50 flex items-center justify-center text-[#00F0FF]">
              <AlertTriangle className="w-4 h-4 text-[#EF4444]" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                AI DELAY ATTRIBUTION & ROOT CAUSE ANALYSIS
                <span className="text-[11px] px-2 py-0.5 rounded bg-red-950/80 text-red-400 border border-red-500/40 font-bold">
                  Total Delay: {totalDelay}
                </span>
              </h3>
              <p className="text-[10px] text-slate-400">
                Vessel: <strong className="text-white">{vesselName}</strong> • Voyage: <strong className="text-[#00F0FF]">SGP ➔ CMB ➔ MAA</strong>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ── Sub-Navigation Tabs ── */}
        <div className="flex border-b border-[#1E293B] bg-[#070D1E]/90 px-4 overflow-x-auto custom-scrollbar text-[11px] font-bold">
          {[
            { id: 'root_causes', label: 'ROOT CAUSES', icon: AlertTriangle },
            { id: 'attribution', label: 'AI ATTRIBUTION (SHAP)', icon: Gauge },
            { id: 'weather_port', label: 'WEATHER & PORT QUEUE', icon: Wind },
            { id: 'downstream', label: 'DOWNSTREAM IMPACT', icon: Network },
            { id: 'trend', label: 'DELAY TREND & ENVELOPE', icon: TrendingUp },
            { id: 'history', label: 'VOYAGE HISTORY', icon: History }
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-3 px-3.5 border-b-2 transition-all flex items-center gap-1.5 whitespace-nowrap ${
                  isActive
                    ? 'border-[#00F0FF] text-[#00F0FF] bg-cyan-950/20'
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* ── Modal Tab Body Content ── */}
        <div className="flex-1 overflow-y-auto p-5 custom-scrollbar space-y-4">
          
          {/* TAB 1: ROOT CAUSES */}
          {activeTab === 'root_causes' && (
            <div className="space-y-3.5 animate-fade-in">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Primary Cause */}
                <div className="p-3.5 rounded-xl bg-red-950/30 border border-red-500/50 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-red-400 uppercase tracking-widest">
                      PRIMARY CAUSE
                    </span>
                    <span className="text-xs font-black text-red-400">+1h 20m</span>
                  </div>
                  <h4 className="text-xs font-black text-white">PORT CONGESTION (COLOMBO)</h4>
                  <p className="text-[10px] text-slate-300 leading-relaxed">
                    Berth waiting time at Port of Colombo increased from 2.0h to 6.2h. 14 vessels in outer anchorage queue.
                  </p>
                  <div className="pt-2 border-t border-red-500/20 flex justify-between text-[10px] text-slate-400">
                    <span>Model Confidence:</span>
                    <span className="text-emerald-400 font-bold">94%</span>
                  </div>
                </div>

                {/* Secondary Cause */}
                <div className="p-3.5 rounded-xl bg-orange-950/30 border border-orange-500/50 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-orange-400 uppercase tracking-widest">
                      SECONDARY CAUSE
                    </span>
                    <span className="text-xs font-black text-orange-400">+40m</span>
                  </div>
                  <h4 className="text-xs font-black text-white">ADVERSE WEATHER (SQUALL)</h4>
                  <p className="text-[10px] text-slate-300 leading-relaxed">
                    Monsoon storm swell with 28 kn headwinds and 4.5m wave height along the southern Sri Lankan corridor.
                  </p>
                  <div className="pt-2 border-t border-orange-500/20 flex justify-between text-[10px] text-slate-400">
                    <span>Model Confidence:</span>
                    <span className="text-emerald-400 font-bold">91%</span>
                  </div>
                </div>

                {/* Contributing Cause */}
                <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-500/50 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-amber-400 uppercase tracking-widest">
                      CONTRIBUTING CAUSE
                    </span>
                    <span className="text-xs font-black text-amber-400">+30m</span>
                  </div>
                  <h4 className="text-xs font-black text-white">SLOW STEAMING & DEVIATION</h4>
                  <p className="text-[10px] text-slate-300 leading-relaxed">
                    Engine RPM lowered to 8.7 kn to mitigate hull wave slam, plus 12 NM southerly track deviation.
                  </p>
                  <div className="pt-2 border-t border-amber-500/20 flex justify-between text-[10px] text-slate-400">
                    <span>Model Confidence:</span>
                    <span className="text-emerald-400 font-bold">88%</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: AI ATTRIBUTION (SHAP) */}
          {activeTab === 'attribution' && (
            <div className="space-y-3 animate-fade-in">
              <div className="p-3 bg-[#0B132B] rounded-xl border border-[#1E293B]">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-2">
                  STATIC EXAMPLE FACTOR CONTRIBUTION (NOT LIVE ATTRIBUTION)
                </h4>
                <div className="space-y-2 text-xs">
                  {[
                    { factor: 'Port of Colombo Berth Queue', mins: 80, pct: '100%', color: 'bg-red-500' },
                    { factor: 'Headwind & Wave Resistance', mins: 40, pct: '50%', color: 'bg-orange-500' },
                    { factor: 'Engine Throttle Reduction', mins: 30, pct: '37.5%', color: 'bg-amber-500' },
                    { factor: 'Squall Bypass Route Deviation', mins: 20, pct: '25%', color: 'bg-yellow-500' },
                    { factor: 'Malacca Strait Traffic Density', mins: 10, pct: '12.5%', color: 'bg-cyan-500' },
                    { factor: 'Pilotage Station Waiting Window', mins: 10, pct: '12.5%', color: 'bg-blue-500' }
                  ].map(f => (
                    <div key={f.factor} className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-300">{f.factor}</span>
                        <span className="font-extrabold text-white">+{f.mins} min</span>
                      </div>
                      <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div className={`h-full ${f.color} rounded-full`} style={{ width: f.pct }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: WEATHER & PORT */}
          {activeTab === 'weather_port' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in">
              <div className="p-3.5 bg-[#0B132B] rounded-xl border border-[#1E293B] space-y-2 text-xs">
                <h4 className="text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Wind className="w-4 h-4" /> Live Marine Weather Conditions
                </h4>
                <div className="space-y-1.5 text-[11px]">
                  <div className="flex justify-between text-slate-300">
                    <span>Swell Location:</span>
                    <strong className="text-white">Approach to Colombo</strong>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Sustained Wind:</span>
                    <strong className="text-amber-400">28 knots (Force 7)</strong>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Significant Wave Height:</span>
                    <strong className="text-[#EF4444]">4.5 meters (Rough Sea)</strong>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Visibility:</span>
                    <strong className="text-white">6.0 Nautical Miles</strong>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Barometric Pressure:</span>
                    <strong className="text-white">1008.2 hPa (Falling)</strong>
                  </div>
                </div>
              </div>

              <div className="p-3.5 bg-[#0B132B] rounded-xl border border-[#1E293B] space-y-2 text-xs">
                <h4 className="text-xs font-bold text-[#00F0FF] uppercase tracking-wider flex items-center gap-1.5">
                  <Anchor className="w-4 h-4" /> Port of Colombo Operations
                </h4>
                <div className="space-y-1.5 text-[11px]">
                  <div className="flex justify-between text-slate-300">
                    <span>Congestion Level:</span>
                    <span className="text-[#EF4444] font-bold">HIGH (84/100)</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Anchorage Queue:</span>
                    <strong className="text-white">14 container ships waiting</strong>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Average Wait to Berth:</span>
                    <strong className="text-amber-400">6h 20m</strong>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Berth 02 (CICT):</span>
                    <strong className="text-[#00F0FF]">Occupied (Turnover delayed)</strong>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Gantry Crane Productivity:</span>
                    <strong className="text-emerald-400">28 moves / hour</strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: DOWNSTREAM IMPACT */}
          {activeTab === 'downstream' && (
            <div className="space-y-2.5 animate-fade-in text-xs">
              <p className="text-slate-400 text-[11px]">
                Downstream cascade model quantifying operational and financial delay impacts across logistics nodes:
              </p>
              <div className="space-y-2">
                {[
                  { node: 'Port Arrival', impact: '+2h 30m', sev: 'Critical', desc: 'Misses daytime daylight pilotage slot at Colombo Outer Anchor.' },
                  { node: 'Berthing CICT 02', impact: '+2h 45m', sev: 'High', desc: 'Tug assistance queue rescheduled; line handling gangs stand down.' },
                  { node: 'Cargo Operations', impact: '+2h 45m', sev: 'High', desc: '1,840 TEU discharge window shifted into night shift.' },
                  { node: 'Truck Drayage Gate', impact: '+3h 00m', sev: 'Medium', desc: '120 inland container chassis appointment windows expire.' },
                  { node: 'Next Voyage (Chennai)', impact: '+3h 10m', sev: 'High', desc: 'Feeder connection departure slot at Chennai Port compromised.' }
                ].map(item => (
                  <div key={item.node} className="p-2.5 rounded-lg bg-[#0B132B] border border-[#1E293B] flex items-center justify-between">
                    <div className="space-y-0.5">
                      <span className="font-bold text-white text-xs">{item.node}</span>
                      <p className="text-[10px] text-slate-400">{item.desc}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-black text-[#EF4444] block">{item.impact}</span>
                      <span className="text-[9px] font-bold text-amber-400">{item.sev}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: TREND CHART */}
          {activeTab === 'trend' && (
            <div className="p-3 bg-[#0B132B] rounded-xl border border-[#1E293B] animate-fade-in">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-2">
                Delay Evolution & Forecast Envelope
              </h4>
              <div className="h-64 w-full">
                <ReactECharts
                  option={trendChartOption}
                  style={{ width: '100%', height: '100%' }}
                  opts={{ renderer: 'svg' }}
                />
              </div>
            </div>
          )}

          {/* TAB 6: VOYAGE HISTORY */}
          {activeTab === 'history' && (
            <div className="overflow-x-auto custom-scrollbar animate-fade-in">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="border-b border-[#1E293B] text-[10px] text-slate-400 font-bold uppercase">
                    <th className="py-2 px-2">DATE</th>
                    <th className="py-2 px-2">VOYAGE</th>
                    <th className="py-2 px-2">CAUSE</th>
                    <th className="py-2 px-2">DELAY</th>
                    <th className="py-2 px-2">PORT</th>
                    <th className="py-2 px-2">RECOVERY</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E293B]/60 text-slate-200">
                  {[
                    { date: '2025-05-02', voy: 'Singapore ➔ Colombo', cause: 'Weather', delay: '+45m', port: 'Colombo', rec: 'Recovered +30m' },
                    { date: '2025-04-28', voy: 'Shanghai ➔ Singapore', cause: 'Port Congestion', delay: '+1h 20m', port: 'Singapore', rec: 'Recovered +15m' },
                    { date: '2025-04-21', voy: 'Singapore ➔ Colombo', cause: 'Traffic Density', delay: '+25m', port: 'Colombo', rec: 'Full Recovery' },
                    { date: '2025-04-14', voy: 'Ningbo ➔ Singapore', cause: 'Weather', delay: '+50m', port: 'Singapore', rec: 'Recovered +40m' }
                  ].map((row, i) => (
                    <tr key={i} className="hover:bg-slate-800/40">
                      <td className="py-2 px-2 font-mono text-slate-400">{row.date}</td>
                      <td className="py-2 px-2 font-bold text-white">{row.voy}</td>
                      <td className="py-2 px-2 text-amber-400 font-semibold">{row.cause}</td>
                      <td className="py-2 px-2 font-extrabold text-[#EF4444]">{row.delay}</td>
                      <td className="py-2 px-2 text-slate-300">{row.port}</td>
                      <td className="py-2 px-2 text-emerald-400 font-bold">{row.rec}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

        </div>

        {/* ── Modal Footer ── */}
        <div className="px-5 py-3 bg-[#0B132B] border-t border-[#1E293B] flex items-center justify-between text-xs">
          <span className="text-slate-400 text-[10px]">
            Active services: <strong className="text-white">ExtraTrees historical-delay regression + deterministic Delay Action rule</strong>
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#00F0FF] hover:bg-cyan-400 text-black font-extrabold text-xs tracking-wider transition-colors shadow-lg"
          >
            CLOSE ANALYSIS
          </button>
        </div>
      </div>
    </div>
  );
}
