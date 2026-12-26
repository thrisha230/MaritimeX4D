import React, { useState } from 'react';
import { Activity, Clock, Box, ShieldAlert, Sparkles, TrendingUp, AlertTriangle, CheckCircle2, ChevronRight, Gauge } from 'lucide-react';

export default function CargoOperationPanel({
  cargoData = null,
  onAllocateCrane = () => {},
  className = ''
}) {
  const defaultCargo = {
    currentStage: 'CARGO OPERATIONS',
    progress: 68,
    started: '09:20 UTC',
    expectedCompletion: '15:30 UTC',
    timeRemaining: '2h 10m',
    totalContainers: 1840,
    loadedContainers: 1120,
    remainingContainers: 720,
    loadingProgress: 61,
    cranesActive: 4,
    cranesAvailable: 5,
    avgCraneRate: 28,
    targetCraneRate: 32,
    cranes: [
      { id: 'CRANE-01', name: 'CRANE 01', rate: 28, status: 'Active', target: 32, underperforming: false, operator: 'Gang A1' },
      { id: 'CRANE-02', name: 'CRANE 02', rate: 31, status: 'Active', target: 32, underperforming: false, operator: 'Gang B2' },
      { id: 'CRANE-03', name: 'CRANE 03', rate: 24, status: 'Active', target: 32, underperforming: true, operator: 'Gang C1 (Mechanical Check)' },
      { id: 'CRANE-04', name: 'CRANE 04', rate: 30, status: 'Active', target: 32, underperforming: false, operator: 'Gang D3' },
      { id: 'CRANE-05', name: 'CRANE 05', rate: 0, status: 'AVAILABLE', target: 32, underperforming: false, operator: 'Standby / Ready' }
    ]
  };

  const data = cargoData || defaultCargo;

  return (
    <div className={`bg-[#070D1E]/95 backdrop-blur-md border border-[#1E293B] rounded-xl p-3.5 shadow-2xl font-mono text-xs select-none ${className}`}>
      {/* Top Header */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2 mb-3">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#00F0FF]" />
          <span className="font-extrabold text-white text-[11.5px] tracking-wider uppercase">
            LIVE CARGO OPERATION TELEMETRY
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/50 text-emerald-400 text-[9px] font-bold">
            ● LIVE PORT
          </span>
          <span className="text-slate-500 text-[9px]">SAGT / CICT Terminal</span>
        </div>
      </div>

      {/* Stage & Progress Banner */}
      <div className="bg-[#0B132B] border border-[#1E293B] rounded-lg p-3 mb-3">
        <div className="flex items-center justify-between mb-1.5">
          <div>
            <span className="text-[8.5px] text-slate-400 uppercase tracking-wider block font-semibold">
              CURRENT STAGE
            </span>
            <span className="text-white font-extrabold text-sm flex items-center gap-2">
              {data.currentStage}
              <span className="px-1.5 py-0.2 rounded bg-cyan-950 border border-cyan-500/40 text-[#00F0FF] text-[8.5px]">
                DISCHARGING / LOADING
              </span>
            </span>
          </div>
          <div className="text-right">
            <span className="text-[8.5px] text-slate-400 uppercase tracking-wider block font-semibold">
              PROGRESS
            </span>
            <span className="text-[#00F0FF] font-extrabold text-lg">
              {data.progress}%
            </span>
          </div>
        </div>

        {/* Dynamic Progress Bar */}
        <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-700/60 mb-2">
          <div
            className="bg-gradient-to-r from-cyan-500 via-[#00F0FF] to-emerald-400 h-2 rounded-full transition-all duration-500 shadow-[0_0_10px_rgba(0,240,255,0.5)]"
            style={{ width: `${data.progress}%` }}
          />
        </div>

        {/* Time breakdown row */}
        <div className="grid grid-cols-3 gap-2 text-[9.5px] pt-1 border-t border-[#1E293B]/60 text-slate-300">
          <div>
            <span className="text-slate-500 block text-[8px]">STARTED</span>
            <span className="font-bold">{data.started}</span>
          </div>
          <div>
            <span className="text-slate-500 block text-[8px]">EXP COMPLETION</span>
            <span className="font-bold text-slate-200">{data.expectedCompletion}</span>
          </div>
          <div>
            <span className="text-slate-500 block text-[8px]">TIME REMAINING</span>
            <span className="font-bold text-amber-400">{data.timeRemaining}</span>
          </div>
        </div>
      </div>

      {/* TEU Container Inventory Metrics */}
      <div className="grid grid-cols-4 gap-2 mb-3">
        <div className="bg-[#0B132B]/70 border border-[#1E293B] rounded-lg p-2 text-center">
          <span className="text-[8px] text-slate-400 block uppercase font-semibold">TOTAL TEU</span>
          <span className="text-sm font-extrabold text-white">{data.totalContainers.toLocaleString()}</span>
        </div>
        <div className="bg-[#0B132B]/70 border border-emerald-500/20 rounded-lg p-2 text-center">
          <span className="text-[8px] text-emerald-400 block uppercase font-semibold">LOADED</span>
          <span className="text-sm font-extrabold text-emerald-300">{data.loadedContainers.toLocaleString()}</span>
        </div>
        <div className="bg-[#0B132B]/70 border border-amber-500/20 rounded-lg p-2 text-center">
          <span className="text-[8px] text-amber-400 block uppercase font-semibold">REMAINING</span>
          <span className="text-sm font-extrabold text-amber-300">{data.remainingContainers.toLocaleString()}</span>
        </div>
        <div className="bg-[#0B132B]/70 border border-cyan-500/20 rounded-lg p-2 text-center">
          <span className="text-[8px] text-cyan-400 block uppercase font-semibold">LOAD RATE</span>
          <span className="text-sm font-extrabold text-[#00F0FF]">{data.loadingProgress}%</span>
        </div>
      </div>

      {/* Crane Productivity Rate Target */}
      <div className="bg-[#0B132B] border border-[#1E293B] rounded-lg p-2.5 mb-3 flex items-center justify-between">
        <div>
          <span className="text-[8px] text-slate-400 uppercase font-semibold block">
            AVERAGE CRANE PRODUCTIVITY
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-base font-extrabold text-amber-400">
              {data.avgCraneRate} moves/hour
            </span>
            <span className="text-[9px] text-slate-400">
              (Target: <strong className="text-emerald-400">{data.targetCraneRate} moves/h</strong>)
            </span>
          </div>
        </div>
        <div className="text-right">
          <span className="text-[8px] text-slate-400 uppercase font-semibold block">
            ACTIVE CRANES
          </span>
          <span className="text-sm font-extrabold text-white">
            {data.cranesActive} of {data.cranesAvailable}
          </span>
        </div>
      </div>

      {/* Crane Performance Sub-list */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[9px] font-bold text-slate-400 px-1">
          <span>CRANE PERFORMANCE</span>
          <span>STATUS / RATE</span>
        </div>

        {data.cranes.map((crane) => (
          <div
            key={crane.id}
            className={`p-2 rounded-lg border flex items-center justify-between text-[10px] transition-all ${
              crane.status === 'AVAILABLE'
                ? 'bg-emerald-950/20 border-emerald-500/40 hover:border-emerald-400'
                : crane.underperforming
                ? 'bg-red-950/30 border-red-500/50 hover:border-red-400'
                : 'bg-[#0B132B]/80 border-[#1E293B] hover:border-slate-600'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${
                crane.status === 'AVAILABLE'
                  ? 'bg-emerald-400'
                  : crane.underperforming
                  ? 'bg-red-400 animate-pulse'
                  : 'bg-cyan-400'
              }`} />
              <div>
                <span className="font-extrabold text-white block">{crane.name}</span>
                <span className="text-[8px] text-slate-500">{crane.operator}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {crane.status === 'AVAILABLE' ? (
                <button
                  onClick={() => onAllocateCrane(crane)}
                  className="px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border border-emerald-500/40 text-[8.5px] font-bold transition-all"
                >
                  + ALLOCATE CRANE 5
                </button>
              ) : (
                <div className="text-right">
                  <span className={`font-extrabold text-xs block ${
                    crane.underperforming ? 'text-red-400' : 'text-slate-200'
                  }`}>
                    {crane.rate} moves/h
                  </span>
                  {crane.underperforming && (
                    <span className="text-[7.5px] text-red-400 font-bold">
                      Below Target (-8)
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
