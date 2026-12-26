/**
 * VesselTrackingPanel — Real-time vessel list with selection, telemetry & AIS data
 * Used as the left panel across pages 4-11
 */
import React, { useState } from 'react';
import {
  Ship, Navigation, Gauge, Clock, MapPin, Wifi, WifiOff,
  ChevronDown, ChevronUp, AlertTriangle, CheckCircle2,
  Anchor, ArrowUp, Activity
} from 'lucide-react';

// Rich demo vessel fleet
const FLEET = [
  {
    id: 'V001', name: 'MSC LONDON',          flag: '🇬🇧', type: 'Container',
    imo: '9781234', mmsi: '235092000', callSign: 'GBML3',
    lat: 6.942,   lon: 79.842,  speed: 0.0,   course: 350,  heading: 350,
    destination: 'COLOMBO', eta: '10:45 UTC', status: 'BERTHED',
    draught: '13.2m', length: '366m', beam: '48.4m', gt: 153093,
    cargoType: 'Container', containers: 14000,
    riskLevel: 'LOW', aisAge: 2, berth: 'B103 CICT',
    color: '#00F0FF',
  },
  {
    id: 'V003', name: 'CMA CGM MARCO POLO',  flag: '🇫🇷', type: 'Container',
    imo: '9454436', mmsi: '228032900', callSign: 'FNBV',
    lat: 6.945,   lon: 79.845,  speed: 0.0,   course: 340,  heading: 340,
    destination: 'COLOMBO', eta: '11:20 UTC', status: 'DISCHARGING',
    draught: '14.0m', length: '396m', beam: '53.6m', gt: 187000,
    cargoType: 'Container', containers: 16000,
    riskLevel: 'MEDIUM', aisAge: 5, berth: 'B102 JCT',
    color: '#F59E0B',
  },
  {
    id: 'V011', name: 'COSCO GALAXY',         flag: '🇨🇳', type: 'Container',
    imo: '9795646', mmsi: '477218600', callSign: 'VRDH3',
    lat: 6.949,   lon: 79.848,  speed: 0.0,   course: 330,  heading: 330,
    destination: 'COLOMBO', eta: '12:00 UTC', status: 'LOADING',
    draught: '12.8m', length: '355m', beam: '48.2m', gt: 141000,
    cargoType: 'Container', containers: 13000,
    riskLevel: 'LOW', aisAge: 3, berth: 'B101 JCT',
    color: '#06D6A0',
  },
  {
    id: 'V002', name: 'MAERSK HOUSTON',       flag: '🇩🇰', type: 'Container',
    imo: '9303575', mmsi: '311028500', callSign: 'V7JN9',
    lat: 5.5,     lon: 82.3,   speed: 12.8,  course: 95,   heading: 94,
    destination: 'COLOMBO', eta: '16:30 UTC', status: 'UNDERWAY',
    draught: '12.1m', length: '347m', beam: '42.8m', gt: 110000,
    cargoType: 'Container', containers: 10500,
    riskLevel: 'HIGH', aisAge: 8, berth: null,
    color: '#EF4444',
  },
  {
    id: 'V004', name: 'EVER GIVEN',            flag: '🇵🇦', type: 'Container',
    imo: '9811000', mmsi: '353136000', callSign: 'H3RC',
    lat: 6.800,   lon: 80.100, speed: 4.2,   course: 185,  heading: 183,
    destination: 'COLOMBO', eta: '18:45 UTC', status: 'APPROACHING',
    draught: '15.5m', length: '400m', beam: '58.8m', gt: 218000,
    cargoType: 'Container', containers: 20000,
    riskLevel: 'MEDIUM', aisAge: 4, berth: null,
    color: '#A855F7',
  },
  {
    id: 'V010', name: 'ONE APUS',              flag: '🇯🇵', type: 'Container',
    imo: '9806079', mmsi: '353166000', callSign: 'H9JS',
    lat: 6.940,   lon: 79.839, speed: 0.0,   course: 10,   heading: 10,
    destination: 'COLOMBO', eta: '20:00 UTC', status: 'LOADING',
    draught: '11.6m', length: '340m', beam: '45.6m', gt: 100000,
    cargoType: 'Container', containers: 9500,
    riskLevel: 'LOW', aisAge: 1, berth: 'B104 CICT',
    color: '#38BDF8',
  },
];

