import React, { useState } from 'react';
import {
  Layers, Crosshair, Eye, EyeOff, Navigation,
  Ship, Anchor, CloudRain, ShieldAlert, Sparkles, ChevronDown, ChevronUp
} from 'lucide-react';

export default function DelayMapControls({
  onSelectCameraPreset = null,
  activePreset = 'full',
  layerStates = {
    aisFleet: true,
    plannedRoute: true,
    actualRoute: true,
    delayZone: true,
    simulatedRoute: true,
    weather: false,
    portZones: true
  },
  onToggleLayer = null
}) {
  const [isExpanded, setIsExpanded] = useState(false);

  const presets = [
    { id: 'full', label: 'FULL ROUTE', center: [88.500, 7.800], zoom: 4.8, pitch: 35, bearing: 0 },
    { id: 'delay', label: 'DELAY EVENT', center: [80.071, 6.212], zoom: 8.4, pitch: 52, bearing: 18 },
    { id: 'vessel', label: 'LIVE VESSEL', center: [92.450, 6.214], zoom: 7.4, pitch: 45, bearing: 25 },
    { id: 'port', label: 'COLOMBO PORT', center: [79.845, 6.942], zoom: 12.8, pitch: 58, bearing: 30 }
  ];

  return (
    <div
      className="bg-[#070D1E]/92 backdrop-blur-2xl border border-[#1E293B] hover:border-cyan-500/40 rounded-2xl p-2.5 text-xs font-mono shadow-2xl pointer-events-auto select-none transition-all duration-300 space-y-2 max-w-xs"
      style={{
        boxShadow: '0 20px 40px rgba(0, 0, 0, 0.8), 0 0 20px rgba(0, 240, 255, 0.1)'
      }}
    >
      {/* ── Camera Presets Header & Buttons ── */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-1.5 text-slate-300">
          <Crosshair className="w-3.5 h-3.5 text-[#00F0FF]" />
          <span className="text-[10px] font-black uppercase tracking-wider text-white">
            CAMERA PRESETS
          </span>
        </div>
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800 transition-colors"
          title="Toggle Layer Filters"
        >
          <Layers className="w-3.5 h-3.5 text-cyan-400" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {presets.map((p) => {
          const isSelected = activePreset === p.id;
          return (
            <button
              key={p.id}
              onClick={() => onSelectCameraPreset && onSelectCameraPreset(p)}
              className={`px-2 py-1.5 rounded-lg text-[9px] font-extrabold uppercase tracking-wider transition-all text-center truncate ${
                isSelected
                  ? 'bg-cyan-950 text-[#00F0FF] border border-[#00F0FF] shadow-[0_0_10px_rgba(0,240,255,0.4)]'
                  : 'bg-[#0B132B] text-slate-300 hover:text-white border border-slate-800 hover:border-slate-600'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* ── Collapsible Map Layers Drawer ── */}
      {isExpanded && (
        <div className="pt-2 border-t border-slate-800 space-y-1.5 animate-fadeIn">
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block px-1">
            GEOSPATIAL LAYERS
          </span>

          <div className="space-y-1">
            {/* Planned Route */}
            <div
              onClick={() => onToggleLayer && onToggleLayer('plannedRoute')}
              className="flex items-center justify-between p-1.5 rounded-lg bg-[#0B132B]/60 hover:bg-[#0B132B] cursor-pointer text-[10px]"
            >
              <div className="flex items-center gap-2">
                <span className="w-2 h-0.5 border-t-2 border-dotted border-slate-400" />
                <span className="text-slate-200">Planned Route</span>
              </div>
              <span className={`text-[9px] font-bold ${layerStates.plannedRoute ? 'text-emerald-400' : 'text-slate-600'}`}>
                {layerStates.plannedRoute ? 'ON' : 'OFF'}
              </span>
            </div>

            {/* Actual Route */}
            <div
              onClick={() => onToggleLayer && onToggleLayer('actualRoute')}
              className="flex items-center justify-between p-1.5 rounded-lg bg-[#0B132B]/60 hover:bg-[#0B132B] cursor-pointer text-[10px]"
            >
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-1 bg-[#00F0FF] rounded-sm" />
                <span className="text-slate-200">Actual SOG Route</span>
              </div>
              <span className={`text-[9px] font-bold ${layerStates.actualRoute ? 'text-emerald-400' : 'text-slate-600'}`}>
                {layerStates.actualRoute ? 'ON' : 'OFF'}
              </span>
            </div>

            {/* Delay Zone */}
            <div
              onClick={() => onToggleLayer && onToggleLayer('delayZone')}
              className="flex items-center justify-between p-1.5 rounded-lg bg-[#0B132B]/60 hover:bg-[#0B132B] cursor-pointer text-[10px]"
            >
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-1 bg-[#EF4444] rounded-sm shadow-[0_0_5px_rgba(239,68,68,0.8)]" />
                <span className="text-slate-200">Delay Incident Halo</span>
              </div>
              <span className={`text-[9px] font-bold ${layerStates.delayZone ? 'text-emerald-400' : 'text-slate-600'}`}>
                {layerStates.delayZone ? 'ON' : 'OFF'}
              </span>
            </div>

            {/* Simulated Route */}
            <div
              onClick={() => onToggleLayer && onToggleLayer('simulatedRoute')}
              className="flex items-center justify-between p-1.5 rounded-lg bg-[#0B132B]/60 hover:bg-[#0B132B] cursor-pointer text-[10px]"
            >
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-1 bg-[#10B981] rounded-sm" />
                <span className="text-slate-200">Digital Twin Route</span>
              </div>
              <span className={`text-[9px] font-bold ${layerStates.simulatedRoute ? 'text-emerald-400' : 'text-slate-600'}`}>
                {layerStates.simulatedRoute ? 'ON' : 'OFF'}
              </span>
            </div>

            {/* Weather Heatmap */}
            <div
              onClick={() => onToggleLayer && onToggleLayer('weather')}
              className="flex items-center justify-between p-1.5 rounded-lg bg-[#0B132B]/60 hover:bg-[#0B132B] cursor-pointer text-[10px]"
            >
              <div className="flex items-center gap-2">
                <CloudRain className="w-3 h-3 text-cyan-400" />
                <span className="text-slate-200">Monsoon Swell Wave</span>
              </div>
              <span className={`text-[9px] font-bold ${layerStates.weather ? 'text-emerald-400' : 'text-slate-600'}`}>
                {layerStates.weather ? 'ON' : 'OFF'}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
