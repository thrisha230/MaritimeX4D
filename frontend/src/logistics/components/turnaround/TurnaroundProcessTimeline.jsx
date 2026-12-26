import React, { useState } from 'react';
import {
  CheckCircle2, Clock, Play, ArrowRight, AlertTriangle,
  ChevronRight, Anchor, Navigation, ShieldCheck, FileText,
  Activity, ArrowUpRight, Check, MapPin, Eye, Compass,
  Sparkles, Box
} from 'lucide-react';

export default function TurnaroundProcessTimeline({
  currentStageId = 'cargo',
  onSelectStage = () => {},
  onFlyToWaypoint = () => {},
  className = ''
}) {
  const [timelineMode, setTimelineMode] = useState('PRIMARY_8'); // 'PRIMARY_8' | 'SUBSTAGES_13' | 'EVENTS'

  // Section 13: 8 Primary Turnaround Process Stages
  const primaryStages = [
    { id: 'arrival', label: 'ARRIVAL', status: 'completed', time: '08:15 UTC', coords: [79.810, 6.965], desc: 'Vessel arrived at Colombo Fairway Buoy' },
    { id: 'anchorage', label: 'ANCHORAGE', status: 'completed', time: '08:45 UTC', coords: [79.818, 6.960], desc: 'Anchor dropped in Western Roadstead awaiting pilot' },
    { id: 'berthing', label: 'BERTHING', status: 'completed', time: '10:45 UTC', coords: [79.842, 6.942], desc: 'Harbour pilots and tugs berthed vessel alongside CICT-1' },
    { id: 'mooring', label: 'MOORING', status: 'completed', time: '11:10 UTC', coords: [79.842, 6.942], desc: '16 synthetic mooring lines all-fast & tensioned' },
    { id: 'cargo', label: 'CARGO', status: 'in_progress', time: '11:30 UTC', progress: 68, coords: [79.846, 6.940], isBottleneck: true, desc: 'STS Crane discharging and loading containers' },
    { id: 'docs', label: 'DOCUMENTATION', status: 'pending', time: '17:00 UTC', coords: [79.842, 6.942], desc: 'EDI customs clearance manifest validation' },
    { id: 'inspection', label: 'INSPECTION', status: 'pending', time: '17:30 UTC', coords: [79.842, 6.942], desc: 'Port State Control ballast & safety inspection' },
    { id: 'departure', label: 'DEPARTURE', status: 'pending', time: '18:20 UTC', coords: [79.825, 6.955], desc: 'Lines unmoored, outbound transit through breakwater' }
  ];

  // 13 Detailed Operational Sub-Stages
  const subStages = [
    { id: 'arrival', label: 'ARRIVAL', status: 'completed', time: '08:15 UTC', delayMin: 0, coords: [79.810, 6.965] },
    { id: 'anchorage', label: 'ANCHORAGE', status: 'completed', time: '08:45 UTC', delayMin: 15, coords: [79.818, 6.960] },
    { id: 'pilot_in', label: 'PILOT IN', status: 'completed', time: '09:40 UTC', delayMin: 0, coords: [79.825, 6.955] },
    { id: 'berth_assign', label: 'BERTH ASSIGN', status: 'completed', time: '10:15 UTC', delayMin: 0, coords: [79.835, 6.950] },
    { id: 'berthing', label: 'BERTHING', status: 'completed', time: '10:45 UTC', delayMin: 5, coords: [79.842, 6.942] },
    { id: 'mooring', label: 'MOORING', status: 'completed', time: '11:10 UTC', delayMin: 0, coords: [79.842, 6.942] },
    { id: 'cargo', label: 'CARGO OPS', status: 'in_progress', time: '11:30 UTC', progress: 68, delayMin: 45, isBottleneck: true, coords: [79.846, 6.940] },
    { id: 'load_unload', label: 'LOAD / UNLOAD', status: 'in_progress', time: '13:00 UTC', progress: 62, delayMin: 20, coords: [79.846, 6.940] },
    { id: 'docs', label: 'DOCUMENTATION', status: 'pending', time: '17:00 UTC', delayMin: 0, coords: [79.842, 6.942] },
    { id: 'inspection', label: 'INSPECTION', status: 'pending', time: '17:30 UTC', delayMin: 0, coords: [79.842, 6.942] },
    { id: 'unmooring', label: 'UNMOORING', status: 'pending', time: '18:00 UTC', delayMin: 0, coords: [79.842, 6.942] },
    { id: 'pilot_out', label: 'PILOT OUT', status: 'pending', time: '18:15 UTC', delayMin: 0, coords: [79.825, 6.955] },
    { id: 'port_exit', label: 'PORT EXIT', status: 'pending', time: '18:45 UTC', delayMin: 0, coords: [79.810, 6.965] }
  ];

  // Section 25: Berth-to-Departure Timeline (Exact event log from prompt)
  const berthToDepartureEvents = [
    { id: 'EVT-01', time: '10:20', label: 'Arrival', status: 'COMPLETED', coords: [79.812, 6.965], zoom: 14.5, pitch: 50, detail: 'Arrived at outer fairway check point.' },
    { id: 'EVT-02', time: '11:40', label: 'Berth Assigned', status: 'COMPLETED', coords: [79.835, 6.950], zoom: 15.0, pitch: 52, detail: 'Harbormaster allocated Berth B103 (CICT-1).' },
    { id: 'EVT-03', time: '12:15', label: 'Berthed', status: 'COMPLETED', coords: [79.842, 6.942], zoom: 16.2, pitch: 60, detail: 'All fast alongside quay with 16 lines secured.' },
    { id: 'EVT-04', time: '12:30', label: 'Cargo Started', status: 'COMPLETED', coords: [79.846, 6.940], zoom: 16.0, pitch: 60, detail: '4 STS Cranes commenced twin-lift container discharge.' },
    { id: 'EVT-05', time: '15:10', label: 'Crane Delay', status: 'BOTTLENECK', coords: [79.845, 6.945], zoom: 16.4, pitch: 62, detail: 'Crane QC-03 degraded to 24 moves/h. Impact: +45 min.' },
    { id: 'EVT-06', time: '16:20', label: 'Cargo Resumed', status: 'COMPLETED', coords: [79.846, 6.940], zoom: 16.0, pitch: 58, detail: 'Standby technical team cleared hoist valve sensor.' },
    { id: 'EVT-07', time: '18:00', label: 'Documentation Complete', status: 'PENDING', coords: [79.842, 6.942], zoom: 15.6, pitch: 55, detail: 'Customs manifest EDI and dangerous cargo signoff.' },
    { id: 'EVT-08', time: '18:20', label: 'Expected Departure', status: 'SCHEDULED', coords: [79.825, 6.955], zoom: 14.8, pitch: 50, detail: 'Harbour tugs cast off lines for outbound fairway passage.' }
  ];

  const activeStagesList = timelineMode === 'PRIMARY_8' ? primaryStages : subStages;

  return (
    <div className={`bg-[#070D1E]/95 backdrop-blur-xl border border-[#1E293B] rounded-xl p-3 shadow-2xl font-mono text-xs select-none space-y-2.5 ${className}`}>
      {/* ── Section 14: Live Operation Progress Header ── */}
      <div className="bg-gradient-to-r from-cyan-950/80 via-[#0B132B] to-[#070D1E] border border-cyan-500/50 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-2.5 h-2.5 rounded-full bg-[#00F0FF] animate-ping" />
          <div className="flex items-center gap-2">
            <span className="text-slate-400 text-[9.5px]">CURRENT STAGE:</span>
            <span className="text-white font-black text-xs uppercase tracking-wider">
              CARGO OPERATIONS
            </span>
            <span className="px-1.5 py-0.2 rounded bg-cyan-950 border border-cyan-500/50 text-[#00F0FF] text-[8.5px] font-extrabold animate-pulse">
              ● IN PROGRESS
            </span>
          </div>
        </div>

        {/* Dynamic Progress Bar & Metrics */}
        <div className="flex items-center gap-4 text-[10px]">
          <div className="flex items-center gap-2">
            <span className="text-slate-400">PROGRESS:</span>
            <span className="text-[#00F0FF] font-black text-sm">68%</span>
            <div className="w-28 bg-slate-800 rounded-full h-2 overflow-hidden border border-slate-700">
              <div
                className="bg-gradient-to-r from-cyan-500 to-[#00F0FF] h-2 rounded-full animate-pulse shadow-[0_0_8px_rgba(0,240,255,0.6)]"
                style={{ width: '68%' }}
              />
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-3 text-slate-300">
            <span>Started: <strong className="text-white">09:20 UTC</strong></span>
            <span>|</span>
            <span>Expected Completion: <strong className="text-white">15:30 UTC</strong></span>
            <span>|</span>
            <span>Time Remaining: <strong className="text-emerald-400 font-extrabold">2h 10m</strong></span>
          </div>
        </div>
      </div>

      {/* ── Timeline Navigation Bar & Mode Switcher ── */}
      <div className="flex flex-wrap items-center justify-between border-b border-[#1E293B] pb-2 gap-2">
        <div className="flex items-center gap-2">
          <Clock className="w-3.5 h-3.5 text-[#00F0FF]" />
          <span className="font-extrabold text-white text-[11px] tracking-wider uppercase">
            TURNAROUND LIFECYCLE TIMELINE
          </span>

          {/* Mode Switcher Buttons */}
          <div className="flex items-center bg-[#0B132B] p-0.5 rounded-lg border border-[#1E293B] ml-2 text-[9px] font-bold">
            <button
              onClick={() => setTimelineMode('PRIMARY_8')}
              className={`px-2 py-0.5 rounded transition-all cursor-pointer ${
                timelineMode === 'PRIMARY_8'
                  ? 'bg-[#00F0FF] text-slate-950 font-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              8 PRIMARY STAGES (SEC. 13)
            </button>
            <button
              onClick={() => setTimelineMode('SUBSTAGES_13')}
              className={`px-2 py-0.5 rounded transition-all cursor-pointer ${
                timelineMode === 'SUBSTAGES_13'
                  ? 'bg-[#00F0FF] text-slate-950 font-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              13 SUB-STAGES
            </button>
            <button
              onClick={() => setTimelineMode('EVENTS')}
              className={`px-2 py-0.5 rounded transition-all cursor-pointer ${
                timelineMode === 'EVENTS'
                  ? 'bg-[#00F0FF] text-slate-950 font-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              EVENT LOG (SEC. 25)
            </button>
          </div>
        </div>

        {/* Status Legend Badges */}
        <div className="flex items-center gap-3 text-[9.5px]">
          <span className="flex items-center gap-1 text-emerald-400 font-semibold">
            <Check className="w-3 h-3" /> Completed
          </span>
          <span className="flex items-center gap-1 text-[#00F0FF] font-bold">
            <span className="w-2 h-2 rounded-full bg-[#00F0FF] animate-ping" /> In Progress (Active)
          </span>
          <span className="flex items-center gap-1 text-slate-500">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-600" /> Pending
          </span>
        </div>
      </div>

      {/* ── Mode 1 & 2: Primary 8 Stages or 13 Sub-Stages Horizontal Bar ── */}
      {timelineMode !== 'EVENTS' ? (
        <div className="relative overflow-x-auto custom-scrollbar pb-1">
          <div className="flex items-center min-w-[850px] gap-1 relative pt-1">
            {activeStagesList.map((stage, idx) => {
              const isCompleted = stage.status === 'completed';
              const isInProgress = stage.status === 'in_progress';
              const isPending = stage.status === 'pending';
              const isActiveSelection = currentStageId === stage.id;

              return (
                <React.Fragment key={stage.id}>
                  {/* Stage Node Card */}
                  <div
                    onClick={() => {
                      onSelectStage(stage);
                      if (stage.coords) onFlyToWaypoint(stage.coords, 15.6, 58);
                    }}
                    className={`flex-1 min-w-[95px] cursor-pointer rounded-lg p-2 transition-all flex flex-col items-center text-center relative border ${
                      isInProgress
                        ? 'bg-gradient-to-b from-cyan-950/90 to-[#070D1E] border-[#00F0FF] shadow-[0_0_18px_rgba(0,240,255,0.4)] scale-105 z-10'
                        : isActiveSelection
                        ? 'bg-[#0B1528] border-cyan-400'
                        : isCompleted
                        ? 'bg-[#0A1828]/60 border-emerald-500/30 hover:border-emerald-400/60'
                        : 'bg-[#070D1E]/80 border-[#1E293B] hover:border-slate-600 opacity-70'
                    }`}
                  >
                    {/* Step Number */}
                    <span className="text-[8px] text-slate-500 mb-0.5 font-bold">
                      {String(idx + 1).padStart(2, '0')}
                    </span>

                    {/* Status Icon */}
                    <div className="mb-1.5 flex items-center justify-center">
                      {isCompleted && (
                        <div className="w-5 h-5 rounded-full bg-emerald-950 border border-emerald-500/60 flex items-center justify-center text-emerald-400 shadow-sm">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                      {isInProgress && (
                        <div className="relative flex items-center justify-center">
                          <span className="absolute w-6 h-6 rounded-full bg-cyan-400/25 animate-ping" />
                          <div className="w-5 h-5 rounded-full bg-cyan-950 border-2 border-[#00F0FF] flex items-center justify-center text-[#00F0FF]">
                            <span className="w-2 h-2 rounded-full bg-[#00F0FF] animate-pulse" />
                          </div>
                        </div>
                      )}
                      {isPending && (
                        <div className="w-4 h-4 rounded-full bg-slate-900 border border-slate-700 flex items-center justify-center text-slate-500 text-[8px]">
                          •
                        </div>
                      )}
                    </div>

                    {/* Stage Label */}
                    <span className={`text-[9.5px] font-black tracking-wider truncate max-w-full ${
                      isInProgress
                        ? 'text-[#00F0FF]'
                        : isCompleted
                        ? 'text-slate-200'
                        : 'text-slate-400'
                    }`}>
                      {stage.label}
                    </span>

                    {/* Status Badge */}
                    <div className="mt-1">
                      {isCompleted && (
                        <span className="text-[8px] text-emerald-400 font-bold block">
                          ✓ Completed
                        </span>
                      )}
                      {isInProgress && (
                        <div className="flex flex-col items-center">
                          <span className="text-[8px] text-cyan-300 font-bold">
                            ● In Progress
                          </span>
                          <div className="w-full bg-slate-800 rounded-full h-1 mt-0.5 overflow-hidden">
                            <div
                              className="bg-[#00F0FF] h-1 rounded-full animate-pulse"
                              style={{ width: `${stage.progress || 68}%` }}
                            />
                          </div>
                        </div>
                      )}
                      {isPending && (
                        <span className="text-[8px] text-slate-500 block">
                          Pending
                        </span>
                      )}
                    </div>

                    {/* Time */}
                    <span className="text-[7.5px] text-slate-400 mt-0.5">
                      {stage.time}
                    </span>

                    {/* Bottleneck indicator */}
                    {stage.isBottleneck && (
                      <span className="absolute -top-1.5 -right-1 px-1 py-0.2 rounded bg-red-950 border border-red-500 text-[7px] font-extrabold text-red-300 shadow">
                        +45m
                      </span>
                    )}
                  </div>

                  {/* Connector Arrow */}
                  {idx < activeStagesList.length - 1 && (
                    <div className="text-slate-600 shrink-0">
                      <ChevronRight className="w-3 h-3 text-slate-600" />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      ) : (
        /* ── Mode 3: Berth-to-Departure Event Log (Section 25) ── */
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 pt-1">
          {berthToDepartureEvents.map((evt) => (
            <div
              key={evt.id}
              onClick={() => onFlyToWaypoint(evt.coords, evt.zoom, evt.pitch)}
              className={`p-2 rounded-lg border cursor-pointer transition-all flex flex-col justify-between hover:scale-105 ${
                evt.status === 'BOTTLENECK'
                  ? 'bg-red-950/40 border-red-500/60 shadow-[0_0_12px_rgba(239,68,68,0.2)]'
                  : evt.status === 'COMPLETED'
                  ? 'bg-[#0B132B] border-emerald-500/40'
                  : 'bg-[#070D1E] border-slate-800'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[8px] font-extrabold text-[#00F0FF]">
                    {evt.time}
                  </span>
                  <span className={`px-1 py-0.2 rounded text-[7.5px] font-bold ${
                    evt.status === 'BOTTLENECK'
                      ? 'bg-red-900 text-red-200'
                      : evt.status === 'COMPLETED'
                      ? 'bg-emerald-950 text-emerald-300'
                      : 'bg-slate-900 text-slate-400'
                  }`}>
                    {evt.status === 'COMPLETED' ? '✓' : evt.status === 'BOTTLENECK' ? '!' : '...'}
                  </span>
                </div>
                <h6 className="text-[9.5px] font-extrabold text-white leading-tight mb-1">
                  {evt.label}
                </h6>
                <p className="text-[8px] text-slate-400 line-clamp-2">
                  {evt.detail}
                </p>
              </div>
              <div className="text-[7.5px] text-cyan-400 font-bold mt-1 pt-1 border-t border-slate-800 flex items-center gap-0.5">
                <Compass className="w-2.5 h-2.5" />
                <span>Fly 3D</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
