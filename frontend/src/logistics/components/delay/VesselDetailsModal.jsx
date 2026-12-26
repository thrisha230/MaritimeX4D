import React from 'react';
import {
  Ship, Anchor, Gauge, Compass, ShieldCheck,
  X, CheckCircle2, Radio, MapPin, Activity
} from 'lucide-react';

export default function VesselDetailsModal({
  isOpen = false,
  onClose = null,
  vessel = {
    name: 'MSC LONDON',
    type: 'Container Ship',
    mmsi: 235059000,
    imo: 9833297,
    callSign: '2HSS8',
    flag: 'United Kingdom',
    length: 399.9,
    beam: 61.3,
    draught: 14.5,
    grossTonnage: '193,489 GT',
    deadweight: '199,272 DWT',
    capacity: '16,652 TEU',
    engine: 'MAN B&W 11S90ME-C9.2 (69,720 kW)',
    speed: 14.2,
    course: 231.0,
    heading: 230.0,
    origin: 'Singapore (SGSIN)',
    destination: 'Chennai (INMAA)',
    intermediatePort: 'Colombo (LKCMB)',
    status: 'Underway using engine',
    aisStatus: 'LIVE',
    lastUpdate: '12 sec ago'
  }
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 select-none animate-fade-in font-mono">
      <div
        className="w-full max-w-2xl bg-[#070D1E] border border-cyan-500/50 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        style={{
          boxShadow: '0 25px 70px rgba(0, 0, 0, 0.95), 0 0 35px rgba(0, 240, 255, 0.2)'
        }}
      >
        {/* ── Header ── */}
        <div className="px-5 py-4 bg-[#0B132B] border-b border-[#1E293B] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-950/80 border border-cyan-500/50 flex items-center justify-center text-[#00F0FF]">
              <Ship className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-white tracking-wider">
                  {vessel.name}
                </h3>
                <span className="px-2 py-0.5 rounded bg-emerald-950/90 text-emerald-400 border border-emerald-500/40 text-[9px] font-bold">
                  ● {vessel.aisStatus}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                {vessel.type} • IMO {vessel.imo} • MMSI {vessel.mmsi}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ── Body ── */}
        <div className="p-5 space-y-4 text-xs">
          {/* Spec Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <div className="p-2.5 rounded-lg bg-[#0B132B] border border-[#1E293B]">
              <span className="text-[10px] text-slate-400 block">CALL SIGN</span>
              <strong className="text-white text-sm">{vessel.callSign}</strong>
            </div>

            <div className="p-2.5 rounded-lg bg-[#0B132B] border border-[#1E293B]">
              <span className="text-[10px] text-slate-400 block">LENGTH OVERALL</span>
              <strong className="text-white text-sm">{vessel.length} m</strong>
            </div>

            <div className="p-2.5 rounded-lg bg-[#0B132B] border border-[#1E293B]">
              <span className="text-[10px] text-slate-400 block">BEAM (WIDTH)</span>
              <strong className="text-white text-sm">{vessel.beam} m</strong>
            </div>

            <div className="p-2.5 rounded-lg bg-[#0B132B] border border-[#1E293B]">
              <span className="text-[10px] text-slate-400 block">MAX DRAUGHT</span>
              <strong className="text-white text-sm">{vessel.draught} m</strong>
            </div>

            <div className="p-2.5 rounded-lg bg-[#0B132B] border border-[#1E293B]">
              <span className="text-[10px] text-slate-400 block">CARGO CAPACITY</span>
              <strong className="text-white text-sm">{vessel.capacity}</strong>
            </div>

            <div className="p-2.5 rounded-lg bg-[#0B132B] border border-[#1E293B]">
              <span className="text-[10px] text-slate-400 block">DEADWEIGHT TONNAGE</span>
              <strong className="text-white text-sm">{vessel.deadweight}</strong>
            </div>
          </div>

          {/* Propulsion & Navigation */}
          <div className="p-3 bg-[#0B132B] rounded-xl border border-[#1E293B] space-y-2">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              PROPULSION & NAVIGATION TELEMETRY
            </h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-[11px]">
              <div>
                <span className="text-slate-400 block text-[9px]">SPEED</span>
                <span className="text-amber-400 font-extrabold">{vessel.speed} kn</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[9px]">HEADING</span>
                <span className="text-[#00F0FF] font-extrabold">{vessel.heading}°</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[9px]">COURSE</span>
                <span className="text-slate-200 font-bold">{vessel.course}°</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[9px]">LAST TRANSMISSION</span>
                <span className="text-emerald-400 font-bold">{vessel.lastUpdate}</span>
              </div>
            </div>
          </div>

          {/* Voyage Route */}
          <div className="p-3 bg-[#0B132B] rounded-xl border border-[#1E293B] space-y-2">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              ACTIVE VOYAGE CORRIDOR
            </h4>
            <div className="flex items-center justify-between text-xs font-bold text-slate-200">
              <span className="text-white">{vessel.origin}</span>
              <span className="text-slate-500">➔</span>
              <span className="text-amber-400">{vessel.intermediatePort}</span>
              <span className="text-slate-500">➔</span>
              <span className="text-[#00F0FF]">{vessel.destination}</span>
            </div>
          </div>
        </div>

        {/* ── Footer ── */}
        <div className="px-5 py-3 bg-[#0B132B] border-t border-[#1E293B] flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#00F0FF] hover:bg-cyan-400 text-black font-extrabold text-xs tracking-wider transition-colors shadow-lg"
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
}
