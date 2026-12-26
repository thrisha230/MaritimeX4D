import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import ReactECharts from 'echarts-for-react';
import { useMaritime } from '../../context/MaritimeContext';
import {
  Compass, Clock, AlertTriangle, Anchor,
  Sliders, Route as RouteIcon, Sparkles, CheckSquare,
  History, Maximize2, ExternalLink, ShieldAlert, CheckCircle2,
  Radar, Wind, Waves, Eye, Layers, Ship, Play, Pause, RotateCcw,
  ArrowUpRight, Activity, Calendar
} from 'lucide-react';

// ── Realistic Multi-Tile Satellite Ocean Viewport with Live Moving Ships ────────
function LiveOceanViewport({
  mode = 'command',
  showRoutes = false,
  showWeather = false,
  showPort = false,
  showCollision = false,
  showAnomaly = false,
  showAlternatives = false,
  showDigitalTwin = false,
  portName = 'COLOMBO',
  activeRoute = 'ROUTE_C',
  children
}) {
  const { vessels, selectedVessel } = useMaritime();

  // Bounding box geodetic mapping for overview (Bay of Bengal / Malacca / Sri Lanka)
  // lon: 77°E - 105°E, lat: 0.5°N - 14.5°N
  const getPercentCoords = (lon, lat) => {
    if (mode === 'congestion' || mode === 'turnaround') {
      // Zoomed into Colombo Harbor: lon 79.83 - 79.87, lat 6.93 - 6.965
      const px = ((lon - 79.83) / (79.87 - 79.83)) * 100;
      const py = ((6.965 - lat) / (6.965 - 6.93)) * 100;
      return {
        x: Math.max(8, Math.min(92, px)),
        y: Math.max(8, Math.min(92, py))
      };
    }

    if (mode === 'collision') {
      // Zoomed into collision encounter corridor: lon 91.8 - 93.1, lat 5.8 - 6.6
      const px = ((lon - 91.8) / (93.1 - 91.8)) * 100;
      const py = ((6.6 - lat) / (6.6 - 5.8)) * 100;
      return {
        x: Math.max(10, Math.min(90, px)),
        y: Math.max(10, Math.min(90, py))
      };
    }

    // Default regional projection
    const px = ((lon - 77.0) / (105.0 - 77.0)) * 100;
    const py = ((14.5 - lat) / (14.5 - 0.5)) * 100;
    return {
      x: Math.max(5, Math.min(95, px)),
      y: Math.max(5, Math.min(95, py))
    };
  };

  // Satellite background tile image based on mode
  const bgSatelliteTile = (mode === 'congestion' || mode === 'turnaround')
    ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/13/4650/5914' // Real Colombo port satellite tile
    : 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/5/15/23'; // Real Bay of Bengal deep ocean tile

  // Live positions of target vessels
  const mscLondon = vessels.find(v => v.id === 'VESSEL-001') || vessels[0];
  const atlanticCarrier = vessels.find(v => v.id === 'VESSEL-006') || vessels[1];
  const maerskHorizon = vessels.find(v => v.id === 'VESSEL-003') || vessels[2];
  const kmtcBusan = vessels.find(v => v.id === 'VESSEL-008');
  const colomboTrader = vessels.find(v => v.id === 'VESSEL-009');
  const lankaTug = vessels.find(v => v.id === 'VESSEL-010');

  const mscCoords = getPercentCoords(mscLondon.lon, mscLondon.lat);
  const atlanticCoords = getPercentCoords(atlanticCarrier.lon, atlanticCarrier.lat);
  const maerskCoords = getPercentCoords(maerskHorizon.lon, maerskHorizon.lat);
  const kmtcCoords = kmtcBusan ? getPercentCoords(kmtcBusan.lon, kmtcBusan.lat) : { x: 38, y: 35 };
  const traderCoords = colomboTrader ? getPercentCoords(colomboTrader.lon, colomboTrader.lat) : { x: 55, y: 52 };
  const tugCoords = lankaTug ? getPercentCoords(lankaTug.lon, lankaTug.lat) : { x: 64, y: 44 };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#030B1E] select-none">
      {/* ── 1. Real High-Resolution ESRI World Imagery Satellite Backdrop ── */}
      <div
        className="absolute inset-0 bg-cover bg-center transition-all duration-700"
        style={{
          backgroundImage: `radial-gradient(circle at 50% 50%, rgba(0, 240, 255, 0.06) 0%, transparent 70%), url('${bgSatelliteTile}')`,
          filter: 'contrast(1.18) brightness(0.88)'
        }}
      />

      {/* ── 2. Deep Bathymetric Depth Contours & Seamark Nautical Mesh ── */}
      <div
        className="absolute inset-0 opacity-25 pointer-events-none"
        style={{
          backgroundImage: `radial-gradient(#00F0FF 0.8px, transparent 0.8px), radial-gradient(#38BDF8 0.6px, #070D1E 0.6px)`,
          backgroundSize: '28px 28px',
          backgroundPosition: '0 0, 14px 14px'
        }}
      />

      {/* ── 3. Dynamic SVG Nautical Overlays & Trajectories ── */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs>
          <linearGradient id="cyanTrail" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#00F0FF" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#00F0FF" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id="redTrail" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#EF4444" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#EF4444" stopOpacity="0.95" />
          </linearGradient>
          <filter id="glowCyan" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="1.5" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* Real Shipping Lanes (TSS) */}
        {(mode === 'command' || mode === 'future') && (
          <g opacity="0.45">
            <path d="M 5 80 Q 30 70 55 58 T 95 35" fill="none" stroke="#00F0FF" strokeWidth="0.6" strokeDasharray="1.5 1.5" />
            <path d="M 8 50 Q 40 55 70 52 T 96 68" fill="none" stroke="#38BDF8" strokeWidth="0.5" strokeDasharray="1 1.5" />
          </g>
        )}

        {/* ── ETA & Delay Corridor Route Line ── */}
        {(showRoutes || mode === 'eta' || mode === 'delay') && (
          <g>
            {/* Historical AIS Track (Blue) */}
            <path d="M 12 85 L 35 72 L 55 60" fill="none" stroke="#0284C7" strokeWidth="1.2" strokeOpacity="0.9" />
            {/* Planned Trajectory (Bright Cyan) */}
            <path d="M 55 60 Q 70 45 88 25" fill="none" stroke="#00F0FF" strokeWidth="1" strokeOpacity="0.95" filter="url(#glowCyan)" />
            {/* Predicted Trajectory (Dashed Gold) */}
            <path d="M 55 60 Q 68 48 80 38" fill="none" stroke="#F59E0B" strokeWidth="0.9" strokeDasharray="1.5 1" strokeOpacity="0.9" />
          </g>
        )}

        {/* ── Trajectory Anomaly Divergence (Panel 6) ── */}
        {showAnomaly && (
          <g>
            {/* Expected Trajectory (Cyan Dashed) */}
            <path d="M 15 75 Q 45 58 75 42" fill="none" stroke="#00F0FF" strokeWidth="1" strokeDasharray="2 1.5" strokeOpacity="0.8" />
            {/* Actual Deviating Trajectory (Red Solid) */}
            <path d="M 15 75 Q 40 68 58 78" fill="none" stroke="#EF4444" strokeWidth="1.4" strokeOpacity="0.95" />
            {/* Anomaly Detection Pulsing Reticle */}
            <circle cx="58" cy="78" r="4" fill="none" stroke="#EF4444" strokeWidth="0.8" strokeDasharray="1 1" />
            <circle cx="58" cy="78" r="2" fill="rgba(239,68,68,0.4)" stroke="#EF4444" strokeWidth="0.5" />
          </g>
        )}

        {/* ── Route Optimization Alternatives (Panel 9 & 11) ── */}
        {showAlternatives && (
          <g>
            {/* Route A - Direct Pass (Amber Dashed) */}
            <path d="M 20 80 Q 45 62 82 28" fill="none" stroke="#F59E0B" strokeWidth="0.9" strokeDasharray="1.5 1" strokeOpacity="0.75" />
            {/* Route B - South Loop (Blue Dashed) */}
            <path d="M 20 80 Q 52 92 82 28" fill="none" stroke="#38BDF8" strokeWidth="0.9" strokeDasharray="1.5 1" strokeOpacity="0.75" />
            {/* Route C - static visual corridor (Cyan Solid Glowing) */}
            <path d="M 20 80 Q 42 48 82 28" fill="none" stroke="#00F0FF" strokeWidth="1.4" strokeOpacity="0.95" filter="url(#glowCyan)" />
          </g>
        )}

        {/* ── Collision Risk Encounter Vectors (Panel 7) ── */}
        {showCollision && (
          <g>
            {/* Vessel 1 Trajectory Vector */}
            <line x1={mscCoords.x} y1={mscCoords.y} x2="52" y2="52" stroke="#00F0FF" strokeWidth="1" strokeDasharray="1.5 1" />
            {/* Vessel 2 (Atlantic Carrier) Trajectory Vector */}
            <line x1={atlanticCoords.x} y1={atlanticCoords.y} x2="52" y2="52" stroke="#EF4444" strokeWidth="1" strokeDasharray="1.5 1" />
            {/* CPA Danger Zone Circle (0.62 NM) */}
            <circle cx="52" cy="52" r="6" fill="rgba(239, 68, 68, 0.25)" stroke="#EF4444" strokeWidth="0.9" />
            <circle cx="52" cy="52" r="3" fill="rgba(239, 68, 68, 0.45)" stroke="#EF4444" strokeWidth="0.6" strokeDasharray="1 1" />
          </g>
        )}

        {/* ── Weather Risk Cyclone Vortex (Panel 8) ── */}
        {showWeather && (
          <g transform="translate(68, 42)">
            {/* Outer Convective Cloud Ring */}
            <circle r="22" fill="rgba(16, 185, 129, 0.16)" stroke="#10B981" strokeWidth="0.4" strokeDasharray="1 1" />
            {/* Squall Band */}
            <circle r="15" fill="rgba(250, 204, 21, 0.26)" stroke="#FACC15" strokeWidth="0.5" />
            {/* Severe Gale Ring */}
            <circle r="10" fill="rgba(245, 158, 11, 0.42)" stroke="#F59E0B" strokeWidth="0.6" />
            {/* Eyewall Core */}
            <circle r="5.5" fill="rgba(239, 68, 68, 0.65)" stroke="#EF4444" strokeWidth="0.8" />
            {/* Eye of Cyclone */}
            <circle r="2" fill="#030B1E" stroke="#00F0FF" strokeWidth="0.5" />

            {/* Counter-Clockwise Spiral Arms */}
            <path d="M 0 -2 Q 8 -8 16 -3 T 22 12" fill="none" stroke="#EF4444" strokeWidth="0.7" strokeDasharray="1.5 1" />
            <path d="M 0 2 Q -8 8 -16 3 T -22 -12" fill="none" stroke="#F59E0B" strokeWidth="0.7" strokeDasharray="1.5 1" />
            <path d="M -2 0 Q -8 -8 -3 -16 T 12 -22" fill="none" stroke="#FACC15" strokeWidth="0.6" strokeDasharray="1 1" />
          </g>
        )}

        {/* ── Heatmap strictly scoped to weather page only (Panel 8) ── */}

        {/* ── 4D Digital Twin Prediction Vectors (Panel 10) ── */}
        {showDigitalTwin && (
          <g>
            {/* Forward-facing prediction cones */}
            <polygon points="50,60 44,45 56,45" fill="rgba(0, 240, 255, 0.15)" stroke="#00F0FF" strokeWidth="0.5" strokeDasharray="1 1" />
            <circle cx="50" cy="45" r="3" fill="none" stroke="#F59E0B" strokeWidth="0.7" />
          </g>
        )}
      </svg>

      {/* ── 4. Live Moving 3D Container Ship 1: MSC LONDON ── */}
      {mode !== 'congestion' && mode !== 'turnaround' && (
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none transition-all duration-300 ease-out"
          style={{
            left: `${mscCoords.x}%`,
            top: `${mscCoords.y}%`
          }}
        >
          <div className="relative flex flex-col items-center">
            {/* White Foaming Sea Wake Trail behind stern */}
            <div
              style={{
                position: 'absolute',
                top: '16px',
                left: '50%',
                transform: `translateX(-50%) rotate(${((mscLondon.heading || 231) + 180) % 360}deg)`,
                transformOrigin: 'top center',
                width: '18px',
                height: '42px',
                background: 'linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(147,197,253,0.45) 35%, rgba(56,189,248,0.12) 80%, transparent 100%)',
                clipPath: 'polygon(30% 0%, 70% 0%, 100% 100%, 0% 100%)',
                filter: 'blur(0.8px)'
              }}
            />

            {/* 3D Container Ship Hull SVG */}
            <svg
              width="20"
              height="38"
              viewBox="0 0 26 52"
              style={{
                transform: `rotate(${mscLondon.heading || 231}deg)`,
                filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.95))'
              }}
            >
              <path d="M13 2 C 20 8, 22 18, 21 46 L 5 46 C 4 18, 6 8, 13 2 Z" fill="#0B132B" stroke="#00F0FF" strokeWidth="1.6" />
              <path d="M13 4 C 18 9, 20 18, 19 44 L 7 44 C 6 18, 8 9, 13 4 Z" fill="#1E293B" />
              <rect x="9" y="11" width="3.5" height="5" rx="0.5" fill="#EF4444" />
              <rect x="13.5" y="11" width="3.5" height="5" rx="0.5" fill="#38BDF8" />
              <rect x="9" y="18" width="3.5" height="5" rx="0.5" fill="#F59E0B" />
              <rect x="13.5" y="18" width="3.5" height="5" rx="0.5" fill="#10B981" />
              <rect x="9" y="25" width="3.5" height="5" rx="0.5" fill="#00F0FF" />
              <rect x="13.5" y="25" width="3.5" height="5" rx="0.5" fill="#EF4444" />
              <rect x="8" y="39" width="10" height="5" rx="1" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="0.7" />
            </svg>

            {/* Live Vessel Telemetry Tag */}
            <div className="mt-0.5 px-1.5 py-0.2 rounded bg-black/90 border border-slate-700 text-[7px] font-mono text-white whitespace-nowrap font-bold flex items-center gap-1 shadow-xl">
              <span>MSC LONDON</span>
              <span className="text-[#00F0FF]">{mscLondon.speed} kn</span>
              <span className="text-emerald-400 text-[6px]">● LIVE</span>
            </div>
          </div>
        </div>
      )}

      {/* ── 5. Live Moving 3D Vessel 2: ATLANTIC CARRIER (On collision course in Panel 7 or Command) ── */}
      {(showCollision || mode === 'command') && (
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none transition-all duration-300 ease-out"
          style={{
            left: `${atlanticCoords.x}%`,
            top: `${atlanticCoords.y}%`
          }}
        >
          <div className="relative flex flex-col items-center">
            {/* Stern Wake */}
            <div
              style={{
                position: 'absolute',
                top: '14px',
                left: '50%',
                transform: `translateX(-50%) rotate(${((atlanticCarrier.heading || 51) + 180) % 360}deg)`,
                transformOrigin: 'top center',
                width: '15px',
                height: '36px',
                background: 'linear-gradient(180deg, rgba(255,255,255,0.9) 0%, rgba(248,113,113,0.35) 45%, transparent 100%)',
                clipPath: 'polygon(30% 0%, 70% 0%, 100% 100%, 0% 100%)',
                filter: 'blur(0.8px)'
              }}
            />

            {/* Cargo Vessel SVG */}
            <svg
              width="17"
              height="33"
              viewBox="0 0 26 52"
              style={{
                transform: `rotate(${atlanticCarrier.heading || 51}deg)`,
                filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.95))'
              }}
            >
              <path d="M13 2 C 20 8, 22 18, 21 46 L 5 46 C 4 18, 6 8, 13 2 Z" fill="#0B132B" stroke="#EF4444" strokeWidth="1.6" />
              <rect x="9" y="11" width="3.5" height="5" rx="0.5" fill="#EF4444" />
              <rect x="13.5" y="11" width="3.5" height="5" rx="0.5" fill="#F59E0B" />
              <rect x="8" y="39" width="10" height="5" rx="1" fill="#F8FAFC" />
            </svg>

            <span className="text-[7px] font-mono text-white bg-black/90 px-1 rounded mt-0.5 border border-red-500/50 font-bold flex items-center gap-0.5">
              <span>ATLANTIC CARRIER</span>
              <span className="text-red-400 text-[6px]">● 12.0 kn</span>
            </span>

            {/* Collision Danger Reticle in Collision Mode */}
            {showCollision && (
              <div className="absolute -left-12 top-6 bg-red-950/95 border border-red-500 px-1.5 py-0.5 rounded text-[6.5px] text-red-300 font-bold flex items-center gap-1 shadow-2xl">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping" />
                CPA: 0.62 NM (23 min)
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── 5B. Live Harbor Vessels for Colombo Congestion & Turnaround (Panels 4 & 5) ── */}
      {(mode === 'congestion' || mode === 'turnaround') && (
        <>
          {/* KMTC BUSAN */}
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none transition-all duration-300 ease-out"
            style={{ left: `${kmtcCoords.x}%`, top: `${kmtcCoords.y}%` }}
          >
            <div className="relative flex flex-col items-center">
              <svg width="18" height="34" viewBox="0 0 26 52" style={{ transform: `rotate(${kmtcBusan?.heading || 145}deg)`, filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.95))' }}>
                <path d="M13 2 C 20 8, 22 18, 21 46 L 5 46 C 4 18, 6 8, 13 2 Z" fill="#0B132B" stroke="#00F0FF" strokeWidth="1.6" />
                <rect x="9" y="14" width="8" height="18" fill="#38BDF8" rx="0.5" />
                <rect x="8" y="38" width="10" height="5" fill="#F8FAFC" />
              </svg>
              <span className="text-[6px] font-mono text-white bg-black/90 px-1 rounded mt-0.5 border border-cyan-500/50 font-bold whitespace-nowrap">
                KMTC BUSAN ({kmtcBusan?.speed || 4.8} kn)
              </span>
            </div>
          </div>

          {/* COLOMBO TRADER */}
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none transition-all duration-300 ease-out"
            style={{ left: `${traderCoords.x}%`, top: `${traderCoords.y}%` }}
          >
            <div className="relative flex flex-col items-center">
              <svg width="16" height="30" viewBox="0 0 26 52" style={{ transform: `rotate(${colomboTrader?.heading || 180}deg)`, filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.95))' }}>
                <path d="M13 2 C 20 8, 22 18, 21 46 L 5 46 C 4 18, 6 8, 13 2 Z" fill="#0B132B" stroke="#06D6A0" strokeWidth="1.6" />
                <rect x="9" y="12" width="8" height="16" fill="#10B981" rx="0.5" />
                <rect x="8" y="38" width="10" height="5" fill="#F8FAFC" />
              </svg>
              <span className="text-[6px] font-mono text-white bg-black/90 px-1 rounded mt-0.5 border border-emerald-500/50 font-bold whitespace-nowrap">
                COLOMBO TRADER ({colomboTrader?.speed || 3.5} kn)
              </span>
            </div>
          </div>

          {/* LANKA TUG 01 */}
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none transition-all duration-300 ease-out"
            style={{ left: `${tugCoords.x}%`, top: `${tugCoords.y}%` }}
          >
            <div className="relative flex flex-col items-center">
              <svg width="15" height="24" viewBox="0 0 22 36" style={{ transform: `rotate(${lankaTug?.heading || 225}deg)`, filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.95))' }}>
                <path d="M11 2 C 18 6, 19 14, 18 32 L 4 32 C 3 14, 4 6, 11 2 Z" fill="#0B132B" stroke="#FFB703" strokeWidth="1.6" />
                <rect x="7" y="10" width="8" height="12" rx="1.5" fill="#1E293B" stroke="#FFB703" strokeWidth="0.8" />
                <circle cx="11" cy="15" r="2" fill="#FFB703" />
              </svg>
              <span className="text-[6px] font-mono text-white bg-black/90 px-1 rounded mt-0.5 border border-amber-500/50 font-bold whitespace-nowrap">
                LANKA TUG 01 ({lankaTug?.speed || 6.2} kn)
              </span>
            </div>
          </div>
        </>
      )}

      {/* ── 6. Live Moving 3D Vessel 3: MAERSK HORIZON (Panel 1) ── */}
      {mode === 'command' && (
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none transition-all duration-300 ease-out"
          style={{
            left: `${maerskCoords.x}%`,
            top: `${maerskCoords.y}%`
          }}
        >
          <div className="relative flex flex-col items-center">
            <svg
              width="18"
              height="35"
              viewBox="0 0 26 52"
              style={{
                transform: `rotate(${maerskHorizon.heading || 120}deg)`,
                filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.95))'
              }}
            >
              <path d="M13 2 C 20 8, 22 18, 21 46 L 5 46 C 4 18, 6 8, 13 2 Z" fill="#0B132B" stroke="#F59E0B" strokeWidth="1.6" />
              <rect x="9" y="11" width="8" height="20" rx="0.5" fill="#38BDF8" />
              <rect x="8" y="39" width="10" height="5" rx="1" fill="#F8FAFC" />
            </svg>
            <span className="text-[6.5px] font-mono text-white bg-black/90 px-1 rounded mt-0.5 border border-amber-500/40 font-bold">
              MAERSK HORIZON (16.1 kn)
            </span>
          </div>
        </div>
      )}

      {/* ── 7. Origin & Destination Nautical Badges ── */}
      {(showRoutes || mode === 'eta' || mode === 'delay') && (
        <>
          <div className="absolute top-[72%] left-3 pointer-events-none z-10">
            <span className="px-1.5 py-0.5 rounded bg-[#070D1E]/95 border border-cyan-500/60 text-[#00F0FF] text-[7px] font-bold shadow-lg flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
              Origin: Singapore
            </span>
          </div>
          <div className="absolute top-[18%] right-6 pointer-events-none z-10">
            <span className="px-1.5 py-0.5 rounded bg-[#070D1E]/95 border border-emerald-500/60 text-emerald-400 text-[7px] font-bold shadow-lg flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Destination: Chennai
            </span>
          </div>
        </>
      )}

      {/* ── 8. Port Colombo Satellite Anchor & Berths ── */}
      {(showPort || mode === 'congestion' || mode === 'turnaround') && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none z-10">
          <div className="flex items-center gap-1.5 px-2 py-0.8 rounded bg-black/90 border border-cyan-500 text-white text-[8px] font-bold shadow-2xl">
            <span className="text-[#00F0FF]">⚓</span>
            <span>PORT OF {portName}</span>
            <span className="text-red-400 text-[7px]">84% CONGESTED</span>
          </div>
        </div>
      )}

      {/* Additional Interactive Content Overlays */}
      {children}
    </div>
  );
}