const STATUS_STYLE = {
  BERTHED:      { dot: 'bg-emerald-400', badge: 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40' },
  DISCHARGING:  { dot: 'bg-[#00F0FF]',   badge: 'bg-cyan-950/80 text-[#00F0FF] border-cyan-500/40' },
  LOADING:      { dot: 'bg-blue-400',    badge: 'bg-blue-950/80 text-blue-300 border-blue-500/40' },
  UNDERWAY:     { dot: 'bg-amber-400 animate-pulse', badge: 'bg-amber-950/80 text-amber-300 border-amber-500/40' },
  APPROACHING:  { dot: 'bg-purple-400 animate-pulse', badge: 'bg-purple-950/80 text-purple-300 border-purple-500/40' },
  ANCHORED:     { dot: 'bg-slate-400',   badge: 'bg-slate-900 text-slate-300 border-slate-700' },
};

const RISK_STYLE = {
  HIGH:   'text-red-400 bg-red-950/60 border-red-500/40',
  MEDIUM: 'text-amber-400 bg-amber-950/60 border-amber-500/40',
  LOW:    'text-emerald-400 bg-emerald-950/60 border-emerald-500/40',
};

export default function VesselTrackingPanel({
  fleet = FLEET,
  selectedVesselId = 'V001',
  onSelectVessel = () => {},
  highlightRiskLevel = null,  // 'HIGH'|'MEDIUM'|'LOW'|null = show all
  secondsAgo = 2,
}) {
  const [expanded, setExpanded] = useState({});
  const [filter, setFilter] = useState('ALL');

  const filtered = fleet.filter(v => {
    if (filter === 'ALL') return true;
    if (filter === 'BERTHED') return v.status === 'BERTHED' || v.status === 'LOADING' || v.status === 'DISCHARGING';
    if (filter === 'UNDERWAY') return v.status === 'UNDERWAY' || v.status === 'APPROACHING';
    if (filter === 'RISK') return v.riskLevel === 'HIGH' || v.riskLevel === 'MEDIUM';
    return true;
  });

  const sel = fleet.find(v => v.id === selectedVesselId) || fleet[0];
  const st  = STATUS_STYLE[sel.status] || STATUS_STYLE.BERTHED;

  return (
    <div className="space-y-3 text-xs">
      {/* Live AIS Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[9px] text-slate-400">
          <Wifi className="w-3 h-3 text-emerald-400" />
          <span className="text-emerald-400 font-bold">AIS LIVE</span>
          <span className="text-slate-500">·</span>
          <span>{secondsAgo}s ago</span>
          <span className="text-slate-500">·</span>
          <span className="text-white font-bold">{fleet.length} vessels</span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-1 bg-[#0B132B] p-0.5 rounded-lg border border-[#1E293B]">
        {['ALL', 'BERTHED', 'UNDERWAY', 'RISK'].map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`flex-1 py-0.5 rounded text-[8.5px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
              filter === f ? 'bg-[#00F0FF] text-slate-950' : 'text-slate-400 hover:text-white'
            }`}>
            {f}
          </button>
        ))}
      </div>

      {/* ── Selected Vessel Card ── */}
      <div className="bg-gradient-to-b from-[#0B132B] to-[#070D1E] border border-[#00F0FF]/30 rounded-xl p-3 space-y-2 shadow-[0_0_12px_rgba(0,240,255,0.08)]">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <div className={`w-2 h-2 rounded-full ${st.dot}`} />
              <span className="text-[11px] font-extrabold text-white tracking-wide">{sel.name}</span>
              <span className="text-base">{sel.flag}</span>
            </div>
            <div className="text-[8.5px] text-slate-400 mt-0.5">{sel.type} · IMO {sel.imo}</div>
          </div>
          <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded border ${st.badge}`}>{sel.status}</span>
        </div>

        {/* Position */}
        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
          <div className="bg-[#070D1E]/80 border border-[#1E293B] rounded-lg p-2">
            <div className="text-[8px] text-slate-500 uppercase font-bold">Position</div>
            <div className="text-white font-bold">{sel.lat != null ? (typeof sel.lat === 'number' ? sel.lat : parseFloat(sel.lat) || 0).toFixed(3) : '0.000'}°N</div>
            <div className="text-slate-300">{sel.lon != null ? (typeof sel.lon === 'number' ? sel.lon : parseFloat(sel.lon) || 0).toFixed(3) : '0.000'}°E</div>
          </div>
          <div className="bg-[#070D1E]/80 border border-[#1E293B] rounded-lg p-2">
            <div className="text-[8px] text-slate-500 uppercase font-bold">Speed / Course</div>
            <div className="text-white font-bold">{sel.speed ?? 14.0} kn</div>
            <div className="text-slate-300">{sel.course ?? 0}° · HDG {sel.heading ?? 0}°</div>
          </div>
          <div className="bg-[#070D1E]/80 border border-[#1E293B] rounded-lg p-2">
            <div className="text-[8px] text-slate-500 uppercase font-bold">Destination</div>
            <div className="text-white font-bold truncate">{sel.destination || 'N/A'}</div>
            <div className="text-slate-400">{sel.eta || '--:--'}</div>
          </div>
          <div className="bg-[#070D1E]/80 border border-[#1E293B] rounded-lg p-2">
            <div className="text-[8px] text-slate-500 uppercase font-bold">Risk Level</div>
            <div className={`font-extrabold text-[11px] ${sel.riskLevel === 'HIGH' ? 'text-red-400' : sel.riskLevel === 'MEDIUM' ? 'text-amber-400' : 'text-emerald-400'}`}>{sel.riskLevel || 'LOW'}</div>
            <div className="text-slate-400">AIS: {sel.aisAge ?? 3}s ago</div>
          </div>
        </div>

        {/* Vessel Specs */}
        <div className="border-t border-[#1E293B] pt-2 grid grid-cols-2 gap-1 text-[9.5px]">
          {[
            ['MMSI',    sel.mmsi || 'N/A'],
            ['Call',    sel.callSign || 'N/A'],
            ['Length',  sel.length ? `${sel.length}m` : '399m'],
            ['Beam',    sel.beam ? `${sel.beam}m` : '54m'],
            ['Draught', sel.draught ? `${sel.draught}m` : '14.5m'],
            ['GT',      sel.gt != null ? (typeof sel.gt === 'number' ? sel.gt.toLocaleString() : sel.gt) : '198,000'],
          ].map(([label, val]) => (
            <div key={label} className="flex justify-between">
              <span className="text-slate-500">{label}</span>
              <span className="text-slate-200 font-bold">{val}</span>
            </div>
          ))}
          {sel.berth && (
            <div className="col-span-2 flex justify-between border-t border-[#1E293B] pt-1 mt-0.5">
              <span className="text-slate-500">Berth</span>
              <span className="text-[#00F0FF] font-bold">{sel.berth}</span>
            </div>
          )}
        </div>
      </div>

      {/* ── Fleet List ── */}
      <div className="text-[9px] text-slate-500 uppercase font-bold flex items-center justify-between">
        <span>FLEET ({filtered.length})</span>
        <span className="text-slate-600">{fleet.filter(v => v.riskLevel === 'HIGH').length} HIGH RISK</span>
      </div>

      <div className="space-y-1.5">
        {filtered.map(v => {
          const s = STATUS_STYLE[v.status] || STATUS_STYLE.BERTHED;
          const isSelected = v.id === selectedVesselId;
          return (
            <div
              key={v.id}
              onClick={() => onSelectVessel(v)}
              className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                isSelected
                  ? 'border-[#00F0FF]/50 bg-cyan-950/25 shadow-[0_0_8px_rgba(0,240,255,0.1)]'
                  : 'border-[#1E293B] bg-[#0B132B]/40 hover:border-slate-600 hover:bg-[#0B132B]/80'
              }`}
            >
              {/* Status dot */}
              <div className="relative shrink-0">
                <Ship className="w-5 h-5 text-slate-400" />
                <div className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full border border-[#070D1E] ${s.dot}`} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold text-white truncate">{v.name}</span>
                  <span className="text-base ml-1">{v.flag}</span>
                </div>
                <div className="flex items-center gap-2 text-[8.5px] text-slate-400 mt-0.5">
                  <span>{v.speed} kn</span>
                  <span>·</span>
                  <span className={s.badge.split(' ')[1]}>{v.status}</span>
                  {v.riskLevel === 'HIGH' && <span className="text-red-400 font-bold">⚠ HIGH</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export { FLEET };
