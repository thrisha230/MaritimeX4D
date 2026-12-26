import React, { useState } from 'react';
import {
  X, Anchor, Ship, Clock, CheckCircle2, AlertTriangle,
  ArrowRight, Sparkles, ShieldCheck, Activity, Gauge
} from 'lucide-react';

const DEFAULT_WAITING_VESSELS = [
  {
    id: 'VESSEL-008',
    name: 'KMTC BUSAN',
    imo: '9845321',
    type: 'Container Ship',
    length: 259,
    draft: 12.2,
    teu: 4500,
    waitingTime: '6h 20m',
    arrival: '14:20 UTC',
    status: 'Roadstead Anchorage (Queue #1)',
    priority: 'HIGH PRIORITY',
    priorityColor: '#EF4444'
  },
  {
    id: 'Q1',
    name: 'EVER GIVEN',
    imo: '9811000',
    type: 'Ultra Large Container Vessel (ULCV)',
    length: 400,
    draft: 15.8,
    teu: 20124,
    waitingTime: '4h 20m',
    arrival: '14:50 UTC',
    status: 'Outer Fairway Approach (Queue #2)',
    priority: 'URGENT (ULCV)',
    priorityColor: '#F59E0B'
  },
  {
    id: 'Q2',
    name: 'MAERSK MC-KINNEY',
    imo: '9619907',
    type: 'Triple-E Container Ship',
    length: 399,
    draft: 16.0,
    teu: 18270,
    waitingTime: '3h 30m',
    arrival: '15:30 UTC',
    status: 'Anchorage Roadstead (Queue #3)',
    priority: 'NORMAL',
    priorityColor: '#38BDF8'
  },
  {
    id: 'Q3',
    name: 'HAPAG AL JASRAH',
    imo: '9736107',
    type: 'Container Ship',
    length: 368,
    draft: 14.5,
    teu: 15000,
    waitingTime: '2h 40m',
    arrival: '16:00 UTC',
    status: 'Inbound Pilot Station (Queue #4)',
    priority: 'NORMAL',
    priorityColor: '#38BDF8'
  },
  {
    id: 'Q4',
    name: 'ONE INFINITY',
    imo: '9845348',
    type: 'Container Ship',
    length: 366,
    draft: 14.0,
    teu: 14000,
    waitingTime: '1h 25m',
    arrival: '17:15 UTC',
    status: 'Traffic Separation Zone (Queue #5)',
    priority: 'NORMAL',
    priorityColor: '#10B981'
  }
];

