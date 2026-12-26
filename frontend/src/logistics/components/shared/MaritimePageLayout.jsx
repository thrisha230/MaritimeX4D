/**
 * MaritimePageLayout — Premium Command Layout for MaritimeX Intelligence Pages (4–11)
 *
 * Provides:
 *   - View Mode Switcher (🗺️ Map Focus | ⚡ Split Ops | 📊 Deep Analytics)
 *   - Smooth collapsible sidebars (Left, Right, Bottom) with quick toggle handles
 *   - Expansive geospatial map stage with floating HUD overlays
 *   - Flawless viewport fit without clumsy dual scrollbars
 */
import React, { useState, useEffect } from 'react';
import {
  ChevronLeft, ChevronRight, ChevronDown, ChevronUp,
  PanelLeftClose, PanelLeftOpen, Maximize2, Minimize2,
  LayoutDashboard, Map, BarChart3, Route
} from 'lucide-react';
import RouteLegendModal from './RouteLegendModal';

export default function MaritimePageLayout({
  // Header
  accentColor = '#00F0FF',
  accentClass = 'bg-[#00F0FF]',
  textAccentClass = 'text-[#00F0FF]',
  borderAccentClass = 'border-[#00F0FF]/50',
  title,
  subtitle,
  badge,
  badgeClass = 'bg-cyan-950/80 border-cyan-500/40 text-[#00F0FF]',
  headerRight,
  banner,

  // KPI Strip (optional)
  kpiStrip,
  keepKpisVisibleInMapFocus = false,

  // Left panel
  leftPanel,
  leftPanelTitle = 'VESSEL TRACKING',
  leftWidth = 260, // Optimized default width for maximum map canvas

  // Map
  mapContent,
  mapOverlays,

  // Right panel
  rightPanel,
  rightWidth = 300, // Optimized default width

  // Bottom deck
  bottomTabs = [],
  activeBottomTab,
  onBottomTabChange,
  bottomContent,
  bottomAccentClass = 'bg-[#00F0FF]',

  // Live status
  liveLabel = '● LIVE AIS',
  liveBadgeClass = 'bg-cyan-950/80 border-cyan-500/60 text-[#00F0FF]',
  secondsAgo = 0,
  defaultBottomCollapsed = false,
  defaultLeftCollapsed = false,
  bottomOpenSignal = 0,
  bottomHeight = 260,
}) {
  // Layout State
  const [viewMode, setViewMode] = useState('BALANCED'); // 'BALANCED' | 'MAP_FOCUS' | 'ANALYTICS'
  const [leftCollapsed, setLeftCollapsed]   = useState(defaultLeftCollapsed);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [bottomCollapsed, setBottomCollapsed] = useState(defaultBottomCollapsed);
  const [isDeckMaximized, setIsDeckMaximized] = useState(false);
  const [routeLegendOpen, setRouteLegendOpen] = useState(false);

  // Trigger window resize event for MapLibre / Leaflet & ECharts whenever layout changes
  useEffect(() => {
    const timer1 = setTimeout(() => window.dispatchEvent(new Event('resize')), 50);
    const timer2 = setTimeout(() => window.dispatchEvent(new Event('resize')), 320);
    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [leftCollapsed, rightCollapsed, bottomCollapsed, isDeckMaximized, viewMode]);

  useEffect(() => {
    if (bottomOpenSignal) setBottomCollapsed(false);
  }, [bottomOpenSignal]);

  // Switch View Mode
  const handleSetViewMode = (mode) => {
    setViewMode(mode);
    if (mode === 'MAP_FOCUS') {
      setLeftCollapsed(true);
      setRightCollapsed(true);
      setBottomCollapsed(true);
      setIsDeckMaximized(false);
    } else if (mode === 'ANALYTICS') {
      setLeftCollapsed(false);
      setRightCollapsed(false);
      setBottomCollapsed(false);
      setIsDeckMaximized(true);
    } else {
      // BALANCED
      setLeftCollapsed(false);
      setRightCollapsed(false);
      setBottomCollapsed(false);
      setIsDeckMaximized(false);
    }
  };

  const isMapOnly = leftCollapsed && rightCollapsed && bottomCollapsed;

  return (
    <div className="flex flex-col w-full h-full bg-[#070D1E] font-mono overflow-hidden select-none">

      {/* ── Top Command Bar ─────────────────────────────────────────────────── */}
      <div className="shrink-0 w-full bg-[#070D1E]/95 border-b border-[#1E293B] px-4 py-2 flex items-center justify-between gap-3 z-30 flex-wrap backdrop-blur-md">
        
        {/* Left: Title, Accent & Subtitle */}
        <div className="flex items-center gap-3">
          <div
            className="w-2.5 h-2.5 rounded-full animate-pulse shadow-md"
            style={{ backgroundColor: accentColor, boxShadow: `0 0 10px ${accentColor}` }}
          />
          <div>
            <h2 className="text-[11px] font-black text-white tracking-widest uppercase flex items-center gap-2">
              {title}
              {badge && (
                <span className={`px-2 py-0.5 rounded text-[8.5px] font-black border shadow-sm ${badgeClass}`}>
                  {badge}
                </span>
              )}
            </h2>
            {subtitle && <p className="text-[9px] text-slate-400 mt-0.5 font-sans tracking-tight">{subtitle}</p>}
          </div>
        </div>

        {/* Center: View Mode Switcher (Map Focus vs Split Ops vs Deep Analytics) */}
        <div className="hidden lg:flex items-center gap-1 bg-[#050914] p-1 rounded-xl border border-[#1E293B]/80 shadow-inner">
          <button
            onClick={() => handleSetViewMode('MAP_FOCUS')}
            className={`px-2.5 py-1 rounded-lg text-[9.5px] font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              isMapOnly
                ? 'bg-cyan-500/20 text-[#00F0FF] border border-cyan-500/50 shadow-[0_0_10px_rgba(0,240,255,0.2)]'
                : 'text-slate-400 hover:text-white hover:bg-[#0E172E]'
            }`}
            title="Full Geospatial Map Focus (Maximizes screen for ship tracking)"
          >
            <Map className="w-3.5 h-3.5 text-[#00F0FF]" />
            <span>MAP FOCUS</span>
          </button>

          <button
            onClick={() => handleSetViewMode('BALANCED')}
            className={`px-2.5 py-1 rounded-lg text-[9.5px] font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              !isMapOnly && viewMode === 'BALANCED'
                ? 'bg-cyan-500/20 text-[#00F0FF] border border-cyan-500/50 shadow-[0_0_10px_rgba(0,240,255,0.2)]'
                : 'text-slate-400 hover:text-white hover:bg-[#0E172E]'
            }`}
            title="Split Operations View (Sidebars + Map + Analytics)"
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span>SPLIT OPS</span>
          </button>

          <button
            onClick={() => handleSetViewMode('ANALYTICS')}
            className={`px-2.5 py-1 rounded-lg text-[9.5px] font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'ANALYTICS' && !isMapOnly
                ? 'bg-cyan-500/20 text-[#00F0FF] border border-cyan-500/50 shadow-[0_0_10px_rgba(0,240,255,0.2)]'
                : 'text-slate-400 hover:text-white hover:bg-[#0E172E]'
            }`}
            title="Deep Analytics Mode (Full metric inspection)"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>ANALYTICS</span>
          </button>

          <div className="w-[1px] h-4 bg-slate-700/80 mx-0.5" />

          {/* Ubiquitous Route Line Legend Button across all pages */}
          <button
            onClick={() => setRouteLegendOpen(p => !p)}
            className="px-2.5 py-1 rounded-lg text-[9.5px] font-bold transition-all flex items-center gap-1.5 cursor-pointer bg-cyan-950/70 hover:bg-cyan-900/90 border border-cyan-500/40 hover:border-[#00F0FF] text-cyan-300 hover:text-white shadow-sm"
            title="What does each line mean? (Open Visual Guide for All Route Lines & Colors)"
          >
            <Route className="w-3.5 h-3.5 text-[#00F0FF]" />
            <span>ROUTE LEGEND</span>
          </button>
        </div>

        {/* Right Controls & Telemetry Status */}
        <div className="flex items-center gap-2 flex-wrap">
          {headerRight}

          {/* Live badge */}
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold text-[9px] border shadow-sm ${liveBadgeClass}`}>
            <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: accentColor }} />
            {liveLabel}
          </div>

          <span className="text-slate-400 text-[9px] hidden sm:inline font-mono">
            T+<strong className="text-cyan-400">{secondsAgo}s</strong>
          </span>
        </div>
      </div>

      {/* ── Banner Notice (Optional) ────────────────────────────────────────── */}
      {banner && (
        <div className="shrink-0 w-full px-4 pt-1.5 z-20">
          {banner}
        </div>
      )}

      {/* ── KPI Strip (Conditional) ─────────────────────────────────────────── */}
      {kpiStrip && (!isMapOnly || keepKpisVisibleInMapFocus) && (
        <div className="shrink-0 w-full border-b border-[#1E293B] bg-[#070D1E]/90 px-4 py-1.5 overflow-x-auto z-20 custom-scrollbar">
          {kpiStrip}
        </div>
      )}

      {/* ── Body Area: [Left Panel | Expansive Map Stage | Right Panel] ─────── */}
      <div className="flex flex-1 overflow-hidden min-h-0 relative">

        {/* ── Left Panel (Vessel Tracking / Queues / Factors) ──────────────── */}
        {leftPanel && <div
          className="shrink-0 flex flex-col border-r border-[#1E293B] bg-[#070D1E]/98 overflow-hidden transition-all duration-300 z-20"
          style={{ width: leftCollapsed ? 0 : leftWidth, minWidth: leftCollapsed ? 0 : leftWidth }}
        >
          <div className="flex items-center justify-between px-3 py-2 border-b border-[#1E293B] shrink-0 bg-[#080E21]">
            <span className="text-[9.5px] font-black text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {leftPanelTitle}
            </span>
            <button
              onClick={() => setLeftCollapsed(true)}
              className="p-1 rounded text-slate-500 hover:text-white hover:bg-[#1E293B] transition-colors cursor-pointer"
              title="Collapse Panel"
            >
              <PanelLeftClose className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar p-2.5 space-y-2.5">
            {leftPanel}
          </div>
        </div>}

        {/* Left panel collapse expand handle */}
        {leftPanel && leftCollapsed && (
          <button
            onClick={() => setLeftCollapsed(false)}
            className="shrink-0 flex items-center justify-center w-6 border-r border-[#1E293B] bg-[#080E21]/90 hover:bg-[#1E293B] text-slate-400 hover:text-white transition-all cursor-pointer z-20 group"
            title="Expand Vessel Tracking Panel"
          >
            <PanelLeftOpen className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
          </button>
        )}

        {/* ── Map Stage: Expands to full remaining width & height ──────────── */}
        <div className="flex-1 relative overflow-hidden h-full">
          {mapContent}

          {/* Floating overlays on top of map (HUD, Legends, Alerts) */}
          {mapOverlays && (
            <div className="absolute inset-0 pointer-events-none z-10">
              <div className="pointer-events-auto">
                {mapOverlays}
              </div>
            </div>
          )}

          {/* Floating Expand/Collapse Quick Control if Map Focused */}
          {isMapOnly && (
            <button
              onClick={() => handleSetViewMode('BALANCED')}
              className="absolute bottom-4 left-4 z-20 px-3 py-1.5 rounded-xl bg-[#070D1E]/90 border border-cyan-500/50 text-[#00F0FF] text-[10px] font-black flex items-center gap-2 shadow-2xl backdrop-blur-md hover:bg-cyan-950/80 transition-all cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>EXIT FULL MAP</span>
            </button>
          )}
        </div>

        {/* ── Right Panel (Analytics, Solutions, Recommendations) ──────────── */}
        {rightPanel && (rightCollapsed ? (
          <button
            onClick={() => setRightCollapsed(false)}
            className="shrink-0 flex items-center justify-center w-6 border-l border-[#1E293B] bg-[#080E21]/90 hover:bg-[#1E293B] text-slate-400 hover:text-white transition-all cursor-pointer z-20 group"
            title="Expand Analytics Panel"
          >
            <ChevronLeft className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
          </button>
        ) : (
          <div
            className="shrink-0 flex flex-col border-l border-[#1E293B] bg-[#070D1E]/98 overflow-hidden transition-all duration-300 z-20"
            style={{ width: rightWidth, minWidth: rightWidth }}
          >
            <div className="flex items-center justify-between px-3 py-2 border-b border-[#1E293B] shrink-0 bg-[#080E21]">
              <span className="text-[9.5px] font-black text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: accentColor }} />
                DECISION &amp; AI INTELLIGENCE
              </span>
              <button
                onClick={() => setRightCollapsed(true)}
                className="p-1 rounded text-slate-500 hover:text-white hover:bg-[#1E293B] transition-colors cursor-pointer"
                title="Collapse Panel"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar p-2.5 space-y-2.5">
              {rightPanel}
            </div>
          </div>
        ))}
      </div>

      {/* ── Bottom Analytics Deck (Collapsible / Tabbed ECharts) ────────────── */}
      {(bottomTabs.length > 0 || bottomContent) && (
        <div
          className={`shrink-0 border-t border-[#1E293B] bg-[#070D1E]/98 backdrop-blur-xl transition-all duration-300 overflow-hidden z-20 shadow-2xl`}
          style={{ height: bottomCollapsed ? 36 : ((isDeckMaximized || viewMode === 'ANALYTICS') ? 370 : bottomHeight) }}
        >
          {/* Tab Header Strip */}
          <div className="flex items-center justify-between px-4 h-[36px] border-b border-[#1E293B] shrink-0 bg-[#080E21]/90">
            <div className="flex items-center gap-1 overflow-x-auto custom-scrollbar">
              {bottomTabs.map(t => (
                <button
                  key={t.id}
                  onClick={() => {
                    onBottomTabChange?.(t.id);
                    if (bottomCollapsed) setBottomCollapsed(false);
                  }}
                  className={`px-3 py-1 rounded-lg text-[9.5px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                    activeBottomTab === t.id
                      ? `${bottomAccentClass} text-slate-950 shadow-md font-extrabold`
                      : 'text-slate-400 hover:text-slate-200 hover:bg-[#1E293B]/50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!bottomCollapsed && (
                <button
                  onClick={() => setIsDeckMaximized(p => !p)}
                  className="flex items-center gap-1 text-slate-400 hover:text-cyan-300 text-[9.5px] font-bold cursor-pointer transition-colors p-1 rounded hover:bg-[#1E293B]"
                  title={isDeckMaximized ? 'Restore Normal Height' : 'Maximize Analytics Deck'}
                >
                  {isDeckMaximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">{isDeckMaximized ? 'RESTORE' : 'MAXIMIZE'}</span>
                </button>
              )}

              <button
                onClick={() => setBottomCollapsed(p => !p)}
                className="flex items-center gap-1 text-slate-400 hover:text-white text-[9.5px] font-bold cursor-pointer transition-colors p-1 rounded hover:bg-[#1E293B]"
              >
                {bottomCollapsed
                  ? <><ChevronUp className="w-3.5 h-3.5 text-cyan-400" /><span>EXPAND DECK</span></>
                  : <><ChevronDown className="w-3.5 h-3.5" /><span>COLLAPSE DECK</span></>}
              </button>
            </div>
          </div>

          {/* Tab Content (Charts, Matrix, Sim Results) */}
          {!bottomCollapsed && (
            <div
              className="overflow-y-auto overflow-x-hidden custom-scrollbar p-3"
              style={{ height: (isDeckMaximized || viewMode === 'ANALYTICS') ? 330 : bottomHeight - 40 }}
            >
              {bottomContent}
            </div>
          )}
        </div>
      )}

      {/* ── Route Lines & Symbology Encyclopedia Modal (Accessible on all pages) ── */}
      <RouteLegendModal
        isOpen={routeLegendOpen}
        onClose={() => setRouteLegendOpen(false)}
      />
    </div>
  );
}
