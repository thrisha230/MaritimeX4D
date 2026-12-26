import React, { useState } from 'react';
import {
  X, Anchor, Clock, Box, AlertTriangle, ShieldCheck,
  ChevronRight, Activity, ArrowUpRight, Search, Filter
} from 'lucide-react';

export default function VesselQueueModal({
  queueVessels = [],
  onClose,
  onSimulateVessel
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedType, setSelectedType] = useState('ALL');

  const defaultVessels = [
    { id: 'V01', name: 'OOCL HONG KONG', type: 'ULCV Container', draft: '16.0m', arrived: '04:50 UTC', waitTime: '7h 10m', teu: 21413, risk: 'CRITICAL', riskColor: '#EF4444' },
    { id: 'V02', name: 'EVER GIVEN', type: 'ULCV Container', draft: '15.7m', arrived: '03:30 UTC', waitTime: '8h 30m', teu: 20124, risk: 'CRITICAL', riskColor: '#EF4444' },
    { id: 'V03', name: 'MAERSK HORIZON', type: 'ULCV Container', draft: '15.2m', arrived: '05:45 UTC', waitTime: '6h 15m', teu: 18500, risk: 'HIGH', riskColor: '#F97316' },
    { id: 'V04', name: 'MSC CRISTINA', type: 'ULCV Container', draft: '14.8m', arrived: '06:20 UTC', waitTime: '5h 40m', teu: 19200, risk: 'HIGH', riskColor: '#F97316' },
    { id: 'V05', name: 'CMA CGM EIFFEL', type: 'Container Ship', draft: '14.2m', arrived: '07:10 UTC', waitTime: '4h 50m', teu: 14000, risk: 'MEDIUM', riskColor: '#F59E0B' },
    { id: 'V06', name: 'COSCO SHIPPING PLANET', type: 'Container Ship', draft: '15.5m', arrived: '08:00 UTC', waitTime: '4h 00m', teu: 19000, risk: 'MEDIUM', riskColor: '#F59E0B' },
    { id: 'V07', name: 'HAPAG LLOYD NINGBO', type: 'Feeder Container', draft: '14.0m', arrived: '08:30 UTC', waitTime: '3h 30m', teu: 13500, risk: 'LOW', riskColor: '#10B981' },
    { id: 'V08', name: 'ONE APUS', type: 'Container Ship', draft: '15.0m', arrived: '09:15 UTC', waitTime: '2h 45m', teu: 14052, risk: 'LOW', riskColor: '#10B981' },
    { id: 'V09', name: 'ZIM KINGSTON', type: 'Feeder Container', draft: '12.5m', arrived: '09:40 UTC', waitTime: '2h 20m', teu: 8400, risk: 'LOW', riskColor: '#10B981' },
    { id: 'V10', name: 'YANG MING WISH', type: 'Container Ship', draft: '14.5m', arrived: '10:05 UTC', waitTime: '1h 55m', teu: 14000, risk: 'LOW', riskColor: '#10B981' },
    { id: 'V11', name: 'HYUNDAI PRIDE', type: 'Container Ship', draft: '14.2m', arrived: '10:30 UTC', waitTime: '1h 30m', teu: 13100, risk: 'LOW', riskColor: '#10B981' },
    { id: 'V12', name: 'WAN HAI 502', type: 'Feeder Container', draft: '11.8m', arrived: '11:00 UTC', waitTime: '1h 00m', teu: 4600, risk: 'LOW', riskColor: '#10B981' }
  ];

  const list = queueVessels.length > 0 ? queueVessels : defaultVessels;

  const filteredList = list.filter(v => {
    const matchesSearch = v.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = selectedType === 'ALL' || v.type.toLowerCase().includes(selectedType.toLowerCase());
    return matchesSearch && matchesType;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn select-none">
      <div className="bg-[#070D1E] border-2 border-red-500/40 rounded-2xl max-w-4xl w-full p-6 shadow-[0_0_50px_rgba(239,68,68,0.3)] text-slate-100 flex flex-col gap-4 relative max-h-[85vh] overflow-hidden">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* ── Header ── */}
        <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
          <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 animate-pulse">
            <Anchor className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-red-950 text-red-400 border border-red-800/60">
                24 VESSELS QUEUED
              </span>
              <span className="text-xs font-mono text-slate-400">
                Outer Deepwater Anchorage • UN/LOCODE: LKCMB
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-white tracking-wide mt-0.5 font-mono">
              OUTER ANCHORAGE QUEUE INSPECTION
            </h2>
          </div>
        </div>

        {/* ── Search & Filter Controls ── */}
        <div className="flex items-center justify-between gap-3 font-mono text-xs">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search vessel by name or IMO..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-[#0B132B] border border-slate-700 rounded-lg text-white text-xs outline-none focus:border-cyan-400"
            />
          </div>

          <div className="flex items-center gap-1">
            {['ALL', 'ULCV', 'Container', 'Feeder'].map(t => (
              <button
                key={t}
                onClick={() => setSelectedType(t)}
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all cursor-pointer border ${
                  selectedType === t
                    ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                    : 'bg-[#0B132B] text-slate-300 border-slate-700 hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* ── Vessels Table ── */}
        <div className="flex-1 overflow-y-auto custom-scrollbar border border-slate-800 rounded-xl bg-[#0B132B]/50 font-mono text-xs">
          <table className="w-full text-left">
            <thead className="sticky top-0 bg-[#0B132B] border-b border-slate-800 text-slate-400 text-[10px] uppercase">
              <tr>
                <th className="py-2.5 px-3">VESSEL</th>
                <th className="py-2.5 px-2">TYPE</th>
                <th className="py-2.5 px-2">DRAFT</th>
                <th className="py-2.5 px-2">ARRIVED</th>
                <th className="py-2.5 px-2">WAIT TIME</th>
                <th className="py-2.5 px-2">CARGO TEU</th>
                <th className="py-2.5 px-2">DEMURRAGE RISK</th>
                <th className="py-2.5 px-3 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredList.map((v) => (
                <tr key={v.id} className="hover:bg-slate-800/40 transition-colors">
                  <td className="py-2.5 px-3 font-bold text-white flex items-center gap-1.5">
                    <Anchor className="w-3 h-3 text-cyan-400" />
                    <span>{v.name}</span>
                  </td>
                  <td className="py-2.5 px-2 text-slate-300">{v.type}</td>
                  <td className="py-2.5 px-2 text-cyan-300">{v.draft}</td>
                  <td className="py-2.5 px-2 text-slate-400">{v.arrived}</td>
                  <td className="py-2.5 px-2 font-extrabold text-amber-300">{v.waitTime}</td>
                  <td className="py-2.5 px-2 text-slate-200">{v.teu.toLocaleString()}</td>
                  <td className="py-2.5 px-2">
                    <span
                      className="px-2 py-0.5 rounded text-[10px] font-bold"
                      style={{
                        color: v.riskColor,
                        backgroundColor: `${v.riskColor}22`,
                        border: `1px solid ${v.riskColor}55`
                      }}
                    >
                      {v.risk}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      onClick={() => {
                        onClose();
                        if (onSimulateVessel) onSimulateVessel(v);
                      }}
                      className="py-1 px-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold rounded text-[10px] transition-all cursor-pointer shadow-sm"
                    >
                      SIMULATE DIVERSION
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* ── Footer ── */}
        <div className="flex items-center justify-between border-t border-slate-800 pt-3 text-xs font-mono text-slate-400">
          <div>
            Showing <strong>{filteredList.length}</strong> of <strong>{list.length}</strong> vessels waiting in outer anchorage
          </div>
          <button
            onClick={onClose}
            className="py-1.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold transition-colors cursor-pointer"
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
}
