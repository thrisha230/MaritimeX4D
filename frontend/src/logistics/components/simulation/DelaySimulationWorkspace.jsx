import React from 'react';
import { Gauge, Minus, Plus, SlidersHorizontal } from 'lucide-react';
import { DELAY_PRESETS, calculateDelaySimulation, formatEta, formatSigned } from '../../simulation/simulationEngine';
import { AIRecommendationCard, BeforeAfterComparison, SimulationActions, SimulationModeBanner } from './SimulationUI';

const selectClass = 'w-full rounded-lg bg-[#0C1830] px-2 py-1.5 text-[9px] font-bold text-white outline-none focus:ring-1 focus:ring-cyan-400';

export default function DelaySimulationWorkspace({
  liveState,
  parameters,
  result,
  approved,
  showAlternatives,
  onChange,
  onPreset,
  onToggleAlternatives,
  onApprove,
  onReset,
  onExit,
  presets = DELAY_PRESETS,
}) {
  const alternatives = Object.entries(presets).map(([id, preset]) => ({
    id,
    label: preset.label,
    result: calculateDelaySimulation(liveState, preset),
  }));
  const recoveredTone = result.timeRecoveredMinutes >= 0 ? 'better' : 'worse';
  const comparisonRows = [
    { label: 'ETA', before: formatEta(liveState.etaIso), after: formatEta(result.etaIso), tone: recoveredTone },
    { label: 'Delay', before: `${liveState.delayMinutes} min`, after: `${result.delayMinutes} min`, tone: recoveredTone },
    { label: 'Speed', before: `${liveState.speedKnots.toFixed(1)} kn`, after: `${result.speedKnots.toFixed(1)} kn`, tone: 'neutral' },
    { label: 'Distance', before: `${liveState.distanceNm} NM`, after: `${result.distanceNm} NM`, tone: result.distanceNm <= liveState.distanceNm ? 'better' : 'worse' },
    { label: 'Duration', before: `${liveState.voyageDurationHours.toFixed(1)} h`, after: `${result.voyageDurationHours.toFixed(1)} h`, tone: result.voyageDurationHours <= liveState.voyageDurationHours ? 'better' : 'worse' },
    { label: 'Fuel', before: 'Baseline', after: formatSigned(result.fuelImpactPercent, '%'), tone: result.fuelImpactPercent <= 0 ? 'better' : 'worse' },
    { label: 'Weather', before: liveState.weatherRisk, after: result.weatherRisk, tone: result.weatherRisk === 'LOW' ? 'better' : 'neutral' },
    { label: 'Congestion', before: liveState.congestionImpact, after: result.congestionImpact, tone: result.congestionImpact === 'LOW' ? 'better' : 'neutral' },
    { label: 'Arrival', before: 'DELAYED', after: result.arrivalStatus, tone: recoveredTone },
  ];

  return (
    <div className="space-y-3">
      <SimulationModeBanner title="What-if Delay Simulation · Live Voyage Unchanged" approved={Boolean(approved)} />

      <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_1fr_0.9fr] gap-3">
        <div className="rounded-xl bg-[#091326] p-3">
          <div className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.14em] text-white">
            <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-300" /> Simulation Controls
          </div>

          <div className="mt-3">
            <div className="flex items-center justify-between text-[8px] uppercase tracking-wider text-slate-500">
              <span>Vessel speed</span>
              <span>Live {liveState.speedKnots.toFixed(1)} kn · Simulated <strong className="text-cyan-300">{Number(parameters.speed).toFixed(1)} kn</strong></span>
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <button onClick={() => onChange({ speed: Math.max(6, Number(parameters.speed) - 0.1) })} className="p-1.5 rounded-lg bg-[#101B31] text-slate-300"><Minus className="w-3 h-3" /></button>
              <input type="range" min="6" max="22" step="0.1" value={parameters.speed} onChange={event => onChange({ speed: Number(event.target.value) })} className="flex-1 accent-cyan-400" />
              <button onClick={() => onChange({ speed: Math.min(22, Number(parameters.speed) + 0.1) })} className="p-1.5 rounded-lg bg-[#101B31] text-slate-300"><Plus className="w-3 h-3" /></button>
              <input type="number" min="6" max="22" step="0.1" value={parameters.speed} onChange={event => onChange({ speed: Number(event.target.value) })} className="w-16 rounded-lg bg-[#0C1830] px-2 py-1.5 text-[9px] text-white outline-none" />
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="text-[8px] uppercase tracking-wider text-slate-500">Route strategy
              <select value={parameters.routeStrategy} onChange={event => onChange({ routeStrategy: event.target.value })} className={`${selectClass} mt-1`}>
                <option value="CURRENT">Current Route</option><option value="AI_OPTIMIZED">AI Optimized Route</option>
                <option value="WEATHER_AVOIDANCE">Weather Avoidance</option><option value="SHORTEST">Shortest Route</option>
                <option value="FUEL_EFFICIENT">Fuel Efficient Route</option>
              </select>
            </label>
            <label className="text-[8px] uppercase tracking-wider text-slate-500">Arrival strategy
              <select value={parameters.arrivalStrategy} onChange={event => onChange({ arrivalStrategy: event.target.value })} className={`${selectClass} mt-1`}>
                <option value="CURRENT">Current Timing</option><option value="REVISED_WINDOW">Revised Berth Window</option><option value="ECONOMICAL">Economical Arrival</option>
              </select>
            </label>
            <label className="text-[8px] uppercase tracking-wider text-slate-500">Weather strategy
              <select value={parameters.weatherStrategy} onChange={event => onChange({ weatherStrategy: event.target.value })} className={`${selectClass} mt-1`}>
                <option value="CURRENT">Current Weather Route</option><option value="AVOID_SEVERE">Avoid Severe Weather</option><option value="AI_OPTIMIZED">AI Weather Optimized</option>
              </select>
            </label>
            <label className="text-[8px] uppercase tracking-wider text-slate-500">Congestion strategy
              <select value={parameters.congestionStrategy} onChange={event => onChange({ congestionStrategy: event.target.value })} className={`${selectClass} mt-1`}>
                <option value="CURRENT">Current Arrival Window</option><option value="ALTERNATIVE_WINDOW">Alternative Window</option><option value="REDUCED_WAIT">Reduced Anchorage Wait</option>
              </select>
            </label>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="text-[8px] uppercase tracking-wider text-slate-500">Departure adjustment · {parameters.departureAdjustment} min
              <input type="range" min="-30" max="60" step="5" value={parameters.departureAdjustment} onChange={event => onChange({ departureAdjustment: Number(event.target.value) })} className="mt-2 w-full accent-cyan-400" />
            </label>
            <label className="text-[8px] uppercase tracking-wider text-slate-500">Expected waiting · {parameters.waitingMinutes} min
              <input type="range" min="0" max="90" step="2" value={parameters.waitingMinutes} onChange={event => onChange({ waitingMinutes: Number(event.target.value) })} className="mt-2 w-full accent-amber-400" />
            </label>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {Object.entries(presets).map(([id, preset]) => (
              <button key={id} onClick={() => onPreset(preset)} className="rounded-lg bg-[#101B31] hover:bg-cyan-950/70 px-2 py-1.5 text-[8px] font-bold text-slate-300 hover:text-cyan-300">
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <BeforeAfterComparison title="Current Plan vs Simulated Plan" rows={comparisonRows} />

        <div className="space-y-3">
          <AIRecommendationCard>
            Simulation indicates that changing speed from <strong>{liveState.speedKnots.toFixed(1)} kn</strong> to <strong>{result.speedKnots.toFixed(1)} kn</strong> with the selected route and arrival strategy changes predicted delay from <strong>{liveState.delayMinutes} minutes</strong> to <strong>{result.delayMinutes} minutes</strong>.
            Estimated time recovered is <strong>{result.timeRecoveredMinutes} minutes</strong>; estimated fuel impact is <strong>{formatSigned(result.fuelImpactPercent, '%')}</strong>. Weather exposure is projected as <strong>{result.weatherRisk}</strong>.
          </AIRecommendationCard>
          <div className="rounded-xl bg-[#091326] p-3">
            <div className="flex items-center gap-2 text-[9px] font-black uppercase tracking-wider text-white"><Gauge className="w-3.5 h-3.5 text-teal-300" /> Overall Recommendation</div>
            <div className="mt-2 text-lg font-black text-teal-300">{result.arrivalStatus}</div>
            <div className="mt-1 text-[9px] text-slate-400">Operational risk: {result.operationalRisk} · Congestion: {result.congestionImpact}</div>
          </div>
        </div>
      </div>

      {showAlternatives && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {alternatives.map(option => (
            <button key={option.id} onClick={() => onPreset(presets[option.id])} className="rounded-xl bg-[#091326] p-3 text-left hover:bg-[#0D1A31] transition-colors">
              <div className="text-[8px] font-black uppercase tracking-wider text-cyan-300">{option.label}</div>
              <div className="mt-1 text-sm font-black text-white">{option.result.delayMinutes} min delay</div>
              <div className="mt-1 text-[8px] text-slate-400">Fuel {formatSigned(option.result.fuelImpactPercent, '%')} · {option.result.weatherRisk} weather</div>
            </button>
          ))}
        </div>
      )}

      <SimulationActions onApprove={onApprove} onCompare={onToggleAlternatives} onReset={onReset} onExit={onExit} approveLabel="Apply Optimized Plan" />
    </div>
  );
}
