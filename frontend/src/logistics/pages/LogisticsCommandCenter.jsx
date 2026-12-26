import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import RealMaritimeMap from '../components/RealMaritimeMap';
import VesselControlModal from '../components/VesselControlModal';
import AuditLogDrawer from '../components/AuditLogDrawer';
import { useAuth } from '../../context/AuthContext';
import { useMaritime } from '../../context/MaritimeContext';
import { commandCenterRecommendationFor } from '../commandCenterRecommendations';
import { COLLISION_COMMAND_CENTER_VESSELS } from '../collisionEncounterCatalog';
import {
  Ship, Clock, AlertTriangle, ShieldAlert, Cpu, ArrowUpRight,
  Anchor, CloudRain, CheckCircle2, Activity, Play, Pause,
  Sliders, Navigation, Compass, Layers, ShieldCheck, FileText
} from 'lucide-react';

export default function LogisticsCommandCenter() {
  const navigate = useNavigate();
  const { currentRole, user } = useAuth();
  const {
    vessels,
    ports,
    setSelectedVesselId,
    setVesselSpeed,
    setVesselCourse
  } = useMaritime();

  const [isControlModalOpen, setIsControlModalOpen] = useState(false);
  const [isAuditDrawerOpen, setIsAuditDrawerOpen] = useState(false);
  const [selectedCommandVesselId, setSelectedCommandVesselId] = useState(COLLISION_COMMAND_CENTER_VESSELS[0].id);
  const commandCenterVessels = useMemo(() => {
    const operationalIds = ['VESSEL-002', 'VESSEL-003', 'VESSEL-004', 'VESSEL-005'];
    const operationalVessels = operationalIds
      .map(id => vessels.find(vessel => vessel.id === id))
      .filter(Boolean);
    const etaSource = vessels.find(vessel => (
      !operationalIds.includes(vessel.id)
      && !vessel.isPortVessel
      && !vessel.isAnchored
      && vessel.id !== 'VESSEL-001'
    ));
    const etaVessel = etaSource ? {
      ...etaSource,
      id: `ETA-${etaSource.id}`,
      name: `${etaSource.name} · ETA WATCH`,
      riskStatus: 'LOW',
    } : null;
    return [
      ...COLLISION_COMMAND_CENTER_VESSELS,
      ...operationalVessels,
      ...(etaVessel ? [etaVessel] : []),
    ];
  }, [vessels]);
  const activeVessel = commandCenterVessels.find(vessel => vessel.id === selectedCommandVesselId)
    || commandCenterVessels[0];
  const selectedRecommendation = commandCenterRecommendationFor(activeVessel, ports);
  const selectCommandVessel = vesselId => {
    setSelectedCommandVesselId(vesselId);
    setSelectedVesselId(vesselId);
  };

  const [auditLogs, setAuditLogs] = useState([
    {
      id: 'AUD-001',
      timestamp: '2026-09-02 12:00:00 UTC',
      user: 'Captain Reynolds',
      role: 'Captain',
      vessel_id: 'VESSEL-001',
      vessel_name: 'MSC LONDON',
      action: 'START_MOVEMENT',
      previous_state: 'IDLE',
      new_state: 'MOVING',
      authorization_result: 'AUTHORIZED',
      details: 'Transit initiated along Singapore -> Chennai corridor.'
    }
  ]);

  const handleUpdateVessel = (updatedVessel) => {
    if (updatedVessel.speed !== undefined) {
      setVesselSpeed(updatedVessel.id, updatedVessel.speed);
    }
    if (updatedVessel.course !== undefined) {
      setVesselCourse(updatedVessel.id, updatedVessel.course);
    }
  };

  const handleRecordAudit = (entry) => {
    setAuditLogs(prev => [entry, ...prev]);
  };

  return (
    <div className="relative w-full h-[calc(100vh-45px)] overflow-hidden bg-[#070D1E] font-mono select-none flex flex-col">
      
      {/* ── Top Header Bar: "1. COMMAND CENTER (Live 3D Overview)" + Master Telemetry ── */}
      <div className="z-20 w-full shrink-0 space-y-2 border-b border-[#1E293B] bg-[#070D1E]/95 px-4 py-2 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="text-xs font-extrabold text-white tracking-widest uppercase flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#00F0FF] animate-pulse" />
              1. COMMAND CENTER (Live 3D Overview)
            </h2>
            <span className="px-2 py-0.5 rounded bg-cyan-950 border border-cyan-500/40 text-[#00F0FF] text-[9px] font-bold">
              MARITIME AI / LOGISTICS INTELLIGENCE
            </span>
          </div>
          <button
            onClick={() => setIsAuditDrawerOpen(true)}
            className="px-2.5 py-1 bg-[#0B132B] hover:bg-[#1E293B] border border-[#1E293B] hover:border-cyan-500/50 rounded text-[10px] text-slate-300 font-bold flex items-center gap-1.5 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#00F0FF]" /> AUDIT ({auditLogs.length})
          </button>
        </div>
      </div>

      {/* ── Main Geographic Satellite Map Canvas with Floating HUD Overlays ── */}
      <div className="relative flex-1 w-full h-full">
        {/* Real Interactive Satellite Map */}
        <div className="absolute inset-0">
          <RealMaritimeMap
            height="100%"
            mode="command"
            overrideVessels={commandCenterVessels}
            overrideSelectedVesselId={activeVessel?.id}
            showControls={true}
            onSelectVessel={(v) => selectCommandVessel(v.id)}
          />
        </div>

        {/* ── Right Top Floating Panel: "RISK PRIORITY STACK" (Exact match to Picture 1) ── */}
        <div className="absolute top-4 right-4 w-[23rem] max-w-[calc(100%-2rem)] bg-[#070D1E]/90 backdrop-blur-md border border-[#1E293B] rounded-lg p-3 text-xs shadow-2xl z-20 space-y-2 pointer-events-auto max-h-[calc(100%-2rem)] flex flex-col">
          <div className="flex items-center justify-between border-b border-[#1E293B] pb-1.5">
            <span className="text-[10px] font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-[#EF4444]" /> RISK PRIORITY STACK
            </span>
            <span className="px-1.5 py-0.2 rounded bg-red-950 text-[#EF4444] font-bold text-[8px] border border-red-500/40">
              ACTIVE ALERTS
            </span>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto custom-scrollbar pr-1">
            {commandCenterVessels.map((v) => {
              const isCrit = v.riskStatus === 'CRITICAL';
              const isHigh = v.riskStatus === 'HIGH';
              const isMed = v.riskStatus === 'MEDIUM';
              const isSelected = activeVessel?.id === v.id;
              const analysis = commandCenterRecommendationFor(v, ports);

              return (
                <div
                  key={v.id}
                  onClick={() => {
                    selectCommandVessel(v.id);
                  }}
                  className={`p-2.5 rounded border text-[11px] cursor-pointer transition-all ${
                    isSelected
                      ? 'border-[#00F0FF] bg-[#00F0FF]/15 shadow-[0_0_12px_rgba(0,240,255,0.25)]'
                      : isCrit
                      ? 'bg-red-950/40 border-red-500/50 hover:border-red-400'
                      : isHigh
                      ? 'bg-amber-950/30 border-amber-500/40 hover:border-amber-400'
                      : 'bg-[#0B132B]/80 border-[#1E293B] hover:border-cyan-500/30'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">{v.name}</span>
                    <span className={`text-[8px] font-extrabold px-1.5 py-0.2 rounded ${
                      isCrit
                        ? 'bg-red-950 text-red-400 border border-red-500/50'
                        : isHigh
                        ? 'bg-amber-950 text-amber-400 border border-amber-500/50'
                        : 'bg-emerald-950 text-emerald-400 border border-emerald-500/50'
                    }`}>
                      {v.riskStatus}
                    </span>
                  </div>

                  <p className="text-[10px] text-slate-300 mt-0.5">
                    {analysis.category}
                  </p>

                  <div className="mt-1.5 space-y-1 rounded-md border border-[#1E293B]/80 bg-black/20 px-2 py-1.5 font-sans leading-snug">
                    <p className="text-[9px] text-slate-300">
                      <span className="font-black uppercase text-amber-300">Cause: </span>{analysis.cause}
                    </p>
                    <p className="text-[9px] text-slate-300">
                      <span className="font-black uppercase text-emerald-300">AI solution: </span>{analysis.recommendation}
                    </p>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        selectCommandVessel(v.id);
                        navigate(analysis.pagePath);
                      }}
                      className="flex w-full items-center justify-between rounded bg-cyan-950/70 px-2 py-1 text-left text-[8px] font-black uppercase tracking-wider text-cyan-200 transition-colors hover:bg-cyan-900/80"
                    >
                      Full details: {analysis.pageLabel}
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between text-[9px] text-slate-400 pt-1 border-t border-[#1E293B]/60">
                    <span>Speed: <strong className="text-white">{v.speed} kn</strong></span>
                    <span className="text-[#00F0FF] font-bold">ETA: {v.destination}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick AI Action Card */}
          <div className="pt-2 border-t border-[#1E293B] space-y-1.5">
            <div className="flex items-center gap-1.5 text-[#00F0FF] font-bold text-[10px]">
              <Cpu className="w-3 h-3 animate-spin" /> SELECTED VESSEL AI RECOMMENDATION
            </div>
            <p className="text-[9px] font-black text-white">
              {activeVessel?.name || 'Select a vessel'} · {selectedRecommendation.category}
            </p>
            <p className="text-[9px] text-slate-300 leading-snug">{selectedRecommendation.recommendation}</p>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => navigate(selectedRecommendation.pagePath)}
                className="w-full py-1 bg-[#00F0FF] hover:bg-cyan-300 text-black font-extrabold text-[9px] rounded transition-all flex items-center justify-center gap-1 uppercase tracking-wider shadow"
              >
                OPEN {selectedRecommendation.pageLabel} <ArrowUpRight className="w-3 h-3" />
              </button>
              <button
                onClick={() => setIsControlModalOpen(true)}
                className="w-full py-1 border border-cyan-500/50 bg-cyan-950/60 hover:bg-cyan-900/70 text-cyan-200 font-extrabold text-[9px] rounded transition-all flex items-center justify-center gap-1 uppercase tracking-wider"
              >
                VESSEL CONTROL <Sliders className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* ── Left Bottom Floating Panel: "LIVE VESSEL ACTIVITY" Table (Exact match to Picture 1) ── */}
        <div className="absolute bottom-4 left-4 max-w-2xl w-full bg-[#070D1E]/92 backdrop-blur-md border border-[#1E293B] rounded-lg p-3 text-xs shadow-2xl z-20 space-y-2 pointer-events-auto">
          <div className="flex items-center justify-between border-b border-[#1E293B] pb-1">
            <span className="font-bold text-white flex items-center gap-2 text-[10px] uppercase tracking-wider">
              <Compass className="w-3.5 h-3.5 text-[#00F0FF]" /> LIVE VESSEL ACTIVITY
            </span>
            <span className="text-[9px] text-slate-400">Click row to track vessel</span>
          </div>

          <div className="overflow-x-auto custom-scrollbar max-h-44">
            <table className="w-full text-left text-[10px] font-mono border-collapse">
              <thead>
                <tr className="border-b border-[#1E293B] text-[#64748B] text-[9px] uppercase tracking-wider">
                  <th className="py-1 px-1.5">VESSEL</th>
                  <th className="py-1 px-1.5">MMSI</th>
                  <th className="py-1 px-1.5">SPEED</th>
                  <th className="py-1 px-1.5">COURSE</th>
                  <th className="py-1 px-1.5">ETA</th>
                  <th className="py-1 px-1.5">STATUS</th>
                  <th className="py-1 px-1.5">FROM</th>
                  <th className="py-1 px-1.5">TO</th>
                </tr>
              </thead>
              <tbody>
                {commandCenterVessels.map((v) => {
                  const isSelected = activeVessel?.id === v.id;
                  return (
                    <tr
                      key={v.id}
                      onClick={() => selectCommandVessel(v.id)}
                      className={`cursor-pointer transition-colors border-b border-[#1E293B]/40 hover:bg-cyan-950/40 ${
                        isSelected ? 'bg-cyan-950/60 text-white font-bold' : 'text-slate-300'
                      }`}
                    >
                      <td className="py-1 px-1.5 text-white flex items-center gap-1 font-bold whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        {v.name}
                      </td>
                      <td className="py-1 px-1.5 text-slate-400">{v.mmsi}</td>
                      <td className="py-1 px-1.5 text-[#00F0FF] font-bold">{v.speed} kn</td>
                      <td className="py-1 px-1.5 text-slate-300">{v.course}°</td>
                      <td className="py-1 px-1.5 text-slate-300 whitespace-nowrap">{v.etaPredicted ? v.etaPredicted.substring(5, 16) : '09-04 08:30'}</td>
                      <td className="py-1 px-1.5">
                        <span className={`px-1.5 py-0.2 rounded text-[8px] font-bold ${
                          v.riskStatus === 'CRITICAL'
                            ? 'bg-red-950 text-red-400 border border-red-500/40'
                            : v.riskStatus === 'HIGH'
                            ? 'bg-amber-950 text-amber-400 border border-amber-500/40'
                            : 'bg-emerald-950 text-emerald-400 border border-emerald-500/40'
                        }`}>
                          {v.riskStatus === 'CRITICAL' ? 'Delayed' : v.riskStatus === 'HIGH' ? 'Delayed' : 'On Time'}
                        </span>
                      </td>
                      <td className="py-1 px-1.5 text-slate-400">{v.origin}</td>
                      <td className="py-1 px-1.5 text-[#00F0FF] font-bold">{v.destination}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Prompt Caption matching picture */}
        <div className="absolute bottom-1 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <span className="text-[8px] text-slate-500 font-mono bg-black/60 px-2 py-0.5 rounded">
            Prompt: Command center with live 3D map, KPI cards, risk stack and vessel activity table.
          </span>
        </div>
      </div>

      {/* ── RBAC Vessel Movement Control Modal ── */}
      {isControlModalOpen && activeVessel && (
        <VesselControlModal
          vessel={activeVessel}
          onClose={() => setIsControlModalOpen(false)}
          onUpdateVessel={handleUpdateVessel}
          onRecordAudit={handleRecordAudit}
        />
      )}

      {/* ── Slide-Out Audit Log Drawer ── */}
      <AuditLogDrawer
        isOpen={isAuditDrawerOpen}
        onClose={() => setIsAuditDrawerOpen(false)}
        auditLogs={auditLogs}
      />
    </div>
  );
}
