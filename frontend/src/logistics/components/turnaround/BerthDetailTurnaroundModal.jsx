import React from 'react';
import { X, Anchor, Activity, Clock, Box, ShieldCheck, ArrowRight } from 'lucide-react';

export default function BerthDetailTurnaroundModal({
  isOpen = false,
  onClose = () => {},
  berth = null
}) {
  if (!isOpen) return null;

  const b = berth || {
    id: 'B103',
    name: 'BERTH B103',
    terminal: 'Colombo International Container Terminal (CICT)',
    vessel: 'MSC LONDON',
    berthingTime: '10:45 UTC',
    expectedDeparture: '18:20 UTC',
    turnaround: '7h 35m',
    utilization: '91%',
    cranes: 4,
    maxDraft: '16.5 m',
    length: '400 m',
    bollardPull: '150 T',
    shorePower: 'Connected (Cold Ironing)',
    currentTeuLoad: '1,120 / 1,840 TEU'
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 font-mono select-none">
      <div className="bg-[#070D1E] border border-cyan-500/50 rounded-2xl w-full max-w-lg shadow-[0_0_40px_rgba(0,240,255,0.2)] overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="p-4 border-b border-[#1E293B] flex items-center justify-between bg-gradient-to-r from-cyan-950/60 to-[#070D1E]">
          <div className="flex items-center gap-2">
            <Anchor className="w-5 h-5 text-[#00F0FF]" />
            <div>
              <h3 className="font-extrabold text-white text-sm tracking-wider">
                {b.name || 'BERTH B103'} SPECIFICATIONS
              </h3>
              <span className="text-[10px] text-cyan-400">{b.terminal}</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2 text-[10.5px]">
            <div className="p-2.5 rounded-lg bg-[#0B132B] border border-[#1E293B]">
              <span className="text-[8.5px] text-slate-400 block font-semibold">CURRENT VESSEL</span>
              <span className="text-white font-extrabold">{b.vessel || 'MSC LONDON'}</span>
            </div>
            <div className="p-2.5 rounded-lg bg-[#0B132B] border border-[#1E293B]">
              <span className="text-[8.5px] text-slate-400 block font-semibold">BERTH UTILIZATION</span>
              <span className="text-red-400 font-extrabold">{b.utilization || '91%'}</span>
            </div>
            <div className="p-2.5 rounded-lg bg-[#0B132B] border border-[#1E293B]">
              <span className="text-[8.5px] text-slate-400 block font-semibold">ACTIVE STS CRANES</span>
              <span className="text-[#00F0FF] font-extrabold">{b.cranes || 4} STS Cranes</span>
            </div>
            <div className="p-2.5 rounded-lg bg-[#0B132B] border border-[#1E293B]">
              <span className="text-[8.5px] text-slate-400 block font-semibold">ESTIMATED TURNAROUND</span>
              <span className="text-emerald-400 font-extrabold">{b.turnaround || '7h 35m'}</span>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-[#0B132B] border border-[#1E293B] space-y-2 text-[10px]">
            <div className="flex justify-between text-slate-300">
              <span className="text-slate-400">Berth Length:</span>
              <span className="font-bold">{b.length || '400 m'}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span className="text-slate-400">Max Permissible Draft:</span>
              <span className="font-bold">{b.maxDraft || '16.5 m'}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span className="text-slate-400">Shore Power (Cold Ironing):</span>
              <span className="text-emerald-400 font-bold">{b.shorePower || 'Connected'}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span className="text-slate-400">Bollard Pull Capacity:</span>
              <span className="font-bold">{b.bollardPull || '150 T'}</span>
            </div>
            <div className="flex justify-between text-slate-300 pt-1 border-t border-[#1E293B]">
              <span className="text-slate-400">TEU Progress:</span>
              <span className="text-[#00F0FF] font-bold">{b.currentTeuLoad || '1,120 / 1,840 TEU'}</span>
            </div>
          </div>
        </div>

        <div className="p-3 border-t border-[#1E293B] bg-[#070D1E] flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#00F0FF] text-slate-950 font-bold text-xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