export default function AllocationSelectionModal({
  berth,
  queueVessels = [],
  onClose,
  onConfirmAllocation
}) {
  const vesselsList = queueVessels.length > 0 ? queueVessels : DEFAULT_WAITING_VESSELS;
  const [selectedVessel, setSelectedVessel] = useState(vesselsList[0]);

  if (!berth) return null;

  const berthLabel = berth.berthLabel || berth.name || `BERTH ${berth.id?.replace('B10', '0') || '05'}`;
  const berthDraft = berth.draft_m || 16.0;
  const berthLOA = berth.length_m || 400;
  const berthCranes = berth.cranes ?? 3;

  const handleConfirm = () => {
    if (selectedVessel && onConfirmAllocation) {
      onConfirmAllocation(berth.id, selectedVessel);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn select-none">
      <div className="bg-[#070D1E] border-2 border-emerald-500/60 rounded-2xl max-w-xl w-full p-6 shadow-[0_0_60px_rgba(16,185,129,0.35)] text-slate-100 flex flex-col gap-4 relative">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.3)]">
            <Anchor className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-mono font-black text-white">
                3D BERTH ALLOCATION CONSOLE
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 uppercase">
                READY TO DOCK
              </span>
            </div>
            <div className="text-xs font-mono text-slate-400 mt-0.5">
              Target Berth: <span className="text-emerald-400 font-bold">{berthLabel}</span> · CICT / JCT Deepwater Terminal
            </div>
          </div>
        </div>

        {/* Target Berth Specs Bar */}
        <div className="bg-[#0B132B] border border-slate-800 rounded-xl p-3 grid grid-cols-3 gap-2 font-mono text-center">
          <div className="border-r border-slate-800/80">
            <div className="text-[10px] text-slate-400">MAX DRAFT</div>
            <div className="text-sm font-black text-white">{berthDraft}m</div>
          </div>
          <div className="border-r border-slate-800/80">
            <div className="text-[10px] text-slate-400">MAX LOA (LENGTH)</div>
            <div className="text-sm font-black text-white">{berthLOA}m</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">READY STS CRANES</div>
            <div className="text-sm font-black text-cyan-400">{berthCranes} Super Post-Panamax</div>
          </div>
        </div>

        {/* Queue List */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-mono font-black text-slate-300 flex items-center gap-1.5">
              <Ship className="w-3.5 h-3.5 text-cyan-400" />
              <span>SELECT WAITING VESSEL FROM ANCHORAGE QUEUE:</span>
            </span>
            <span className="text-[10px] font-mono text-slate-400">
              {vesselsList.length} Ships Waiting
            </span>
          </div>

          <div className="flex flex-col gap-2 max-h-56 overflow-y-auto pr-1">
            {vesselsList.map((v) => {
              const isSelected = selectedVessel?.id === v.id;
              const vDraft = parseFloat(v.draft || v.draught || '14.0');
              const draftCompatible = vDraft <= berthDraft;

              return (
                <div
                  key={v.id}
                  onClick={() => setSelectedVessel(v)}
                  className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                    isSelected
                      ? 'bg-cyan-950/80 border-cyan-400 ring-2 ring-cyan-400 shadow-[0_0_20px_rgba(0,240,255,0.3)]'
                      : 'bg-[#0B132B]/70 border-slate-800 hover:border-slate-700 hover:bg-[#0B132B]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                        isSelected ? 'border-cyan-400 bg-cyan-500' : 'border-slate-600'
                      }`}
                    >
                      {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-slate-950" />}
                    </div>

                    <div>
                      <div className="flex items-center gap-2 font-mono">
                        <span className="text-sm font-black text-white">{v.name}</span>
                        <span
                          className="text-[9px] px-1.5 py-0.2 rounded font-bold uppercase"
                          style={{
                            backgroundColor: `${v.priorityColor || '#38BDF8'}22`,
                            color: v.priorityColor || '#38BDF8',
                            border: `1px solid ${v.priorityColor || '#38BDF8'}66`
                          }}
                        >
                          {v.priority || 'QUEUE'}
                        </span>
                      </div>
                      <div className="text-[10.5px] font-mono text-slate-400 flex items-center gap-2 mt-0.5">
                        <span>LOA: <strong className="text-slate-200">{v.length || '300'}m</strong></span>
                        <span>•</span>
                        <span>Draft: <strong className={draftCompatible ? 'text-emerald-400' : 'text-red-400'}>{vDraft}m</strong></span>
                        <span>•</span>
                        <span>Wait: <strong className="text-amber-400">{v.waitingTime || v.waitTime || '3h'}</strong></span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right font-mono">
                    <div className="text-[10px] text-slate-400">ARRIVAL</div>
                    <div className="text-xs font-bold text-cyan-300">{v.arrival || '15:00 UTC'}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Expected Operational Impact */}
        {selectedVessel && (
          <div className="bg-emerald-950/40 border border-emerald-500/30 rounded-xl p-3 text-xs font-mono flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-300">
              <Sparkles className="w-4 h-4 text-emerald-400 animate-pulse" />
              <span>
                ALLOCATION IMPACT: Eliminates <strong className="text-white">{selectedVessel.waitingTime || '4h 20m'}</strong> anchorage delay
              </span>
            </div>
            <div className="text-emerald-400 font-black">
              +$21,000 DEMURRAGE SAVED
            </div>
          </div>
        )}

        {/* Confirm Allocation CTA */}
        <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
          <button
            onClick={onClose}
            className="w-1/3 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono font-bold transition-all cursor-pointer"
          >
            CANCEL
          </button>
          <button
            onClick={handleConfirm}
            className="w-2/3 py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 hover:from-emerald-400 hover:to-cyan-300 text-slate-950 text-xs font-mono font-black transition-all flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(16,185,129,0.5)] cursor-pointer hover:scale-[1.01]"
          >
            <CheckCircle2 className="w-4 h-4 text-slate-950" />
            <span>CONFIRM 3D BERTH ALLOCATION</span>
          </button>
        </div>
      </div>
    </div>
  );
}