export default function MasterLogisticsOverview() {
  const { vessels, selectedVessel, setSelectedVesselId } = useMaritime();
  const [selectedManeuver, setSelectedManeuver] = useState('A');
  const [decisionAction, setDecisionAction] = useState(null);
  const [analytics, setAnalytics] = useState(null);

  useEffect(() => {
    fetch('/api/v1/logistics/analytics')
      .then(r => r.json())
      .then(data => {
        if (data && data.total_vessels !== undefined) {
          setAnalytics(data);
        }
      })
      .catch(() => {});
  }, []);

  // ECharts Option for ETA Forecast Chart (Panel 2) matching reference design
  const etaChartOption = {
    backgroundColor: 'transparent',
    grid: { left: 8, right: 8, top: 12, bottom: 18, containLabel: true },
    xAxis: {
      type: 'category',
      data: ['Aug 30', 'Aug 31', 'Sep 01', 'Sep 02', 'Sep 03', 'Sep 04', 'Sep 05'],
      axisLine: { lineStyle: { color: '#1E293B' } },
      axisLabel: { color: '#94a3b8', fontSize: 6.5, fontFamily: 'monospace' }
    },
    yAxis: {
      type: 'value',
      show: false,
      min: 90,
      max: 100
    },
    series: [
      {
        name: 'Historical',
        type: 'line',
        data: [94.2, 93.8, 95.1, 94.6, null, null, null],
        lineStyle: { color: '#38BDF8', width: 1.5 },
        symbolSize: 3
      },
      {
        name: 'Predicted',
        type: 'line',
        data: [null, null, null, 94.6, 95.8, 96.2, 97.0],
        lineStyle: { color: '#00F0FF', width: 1.5, type: 'dashed' },
        symbolSize: 3
      },
      {
        name: 'Uncertainty',
        type: 'line',
        data: [null, null, null, 96.2, 97.5, 98.4, 99.2],
        lineStyle: { opacity: 0 },
        areaStyle: { color: 'rgba(0,240,255,0.18)' },
        symbol: 'none'
      }
    ]
  };

  // ECharts Option for Port Congestion Forecast Area Chart (Panel 4)
  const congestionChartOption = {
    backgroundColor: 'transparent',
    grid: { left: 4, right: 4, top: 8, bottom: 16, containLabel: true },
    xAxis: {
      type: 'category',
      data: ['Now', '+1h', '+2h', '+3h', '+4h', '+5h', '+6h'],
      axisLine: { lineStyle: { color: '#1E293B' } },
      axisLabel: { color: '#94a3b8', fontSize: 6.5, fontFamily: 'monospace' }
    },
    yAxis: { type: 'value', show: false },
    series: [
      {
        type: 'line',
        smooth: true,
        data: [82, 85, 89, 94, 88, 76, 68],
        lineStyle: { color: '#EF4444', width: 1.5 },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(239, 68, 68, 0.45)' },
              { offset: 1, color: 'rgba(239, 68, 68, 0.02)' }
            ]
          }
        },
        symbol: 'none'
      }
    ]
  };

  return (
    <div className="p-3.5 space-y-3.5 bg-[#050B1A] min-h-screen text-slate-100 font-mono select-none">
      
      {/* ── Top Master Banner with Live Status ── */}
      <div className="bg-[#070E24] p-3.5 rounded-xl border border-[#1E293B] flex flex-wrap items-center justify-between gap-3 shadow-2xl">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[11px] font-bold text-emerald-400 tracking-widest uppercase">
              STATIC COMPOSITE DEMO • BACKEND VALUES APPEAR ONLY WHEN AVAILABLE
            </span>
          </div>
          <h1 className="text-base font-extrabold text-white uppercase tracking-wider mt-0.5">
            MARITIME OPERATIONS & LOGISTICS DECISION INTELLIGENCE PLATFORM
          </h1>
          <p className="text-[10px] text-slate-400">
            Preserved UI design preview • simulated vessel/map overlays are not live operational evidence
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <div className="px-3 py-1.5 rounded-lg bg-[#040A18] border border-cyan-500/50 text-[#00F0FF] font-bold flex items-center gap-1.5 shadow">
            <Ship className="w-3.5 h-3.5" />
            TRACKING: {selectedVessel.name} ({selectedVessel.mmsi})
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-[#040A18] border border-slate-700 text-slate-300">
            10 COMMERCIAL PORTS
          </div>
        </div>
      </div>

      {/* ── Real-Time Fleet & ML Analytics Strip (Backend-Connected, Requirement 30) ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
        <div className="bg-[#070E24] border border-[#1E293B] p-2.5 rounded-lg flex flex-col justify-between">
          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">TOTAL VESSELS</span>
          <span className="text-lg font-black text-cyan-400 mt-1">{analytics?.total_vessels ?? vessels.length}</span>
          <span className="text-[8px] text-slate-500 font-mono">SIMULATED UI FLEET</span>
        </div>
        <div className="bg-[#070E24] border border-[#1E293B] p-2.5 rounded-lg flex flex-col justify-between">
          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">ACTIVE / MOVING</span>
          <span className="text-lg font-black text-emerald-400 mt-1">{analytics?.moving_vessels ?? 'Unavailable'}</span>
          <span className="text-[8px] text-emerald-500/80 font-mono">Speed &gt; 1.0 kn</span>
        </div>
        <div className="bg-[#070E24] border border-[#1E293B] p-2.5 rounded-lg flex flex-col justify-between">
          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">STATIONARY / MOORED</span>
          <span className="text-lg font-black text-slate-300 mt-1">{analytics?.stationary_vessels ?? 'Unavailable'}</span>
          <span className="text-[8px] text-slate-500 font-mono">Anchored / Berth</span>
        </div>
        <div className="bg-[#070E24] border border-[#1E293B] p-2.5 rounded-lg flex flex-col justify-between">
          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">HIGH RISK ENCOUNTERS</span>
          <span className="text-lg font-black text-red-400 mt-1">{analytics?.high_risk_vessels ?? 'Unavailable'}</span>
          <span className="text-[8px] text-red-400/80 font-mono">CPA &lt; 1.0 NM</span>
        </div>
        <div className="bg-[#070E24] border border-[#1E293B] p-2.5 rounded-lg flex flex-col justify-between">
          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">PORT CONGESTION</span>
          <span className="text-lg font-black text-amber-400 mt-1">{analytics?.current_congestion ?? 'Unavailable'}</span>
          <span className="text-[8px] text-amber-400/80 font-mono">NOAA Transit Grid</span>
        </div>
        <div className="bg-[#070E24] border border-[#1E293B] p-2.5 rounded-lg flex flex-col justify-between">
          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">WEATHER RISK</span>
          <span className="text-lg font-black text-orange-400 mt-1">{analytics?.weather_risk ?? 'Unavailable'}</span>
          <span className="text-[8px] text-orange-400/80 font-mono">NOAA ICOADS</span>
        </div>
        <div className="bg-[#070E24] border border-[#1E293B] p-2.5 rounded-lg flex flex-col justify-between">
          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">ETA DELAYS</span>
          <span className="text-lg font-black text-rose-400 mt-1">{analytics?.eta_delays_count ?? 'Unavailable'}</span>
          <span className="text-[8px] text-rose-400/80 font-mono">CatBoost Regressor</span>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════
          ROW 1: Panels 1, 2, 3 (Command Center, ETA, Delay Analysis)
      ═══════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        
        {/* PANEL 1: COMMAND CENTER (Live 3D Overview) */}
        <div className="bg-[#070E24] border border-[#1E293B] rounded-lg overflow-hidden flex flex-col h-[350px] relative shadow-2xl group">
          <div className="bg-[#050B1A] border-b border-[#1E293B] px-3 py-1.5 flex items-center justify-between text-[11px] font-bold z-10">
            <span className="text-white flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#00F0FF] animate-pulse" />
              1. COMMAND CENTER (SIMULATED 3D OVERVIEW)
            </span>
            <NavLink to="/logistics/command" className="text-slate-400 hover:text-[#00F0FF] transition-colors" title="Maximize Full Page">
              <Maximize2 className="w-3.5 h-3.5" />
            </NavLink>
          </div>
          <div className="relative flex-1 w-full h-full">
            <LiveOceanViewport mode="command">
              {/* Right Top Overlay: RISK PRIORITY STACK */}
              <div className="absolute top-2 right-2 w-44 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-1.5 text-[8px] space-y-1 shadow-2xl pointer-events-auto">
                <span className="text-white font-bold block uppercase tracking-wider border-b border-[#1E293B] pb-0.5">
                  STATIC EXAMPLE • RISK PRIORITY STACK
                </span>
                <div className="flex items-center justify-between text-[#EF4444] font-bold">
                  <span>MSC LONDON</span>
                  <span className="px-1 py-0.2 rounded bg-red-950/80 text-[7px] border border-red-500/40">CRITICAL</span>
                </div>
                <div className="flex items-center justify-between text-[#F59E0B]">
                  <span>OOCL HONG KONG</span>
                  <span className="px-1 py-0.2 rounded bg-amber-950/80 text-[7px] border border-amber-500/40">HIGH</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span>MAERSK HORIZON</span>
                  <span className="text-amber-400 text-[7px]">MEDIUM</span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>EVER GIVEN</span>
                  <span className="text-emerald-400 text-[7px]">LOW</span>
                </div>
              </div>

              {/* Bottom Left Overlay: LIVE VESSEL ACTIVITY Table */}
              <div className="absolute bottom-2 left-2 right-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-1.5 text-[8px] shadow-2xl pointer-events-auto">
                <span className="text-white font-bold block mb-1 uppercase tracking-wider">SIMULATED VESSEL ACTIVITY</span>
                <div className="grid grid-cols-5 gap-1 text-[7.5px] text-[#64748B] uppercase font-bold border-b border-[#1E293B] pb-0.5">
                  <span>VESSEL</span>
                  <span>MMSI</span>
                  <span>SPEED</span>
                  <span>COURSE</span>
                  <span>STATUS</span>
                </div>
                <div className="space-y-0.5 pt-0.5 text-[7.5px]">
                  <div className="grid grid-cols-5 gap-1 text-white font-bold">
                    <span className="text-[#00F0FF]">MSC LONDON</span>
                    <span className="text-slate-400">248219000</span>
                    <span className="text-[#00F0FF]">14.2 kn</span>
                    <span>231°</span>
                    <span className="text-red-400 font-bold">Delayed</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1 text-slate-300">
                    <span>OOCL HONG KONG</span>
                    <span className="text-slate-400">211478000</span>
                    <span className="text-[#38BDF8]">12.6 kn</span>
                    <span>196°</span>
                    <span className="text-amber-400">At Risk</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1 text-slate-400">
                    <span>MAERSK HORIZON</span>
                    <span>220199000</span>
                    <span>16.1 kn</span>
                    <span>120°</span>
                    <span className="text-emerald-400">Moving</span>
                  </div>
                </div>
              </div>
            </LiveOceanViewport>
          </div>
          <div className="bg-[#040814] border-t border-[#1E293B] px-2.5 py-1 text-[7.5px] text-slate-400 font-mono">
            Prompt: Command center with live 3D map, KPI cards, risk stack and vessel activity table.
          </div>
        </div>

        {/* PANEL 2: ETA PREDICTION */}
        <div className="bg-[#070E24] border border-[#1E293B] rounded-lg overflow-hidden flex flex-col h-[350px] relative shadow-2xl group">
          <div className="bg-[#050B1A] border-b border-[#1E293B] px-3 py-1.5 flex items-center justify-between text-[11px] font-bold z-10">
            <span className="text-white flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#00F0FF]" />
              2. ETA STATIC EXAMPLE
            </span>
            <NavLink to="/logistics/eta" className="text-slate-400 hover:text-[#00F0FF] transition-colors" title="Maximize Full Page">
              <Maximize2 className="w-3.5 h-3.5" />
            </NavLink>
          </div>
          <div className="relative flex-1 w-full h-full">
            <LiveOceanViewport mode="eta" showRoutes={true}>
              {/* Top Left ETA Forecast HUD */}
              <div className="absolute top-2 left-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-2 text-[8px] space-y-1 shadow-2xl w-44">
                <span className="text-white font-bold block uppercase border-b border-[#1E293B] pb-0.5">STATIC EXAMPLE • ETA FORECAST</span>
                <div className="text-slate-300">Predicted: <strong className="text-white">2026-09-04 08:30 UTC</strong></div>
                <div className="text-[#F59E0B] font-bold">Deviation: +20 min</div>
                <div className="text-slate-300">Example uncertainty: not a deployed model output</div>
                <div className="text-slate-400">Remaining: 812 NM | Speed: 14.2 kn</div>
                <div className="text-[#00F0FF] font-bold">Voyage Progress: 64%</div>
              </div>

              {/* Bottom Left ETA Forecast Chart */}
              <div className="absolute bottom-2 left-2 w-48 h-28 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-1 shadow-2xl">
                <span className="text-[7.5px] font-bold text-white uppercase block px-1">ETA FORECAST CHART</span>
                <ReactECharts option={etaChartOption} style={{ height: '80px', width: '100%' }} />
              </div>

              {/* Right SHAP Factors HUD */}
              <div className="absolute top-2 right-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-2 text-[8px] space-y-1 w-40 shadow-2xl">
                <span className="text-white font-bold block uppercase border-b border-[#1E293B] pb-0.5">FEATURE ATTRIBUTION</span>
                <div className="text-amber-300">Unavailable: no SHAP artifact was exported.</div>
              </div>
            </LiveOceanViewport>
          </div>
          <div className="bg-[#040814] border-t border-[#1E293B] px-2.5 py-1 text-[7.5px] text-slate-400 font-mono">
            STATIC DESIGN PREVIEW • use the ETA Intelligence page for backend CatBoost inference.
          </div>
        </div>

        {/* PANEL 3: DELAY ANALYSIS */}
        <div className="bg-[#070E24] border border-[#1E293B] rounded-lg overflow-hidden flex flex-col h-[350px] relative shadow-2xl group">
          <div className="bg-[#050B1A] border-b border-[#1E293B] px-3 py-1.5 flex items-center justify-between text-[11px] font-bold z-10">
            <span className="text-white flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
              3. DELAY ANALYSIS
            </span>
            <NavLink to="/logistics/delay" className="text-slate-400 hover:text-[#00F0FF] transition-colors" title="Maximize Full Page">
              <Maximize2 className="w-3.5 h-3.5" />
            </NavLink>
          </div>
          <div className="relative flex-1 w-full h-full">
            <LiveOceanViewport mode="delay" showRoutes={true}>
              {/* Right Delay Forecast HUD */}
              <div className="absolute top-2 right-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-2 text-[8px] space-y-1 w-44 shadow-2xl text-right">
                <span className="text-white font-bold block uppercase border-b border-[#1E293B] pb-0.5">DELAY FORECAST</span>
                <span className="text-xs font-extrabold text-[#F59E0B] block">+2h 30m</span>
                <span className="text-[#EF4444] font-bold block">Delay Probability: 72%</span>
                <div className="text-[7px] text-slate-300 space-y-0.5 pt-1 border-t border-[#1E293B]/80 text-left">
                  <div className="flex justify-between"><span>Port Congestion</span><span className="text-red-400 font-bold">+1h 20m</span></div>
                  <div className="flex justify-between"><span>Adverse Weather</span><span className="text-amber-400 font-bold">+40m</span></div>
                  <div className="flex justify-between"><span>Slow Steaming</span><span className="text-amber-400 font-bold">+20m</span></div>
                  <div className="flex justify-between"><span>Route Deviation</span><span className="text-slate-300 font-bold">+10m</span></div>
                </div>
              </div>

              {/* Bottom Journey Timeline & Mitigation Options */}
              <div className="absolute bottom-2 left-2 right-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-2 text-[8px] space-y-1.5 shadow-2xl pointer-events-auto">
                <span className="text-white font-bold block uppercase border-b border-[#1E293B] pb-0.5">JOURNEY TIMELINE</span>
                <div className="flex justify-between text-[7.5px] text-slate-300">
                  <span className="text-emerald-400 font-bold">SINGAPORE (On Time)</span>
                  <span className="text-amber-400 font-bold">IN TRANSIT (+40m)</span>
                  <span className="text-red-400 font-bold">PORT ARRIVAL (+1h 20m)</span>
                  <span className="text-slate-400">BERTHING</span>
                </div>
                <div className="pt-1 border-t border-[#1E293B]/80">
                  <span className="text-white font-bold block text-[7.5px] mb-0.5">MITIGATION OPTIONS</span>
                  <div className="grid grid-cols-4 gap-1 text-[7px] text-slate-300">
                    <div className="bg-[#040A18] p-1 rounded border border-[#1E293B]">
                      <span className="block font-bold text-white">Speed (+1.5 kn)</span>
                      <span className="text-emerald-400 font-bold">-1h 10m</span>
                    </div>
                    <div className="bg-[#040A18] p-1 rounded border border-[#1E293B]">
                      <span className="block font-bold text-white">Change Route</span>
                      <span className="text-emerald-400 font-bold">-1h 40m</span>
                    </div>
                    <div className="bg-[#040A18] p-1 rounded border border-[#1E293B]">
                      <span className="block font-bold text-white">Port Sequence</span>
                      <span className="text-emerald-400 font-bold">-2h 20m</span>
                    </div>
                    <div className="bg-[#040A18] p-1 rounded border border-[#1E293B]">
                      <span className="block font-bold text-white">Wait Clear</span>
                      <span className="text-amber-400 font-bold">+1h 20m</span>
                    </div>
                  </div>
                </div>
              </div>
            </LiveOceanViewport>
          </div>
          <div className="bg-[#040814] border-t border-[#1E293B] px-2.5 py-1 text-[7.5px] text-slate-400 font-mono">
            Prompt: Delay analysis with timeline, delay forecast, mitigation options.
          </div>
        </div>

      </div>

      {/* ═══════════════════════════════════════════════════════════
          ROW 2: Panels 4, 5, 6, 7 (Congestion, Turnaround, Anomaly, Collision)
      ═══════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        
        {/* PANEL 4: PORT CONGESTION */}
        <div className="bg-[#070E24] border border-[#1E293B] rounded-lg overflow-hidden flex flex-col h-[320px] relative shadow-2xl group">
          <div className="bg-[#050B1A] border-b border-[#1E293B] px-3 py-1.5 flex items-center justify-between text-[11px] font-bold z-10">
            <span className="text-white flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#EF4444]" />
              4. PORT CONGESTION
            </span>
            <NavLink to="/logistics/congestion" className="text-slate-400 hover:text-[#00F0FF] transition-colors" title="Maximize Full Page">
              <Maximize2 className="w-3.5 h-3.5" />
            </NavLink>
          </div>
          <div className="relative flex-1 w-full h-full">
            <LiveOceanViewport mode="congestion" showPort={true} portName="COLOMBO">
              {/* Top Left Port Colombo HUD */}
              <div className="absolute top-2 left-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-1.5 text-[8px] space-y-0.5 shadow-2xl">
                <span className="text-white font-bold block">PORT COLOMBO</span>
                <span className="text-[#EF4444] font-bold block">Current Congestion: High</span>
                <div className="text-slate-300">Avg Waiting Time: 6h 20m</div>
                <div className="text-slate-300">Vessel Queue: 24 | Utilization: 86%</div>
              </div>

              {/* Right Top Berth Status */}
              <div className="absolute top-2 right-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-1.5 text-[7.5px] space-y-0.5 shadow-2xl text-right">
                <span className="text-white font-bold block uppercase border-b border-[#1E293B] pb-0.5">BERTH STATUS</span>
                <div className="text-[#EF4444] font-bold">Berth 01: Occupied</div>
                <div className="text-[#00F0FF] font-bold">Berth 02: Occupied</div>
                <div className="text-[#F59E0B] font-bold">Berth 03: Congested</div>
                <div className="text-[#F59E0B] font-bold">Berth 04: Congested</div>
                <div className="text-emerald-400 font-bold">Berth 05: Available</div>
                <div className="text-slate-400">Berth 06: Maintenance</div>
              </div>

              {/* Bottom Congestion Forecast Chart + Queue */}
              <div className="absolute bottom-2 left-2 right-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-1.5 text-[7.5px] shadow-2xl flex justify-between gap-2">
                <div className="flex-1">
                  <span className="text-white font-bold block mb-0.5 uppercase">CONGESTION FORECAST (Next 6h)</span>
                  <div className="w-full h-12">
                    <ReactECharts option={congestionChartOption} style={{ height: '100%', width: '100%' }} />
                  </div>
                </div>
                <div className="w-28 pl-1 border-l border-[#1E293B] space-y-0.5">
                  <span className="text-white font-bold block uppercase">VESSELS IN QUEUE</span>
                  <div className="text-[#00F0FF]">1. MSC LONDON (6h 10m)</div>
                  <div className="text-slate-300">2. MAERSK HORIZON</div>
                  <div className="text-slate-300">3. OOCL HONG KONG</div>
                </div>
              </div>
            </LiveOceanViewport>
          </div>
          <div className="bg-[#040814] border-t border-[#1E293B] px-2.5 py-1 text-[7.5px] text-slate-400 font-mono">
            Prompt: Port congestion with 3D port view, berth status, forecast and queue.
          </div>
        </div>

        {false && (
        <div className="bg-[#070E24] border border-[#1E293B] rounded-lg overflow-hidden flex flex-col h-[320px] relative shadow-2xl group">
          <div className="bg-[#050B1A] border-b border-[#1E293B] px-3 py-1.5 flex items-center justify-between text-[11px] font-bold z-10">
            <span className="text-white flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#EF4444]" />
              6. TRAJECTORY ANOMALY
            </span>
            <NavLink to="/logistics/collision" className="text-slate-400 hover:text-[#00F0FF] transition-colors" title="Retired panel">
              <Maximize2 className="w-3.5 h-3.5" />
            </NavLink>
          </div>
          <div className="relative flex-1 w-full h-full">
            <LiveOceanViewport mode="anomaly" showAnomaly={true}>
              {/* Legend Top Left */}
              <div className="absolute top-2 left-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-1.5 text-[7.5px] space-y-0.5 shadow-2xl">
                <div className="text-[#00F0FF]">-- Expected Trajectory</div>
                <div className="text-[#EF4444]">── Actual Trajectory</div>
              </div>

              {/* Anomaly Investigation Right Top */}
              <div className="absolute top-2 right-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-2 text-[7.5px] space-y-1 shadow-2xl w-40 text-right">
                <span className="text-white font-bold block uppercase border-b border-[#1E293B] pb-0.5">ANOMALY INVESTIGATION</span>
                <div className="text-slate-300">Vessel: <strong className="text-white">MSC LONDON</strong></div>
                <div className="text-slate-400">Detection: 01:50 UTC</div>
                <div className="text-[#EF4444] font-bold">Route Deviation: +12.3 NM</div>
                <div className="text-amber-400">Speed Anomaly: -2.1 kn</div>
                <div className="text-amber-400">Course Anomaly: +8.7°</div>
                <div className="text-red-400 font-extrabold text-[8px] pt-0.5 border-t border-[#1E293B]/80">Anomaly Score: 0.78 (HIGH)</div>
              </div>

              {/* 4D Replay Timeline Bottom */}
              <div className="absolute bottom-2 left-2 right-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-1.5 text-[7.5px] shadow-2xl flex items-center justify-between">
                <span className="text-white font-bold uppercase">4D REPLAY TIMELINE</span>
                <div className="flex gap-2 text-slate-400">
                  <span>00:00</span>
                  <span>02:30</span>
                  <span className="text-[#EF4444] font-bold">07:30 (Anomaly)</span>
                  <span>10:00</span>
                  <span>11:00</span>
                </div>
                <div className="flex gap-1 text-[7px] text-[#00F0FF] font-bold">
                  <span>x0.5</span>
                  <span className="text-white">x1</span>
                  <span>x2</span>
                  <span>x5</span>
                </div>
              </div>
            </LiveOceanViewport>
          </div>
          <div className="bg-[#040814] border-t border-[#1E293B] px-2.5 py-1 text-[7.5px] text-slate-400 font-mono">
            Retired logistics module.
          </div>
        </div>)}

        {/* PANEL 7: COLLISION RISK */}
        <div className="bg-[#070E24] border border-[#1E293B] rounded-lg overflow-hidden flex flex-col h-[320px] relative shadow-2xl group">
          <div className="bg-[#050B1A] border-b border-[#1E293B] px-3 py-1.5 flex items-center justify-between text-[11px] font-bold z-10">
            <span className="text-white flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#EF4444]" />
              7. COLLISION RISK
            </span>
            <NavLink to="/logistics/collision" className="text-slate-400 hover:text-[#00F0FF] transition-colors" title="Maximize Full Page">
              <Maximize2 className="w-3.5 h-3.5" />
            </NavLink>
          </div>
          <div className="relative flex-1 w-full h-full">
            <LiveOceanViewport mode="collision" showCollision={true}>
              {/* Right Top Collision Risk HUD */}
              <div className="absolute top-2 right-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-2 text-[7.5px] space-y-1 shadow-2xl w-40 text-right">
                <span className="text-white font-bold block uppercase border-b border-[#1E293B] pb-0.5">COLLISION RISK</span>
                <span className="text-[#EF4444] font-extrabold text-[8.5px] block">Risk Category: High</span>
                <div className="text-white font-bold">CPA: 0.62 NM</div>
                <div className="text-amber-400">TCPA: 00:32:14</div>
                <div className="text-slate-300">Distance: 1.1 NM</div>
                <div className="text-slate-300">Relative Speed: 18 kn</div>
                <div className="text-slate-400">Bearing: 068°</div>
              </div>

              {/* Bottom Maneuver Comparison Table */}
              <div className="absolute bottom-2 left-2 right-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-1.5 text-[7px] shadow-2xl">
                <span className="text-white font-bold block uppercase mb-1">MANEUVER COMPARISON</span>
                <div className="grid grid-cols-5 gap-1 text-[#64748B] font-bold border-b border-[#1E293B] pb-0.5">
                  <span>MANEUVER</span>
                  <span>CPA</span>
                  <span>TCPA</span>
                  <span>RISK</span>
                  <span>REC</span>
                </div>
                <div className="space-y-0.5 pt-0.5">
                  <div className="grid grid-cols-5 gap-1 text-red-400 font-bold">
                    <span>Current</span>
                    <span>0.62</span>
                    <span>2 min</span>
                    <span>Critical</span>
                    <span>--</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1 text-emerald-400 font-bold">
                    <span>A (Starb. 15°)</span>
                    <span>1.35</span>
                    <span>32 min</span>
                    <span>Low</span>
                    <span>Rec.</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1 text-slate-300">
                    <span>B (-3 kn)</span>
                    <span>1.78</span>
                    <span>45 min</span>
                    <span>Very Low</span>
                    <span>Alt</span>
                  </div>
                </div>
              </div>
            </LiveOceanViewport>
          </div>
          <div className="bg-[#040814] border-t border-[#1E293B] px-2.5 py-1 text-[7.5px] text-slate-400 font-mono">
            Prompt: Collision risk page with CPA/TCPA, risk zone and maneuvers.
          </div>
        </div>

      </div>

      {/* ═══════════════════════════════════════════════════════════
          ROW 3: Panels 8, 9, 10, 11 (Weather, Route Opt, Future World, What-If)
      ═══════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        
        {/* PANEL 8: WEATHER RISK */}
        <div className="bg-[#070E24] border border-[#1E293B] rounded-lg overflow-hidden flex flex-col h-[320px] relative shadow-2xl group">
          <div className="bg-[#050B1A] border-b border-[#1E293B] px-3 py-1.5 flex items-center justify-between text-[11px] font-bold z-10">
            <span className="text-white flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#EF4444]" />
              8. WEATHER RISK
            </span>
            <NavLink to="/logistics/weather" className="text-slate-400 hover:text-[#00F0FF] transition-colors" title="Maximize Full Page">
              <Maximize2 className="w-3.5 h-3.5" />
            </NavLink>
          </div>
          <div className="relative flex-1 w-full h-full">
            <LiveOceanViewport mode="weather" showWeather={true}>
              {/* Weather Layers Checkboxes Left Top */}
              <div className="absolute top-2 left-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-1.5 text-[7.5px] space-y-0.5 shadow-2xl">
                <span className="text-white font-bold block uppercase border-b border-[#1E293B] pb-0.5">WEATHER LAYERS</span>
                <div className="text-cyan-300">☑ Wind (28 kn)</div>
                <div className="text-cyan-300">☑ Waves (4.6 m)</div>
                <div className="text-red-400 font-bold">☑ Storms (Cyclone Cat 2)</div>
                <div className="text-slate-400">☐ Rain Radar</div>
                <div className="text-slate-400">☐ Visibility (6 NM)</div>
              </div>

              {/* Weather Risk Telemetry Right Top */}
              <div className="absolute top-2 right-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-1.5 text-[7.5px] space-y-0.5 shadow-2xl text-right w-36">
                <span className="text-white font-bold block uppercase border-b border-[#1E293B] pb-0.5">WEATHER RISK</span>
                <div className="text-[#F59E0B] font-bold">Wind: 28 kn</div>
                <div className="text-[#F59E0B]">Waves: 4.6 m</div>
                <div className="text-slate-300">Visibility: 6 NM</div>
                <div className="text-red-400 font-bold">Severity: Severe</div>
                <div className="text-red-400 font-bold">Risk Level: High</div>
              </div>

              {/* Bottom Route Comparison */}
              <div className="absolute bottom-2 left-2 right-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-1.5 text-[7px] shadow-2xl">
                <span className="text-white font-bold block uppercase mb-1">ROUTE COMPARISON</span>
                <div className="grid grid-cols-4 gap-1 text-[#64748B] font-bold border-b border-[#1E293B] pb-0.5">
                  <span>ROUTE</span>
                  <span>DIST</span>
                  <span>ETA</span>
                  <span>RISK</span>
                </div>
                <div className="space-y-0.5 pt-0.5">
                  <div className="grid grid-cols-4 gap-1 text-red-400 font-bold">
                    <span>Current</span>
                    <span>812 NM</span>
                    <span>24h 21m</span>
                    <span>High</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-amber-400">
                    <span>Alternative A</span>
                    <span>865 NM</span>
                    <span>26h 00m</span>
                    <span>Medium</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-emerald-400 font-bold">
                    <span>Alternative B</span>
                    <span>788 NM</span>
                    <span>23h 30m</span>
                    <span>Low</span>
                  </div>
                </div>
              </div>
            </LiveOceanViewport>
          </div>
          <div className="bg-[#040814] border-t border-[#1E293B] px-2.5 py-1 text-[7.5px] text-slate-400 font-mono">
            Prompt: Weather risk with layers, storm visualization and route comparison.
          </div>
        </div>

        {/* PANEL 9: ROUTE OPTIMIZATION */}
        <div className="bg-[#070E24] border border-[#1E293B] rounded-lg overflow-hidden flex flex-col h-[320px] relative shadow-2xl group">
          <div className="bg-[#050B1A] border-b border-[#1E293B] px-3 py-1.5 flex items-center justify-between text-[11px] font-bold z-10">
            <span className="text-white flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#00F0FF]" />
              9. ROUTE OPTIMIZATION
            </span>
            <NavLink to="/logistics/routes" className="text-slate-400 hover:text-[#00F0FF] transition-colors" title="Maximize Full Page">
              <Maximize2 className="w-3.5 h-3.5" />
            </NavLink>
          </div>
          <div className="relative flex-1 w-full h-full">
            <LiveOceanViewport mode="routes" showAlternatives={true}>
              {/* Right Top Optimal Route HUD */}
              <div className="absolute top-2 right-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-2 text-[7.5px] space-y-1 shadow-2xl w-40 text-right">
                <span className="text-white font-bold block uppercase border-b border-[#1E293B] pb-0.5">OPTIMAL ROUTE</span>
                <span className="text-emerald-400 font-bold block">Route C (AI Rec.)</span>
                <div className="text-white">Distance: 788 NM</div>
                <div className="text-emerald-400 font-bold">Est ETA: 23h 30m</div>
                <div className="text-slate-300">Congestion: Low</div>
                <div className="text-[#00F0FF] font-extrabold text-[8px] pt-0.5 border-t border-[#1E293B]/80">STATIC EXAMPLE SCORE: 0.86</div>
              </div>

              {/* Bottom Route Ranking Table */}
              <div className="absolute bottom-2 left-2 right-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-1.5 text-[7px] shadow-2xl">
                <span className="text-white font-bold block uppercase mb-1">ROUTE RANKING</span>
                <div className="grid grid-cols-5 gap-1 text-[#64748B] font-bold border-b border-[#1E293B] pb-0.5">
                  <span>RANK</span>
                  <span>ROUTE</span>
                  <span>DIST</span>
                  <span>ETA</span>
                  <span>SCORE</span>
                </div>
                <div className="space-y-0.5 pt-0.5">
                  <div className="grid grid-cols-5 gap-1 text-emerald-400 font-bold">
                    <span>1</span>
                    <span>Route C</span>
                    <span>788 NM</span>
                    <span>23h 30m</span>
                    <span>0.86 (Rec)</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1 text-slate-300">
                    <span>2</span>
                    <span>Route A</span>
                    <span>812 NM</span>
                    <span>24h 21m</span>
                    <span>0.72</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1 text-slate-400">
                    <span>3</span>
                    <span>Route B</span>
                    <span>865 NM</span>
                    <span>26h 00m</span>
                    <span>0.65</span>
                  </div>
                </div>
              </div>
            </LiveOceanViewport>
          </div>
          <div className="bg-[#040814] border-t border-[#1E293B] px-2.5 py-1 text-[7.5px] text-slate-400 font-mono">
            Prompt: Route optimization with multiple routes, ranking and optimal route panel.
          </div>
        </div>

        {/* PANEL 10: FUTURE WORLD (4D DIGITAL TWIN) */}
        <div className="bg-[#070E24] border border-[#1E293B] rounded-lg overflow-hidden flex flex-col h-[320px] relative shadow-2xl group">
          <div className="bg-[#050B1A] border-b border-[#1E293B] px-3 py-1.5 flex items-center justify-between text-[11px] font-bold z-10">
            <span className="text-white flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#38BDF8]" />
              10. FUTURE WORLD (4D DIGITAL TWIN)
            </span>
          </div>
          <div className="relative flex-1 w-full h-full">
            <LiveOceanViewport mode="future" showRoutes={true} showDigitalTwin={true}>
              {/* Top Left Legend */}
              <div className="absolute top-2 left-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-1.5 text-[7.5px] space-y-0.5 shadow-2xl">
                <span className="text-white font-bold block uppercase border-b border-[#1E293B] pb-0.5">LEGEND</span>
                <div className="text-cyan-400">● Observed</div>
                <div className="text-amber-400">● Projected</div>
                <div className="text-red-400">○ Risk Zone</div>
              </div>

              {/* Right Top Future State */}
              <div className="absolute top-2 right-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-1.5 text-[7.5px] space-y-1 shadow-2xl text-right w-36">
                <span className="text-white font-bold block uppercase border-b border-[#1E293B] pb-0.5">FUTURE STATE</span>
                <span className="text-[#00F0FF] font-bold block">TIME: +10 MIN</span>
                <div className="text-emerald-400">Movement: High</div>
                <div className="text-amber-400">Congestion: High</div>
                <div className="text-[#EF4444] font-bold">Potential Conflicts: 2</div>
              </div>

              {/* Bottom 4D Timeline Slider */}
              <div className="absolute bottom-2 left-2 right-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-1.5 text-[7.5px] shadow-2xl flex items-center justify-between">
                <span className="text-white font-bold uppercase">4D TIMELINE</span>
                <div className="flex gap-2.5 text-slate-400 font-bold">
                  <span className="text-[#00F0FF]">Now</span>
                  <span className="text-amber-400">+10m</span>
                  <span>+30m</span>
                  <span>+1h</span>
                  <span>+2h</span>
                  <span>+6h</span>
                </div>
              </div>
            </LiveOceanViewport>
          </div>
          <div className="bg-[#040814] border-t border-[#1E293B] px-2.5 py-1 text-[7.5px] text-slate-400 font-mono">
            Prompt: 4D digital twin with future state prediction and timeline controls.
          </div>
        </div>

        {/* PANEL 12: DECISION CENTER */}
        <div className="bg-[#070E24] border border-[#1E293B] rounded-lg overflow-hidden flex flex-col h-[340px] relative shadow-2xl group">
          <div className="bg-[#050B1A] border-b border-[#1E293B] px-3 py-1.5 flex items-center justify-between text-[11px] font-bold z-10">
            <span className="text-white flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#00F0FF]" />
              12. DECISION CENTER
            </span>
            <NavLink to="/logistics/decisions" className="text-slate-400 hover:text-[#00F0FF] transition-colors" title="Maximize Full Page">
              <Maximize2 className="w-3.5 h-3.5" />
            </NavLink>
          </div>
          <div className="relative flex-1 w-full h-full">
            <LiveOceanViewport mode="decision" showRoutes={true}>
              {/* Left Top Decision Workflow */}
              <div className="absolute top-2 left-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-2 text-[7.5px] space-y-0.5 shadow-2xl w-44">
                <span className="text-white font-bold block uppercase border-b border-[#1E293B] pb-0.5">DECISION WORKFLOW</span>
                <div className="text-emerald-400">✓ OBSERVE</div>
                <div className="text-emerald-400">✓ PREDICT</div>
                <div className="text-emerald-400">✓ RISK</div>
                <div className="text-[#00F0FF] font-bold">● RECOMMEND</div>
                <div className="text-slate-400">○ SIMULATE</div>
                <div className="text-slate-400">○ SCORE</div>
                <div className="text-slate-400">○ RANK</div>
                <div className="text-slate-400">○ EXPLAIN</div>
                <div className="text-amber-400 font-bold">● HUMAN APPROVAL</div>
              </div>

              {/* Right Top Recommended Action */}
              <div className="absolute top-2 right-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-2.5 text-[8px] space-y-1.5 shadow-2xl w-60 pointer-events-auto">
                <span className="text-white font-bold block uppercase border-b border-[#1E293B] pb-0.5">RECOMMENDED ACTION</span>
                <p className="text-white font-bold text-[8.5px]">Adjust speed and route via Route C</p>
                <div className="text-[7.5px] text-slate-300 space-y-0.5">
                  <div className="flex justify-between"><span>ETA Impact:</span><span className="text-[#00F0FF] font-bold">+15 min</span></div>
                  <div className="flex justify-between"><span>Risk Impact:</span><span className="text-emerald-400 font-bold">-38%</span></div>
                  <div className="flex justify-between"><span>Congestion Impact:</span><span className="text-emerald-400 font-bold">-40%</span></div>
                  <div className="flex justify-between"><span>Distance Impact:</span><span className="text-slate-300 font-bold">+12 NM</span></div>
                </div>

                <div className="grid grid-cols-3 gap-1 pt-1">
                  <button
                    onClick={() => setDecisionAction('APPROVED')}
                    className="py-1 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold rounded text-[8px] tracking-wider transition-colors"
                  >
                    APPROVE
                  </button>
                  <button
                    onClick={() => setDecisionAction('REJECTED')}
                    className="py-1 bg-red-600 hover:bg-red-500 text-white font-extrabold rounded text-[8px] tracking-wider transition-colors"
                  >
                    REJECT
                  </button>
                  <button
                    onClick={() => setDecisionAction('ESCALATED')}
                    className="py-1 bg-amber-500 hover:bg-amber-400 text-black font-extrabold rounded text-[8px] tracking-wider transition-colors"
                  >
                    ESCALATE
                  </button>
                </div>

                {decisionAction && (
                  <div className="text-[7.5px] text-emerald-300 font-bold pt-1">
                    ✓ Operational Action Logged: {decisionAction}
                  </div>
                )}

                <div className="text-[6.5px] text-slate-400 pt-1 border-t border-[#1E293B]">
                  ID: DEC-2025-09-02-0012 | Model: v1.2 | Role: Logistics Manager
                </div>
              </div>
            </LiveOceanViewport>
          </div>
          <div className="bg-[#040814] border-t border-[#1E293B] px-2.5 py-1 text-[7.5px] text-slate-400 font-mono">
            Prompt: Decision center with workflow, recommendation, evidence and actions.
          </div>
        </div>

        {/* PANEL 13: HISTORICAL REPLAY */}
        <div className="bg-[#070E24] border border-[#1E293B] rounded-lg overflow-hidden flex flex-col h-[340px] relative shadow-2xl group">
          <div className="bg-[#050B1A] border-b border-[#1E293B] px-3 py-1.5 flex items-center justify-between text-[11px] font-bold z-10">
            <span className="text-white flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#38BDF8]" />
              13. HISTORICAL REPLAY
            </span>
          </div>
          <div className="relative flex-1 w-full h-full">
            <LiveOceanViewport mode="replay" showRoutes={true}>
              {/* Top Filter Bar */}
              <div className="absolute top-2 left-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-1.5 text-[7.5px] flex items-center gap-2 shadow-2xl">
                <span>Date: <strong>2025-08-25</strong></span>
                <span>Vessel: <strong>MSC LONDON</strong></span>
                <span>Port: <strong>Singapore</strong></span>
                <span className="px-1.5 py-0.2 rounded bg-cyan-950 text-[#00F0FF] font-bold border border-cyan-500/40">LOAD REPLAY</span>
              </div>

              {/* Right Incident Details + Circular Radar Scope */}
              <div className="absolute top-2 right-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-2 text-[7.5px] space-y-1.5 shadow-2xl w-48 text-right">
                <span className="text-white font-bold block uppercase border-b border-[#1E293B] pb-0.5">INCIDENT DETAILS</span>
                <div className="text-slate-300">Type: <strong className="text-[#F59E0B]">Route Deviation</strong></div>
                <div className="text-white">MSC LONDON</div>
                <div className="text-slate-400">2025-08-05 14:32 UTC</div>
                <div className="text-slate-300">Location: 05° 13'N 79° 25'E</div>
                <div className="text-emerald-400">Evidence: AIS, Weather Radar</div>

                {/* Rotating Circular Radar Scope */}
                <div className="w-14 h-14 rounded-full border border-cyan-500/60 mx-auto relative overflow-hidden bg-cyan-950/20 my-1">
                  <div className="absolute inset-0 border border-cyan-500/30 rounded-full scale-75" />
                  <div className="absolute inset-0 border border-cyan-500/20 rounded-full scale-50" />
                  <div
                    className="absolute inset-0 bg-gradient-to-tr from-transparent via-cyan-500/30 to-transparent"
                    style={{ animation: 'spin 3s linear infinite' }}
                  />
                  <div className="absolute top-1/2 left-1/2 w-1.5 h-1.5 bg-red-400 rounded-full -translate-x-1/2 -translate-y-1/2 animate-ping" />
                </div>
              </div>

              {/* Bottom 4D Timeline Slider & Playback Controls */}
              <div className="absolute bottom-2 left-2 right-2 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] rounded p-1.5 text-[7.5px] shadow-2xl flex items-center justify-between">
                <span className="text-white font-bold uppercase">4D TIMELINE</span>
                <div className="flex gap-2 text-slate-400 font-bold">
                  <span>00:00</span>
                  <span>06:00</span>
                  <span className="text-[#00F0FF] font-extrabold">11:00 ●</span>
                  <span className="text-red-400 font-bold">17:00</span>
                  <span>24:00</span>
                  <span>+1D</span>
                </div>
                <div className="flex gap-1 text-[7px] text-[#00F0FF] font-bold">
                  <span className="text-white">▶ PLAY</span>
                  <span>x0.5</span>
                  <span>x1</span>
                  <span>x2</span>
                  <span>x5</span>
                </div>
              </div>
            </LiveOceanViewport>
          </div>
          <div className="bg-[#040814] border-t border-[#1E293B] px-2.5 py-1 text-[7.5px] text-slate-400 font-mono">
            Prompt: Historical replay with timeline, playback controls and incident details.
          </div>
        </div>

      </div>

    </div>
  );
}
