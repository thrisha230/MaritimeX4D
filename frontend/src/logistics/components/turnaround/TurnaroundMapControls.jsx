import React, { useState } from 'react';
import {
  Layers, Crosshair, CloudRain, Wind, Waves, Compass,
  Eye, EyeOff, Sparkles, ChevronDown, ChevronUp, Anchor,
  Ship, ShieldAlert, Thermometer, Radio
} from 'lucide-react';

export default function TurnaroundMapControls({
  onSelectCameraPreset = () => {},
  activePreset = 'b103',
  layerStates = {
    aisFleet: true,
    vessels: true,
    berths: true,
    cranes: true,
    yard: true,
    anchorage: true,
    routes: true,
    portOps: true,
    weather: true,
    congestion: false
  },
  onToggleLayer = () => {},
  weather = {
    windKnots: 18,
    waveHeightM: 1.2,
    rainMm: 0.0,
    visibilityNm: 10,
    tempC: 21,
    impactLevel: 'LOW',
    etaImpactMin: 5
  },
  vesselTelemetry = {
    name: 'MSC LONDON',
    imo: '9781234',
    mmsi: '235092000',
    lat: '6.942° N',
    lon: '79.842° E',
    speed: '0.0 kn',
    heading: '350°',
    destination: 'COLOMBO',
    aisTimestamp: '12 sec ago'
  }
}) {
  const [layersOpen, setLayersOpen] = useState(false);
  const [weatherOpen, setWeatherOpen] = useState(false);

  const presets = [
    { id: 'b103', label: 'BERTH B103', center: [79.842, 6.942], zoom: 16.2, pitch: 60, bearing: 30 },
    { id: 'b102', label: 'BERTH B102', center: [79.845, 6.945], zoom: 16.0, pitch: 58, bearing: 32 },
    { id: 'fairway', label: 'FAIRWAY', center: [79.835, 6.948], zoom: 14.8, pitch: 52, bearing: 20 },
    { id: 'anchorage', label: 'ANCHORAGE', center: [79.812, 6.965], zoom: 13.5, pitch: 45, bearing: 10 },
    { id: 'port', label: 'PORT 3D', center: [79.840, 6.945], zoom: 14.2, pitch: 55, bearing: 25 }
  ];

  const layerItems = [
    { key: 'aisFleet', label: 'AIS Fleet Broadcast' },
    { key: 'vessels', label: 'Vessels 3D Models' },
    { key: 'berths', label: 'Berths (B101-B108)' },
    { key: 'cranes', label: 'STS Cranes (QC 01-05)' },
    { key: 'yard', label: 'Container Yard Density' },
    { key: 'anchorage', label: 'Anchorage Zones' },
    { key: 'routes', label: 'Operational Routes' },
    { key: 'portOps', label: 'Port Operations HUD' },
    { key: 'weather', label: 'Weather Radar' },
    { key: 'congestion', label: 'Congestion Heatmap' }
  ];

  return (
    <div className="flex flex-col gap-2 pointer-events-auto select-none font-mono text-xs max-w-[280px]">
      {/* Top Camera Presets Card */}
      <div className="bg-[#070D1E]/95 backdrop-blur-xl border border-[#1E293B] hover:border-cyan-500/40 rounded-xl p-2.5 shadow-2xl space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <div className="flex items-center gap-1.5 text-slate-300">
            <Crosshair className="w-3.5 h-3.5 text-[#00F0FF]" />
            <span className="text-[10px] font-black uppercase tracking-wider text-white">
              3D CAMERA PRESETS
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setLayersOpen(!layersOpen)}
              className={`p-1 rounded transition-colors ${layersOpen ? 'bg-cyan-950 text-[#00F0FF] border border-cyan-500/50' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
              title="Toggle Map Layers (Section 34)"
            >
              <Layers className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setWeatherOpen(!weatherOpen)}
              className={`p-1 rounded transition-colors ${weatherOpen ? 'bg-amber-950 text-amber-400 border border-amber-500/50' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
              title="Toggle Real Weather (Section 35)"
            >
              <CloudRain className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Preset Buttons Grid */}
        <div className="grid grid-cols-2 gap-1.5">
          {presets.slice(0, 4).map((p) => {
            const isSelected = activePreset === p.id;
            return (
              <button
                key={p.id}
                onClick={() => onSelectCameraPreset(p)}
                className={`px-2 py-1 rounded text-[9px] font-extrabold uppercase tracking-wider transition-all text-center truncate ${
                  isSelected
                    ? 'bg-cyan-950 text-[#00F0FF] border border-[#00F0FF] shadow-[0_0_10px_rgba(0,240,255,0.3)]'
                    : 'bg-[#0B132B] text-slate-300 hover:text-white border border-[#1E293B] hover:border-slate-600'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        <button
          onClick={() => onSelectCameraPreset(presets[4])}
          className={`w-full py-1 rounded text-[9px] font-extrabold uppercase tracking-wider transition-all text-center ${
            activePreset === 'port'
              ? 'bg-cyan-950 text-[#00F0FF] border border-[#00F0FF]'
              : 'bg-[#0B132B] text-slate-300 hover:text-white border border-[#1E293B]'
          }`}
        >
          {presets[4].label} OVERVIEW
        </button>
      </div>

      {/* Real Weather Widget (Section 35) */}
      {weatherOpen && (
        <div className="bg-[#070D1E]/95 backdrop-blur-xl border border-amber-500/50 rounded-xl p-2.5 shadow-2xl space-y-2 animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between border-b border-amber-900/40 pb-1.5">
            <span className="text-[9.5px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <CloudRain className="w-3.5 h-3.5 text-amber-400" />
              LIVE WEATHER (LKCMB)
            </span>
            <span className="px-1.5 py-0.2 rounded bg-amber-950/80 border border-amber-500/40 text-amber-400 text-[8px] font-bold">
              ● LIVE METEOROLOGY
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[9.5px]">
            <div className="p-1.5 rounded bg-[#0B132B] border border-[#1E293B]">
              <span className="text-slate-400 block text-[8px]">WIND</span>
              <div className="text-white font-extrabold flex items-center gap-1">
                <Wind className="w-3 h-3 text-cyan-400" />
                {weather.windKnots} kn NW
              </div>
            </div>
            <div className="p-1.5 rounded bg-[#0B132B] border border-[#1E293B]">
              <span className="text-slate-400 block text-[8px]">WAVE SWELL</span>
              <div className="text-white font-extrabold flex items-center gap-1">
                <Waves className="w-3 h-3 text-cyan-400" />
                {weather.waveHeightM} m
              </div>
            </div>
            <div className="p-1.5 rounded bg-[#0B132B] border border-[#1E293B]">
              <span className="text-slate-400 block text-[8px]">PRECIPITATION</span>
              <div className="text-white font-extrabold">Rain (0.0 mm/h)</div>
            </div>
            <div className="p-1.5 rounded bg-[#0B132B] border border-[#1E293B]">
              <span className="text-slate-400 block text-[8px]">VISIBILITY</span>
              <div className="text-white font-extrabold">{weather.visibilityNm} NM</div>
            </div>
          </div>

          {/* Weather Impact Bar */}
          <div className="p-1.5 rounded bg-emerald-950/50 border border-emerald-500/40 flex items-center justify-between text-[9px]">
            <span className="text-emerald-300 font-bold">Weather impact: {weather.impactLevel}</span>
            <span className="text-slate-300 font-extrabold">ETA impact: +{weather.etaImpactMin} min</span>
          </div>
        </div>
      )}

      {/* Layer Toggles Drawer (Section 34) */}
      {layersOpen && (
        <div className="bg-[#070D1E]/95 backdrop-blur-xl border border-cyan-500/50 rounded-xl p-2.5 shadow-2xl space-y-1.5 animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between border-b border-[#1E293B] pb-1.5">
            <span className="text-[9.5px] font-black uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#00F0FF]" />
              MAP LAYERS (SECTION 34)
            </span>
            <span className="text-[8.5px] text-slate-400 font-bold">10 Filters</span>
          </div>

          <div className="space-y-1 max-h-48 overflow-y-auto custom-scrollbar pr-0.5">
            {layerItems.map((item) => {
              const active = !!layerStates[item.key];
              return (
                <div
                  key={item.key}
                  onClick={() => onToggleLayer(item.key)}
                  className="flex items-center justify-between p-1.5 rounded bg-[#0B132B] hover:bg-[#1E293B] border border-[#1E293B] cursor-pointer transition-all text-[9.5px]"
                >
                  <span className={active ? 'text-white font-bold' : 'text-slate-500'}>
                    {item.label}
                  </span>
                  <span className={`px-1.5 py-0.2 rounded text-[8px] font-extrabold ${active ? 'bg-cyan-950 border border-cyan-500/50 text-[#00F0FF]' : 'bg-slate-900 border border-slate-700 text-slate-500'}`}>
                    {active ? 'ON' : 'OFF'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
