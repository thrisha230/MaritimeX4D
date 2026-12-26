import React, { useState, useMemo } from 'react';
import {
  Navigation, Clock, Fuel, ShieldCheck, Eye,
  Activity, Award, CheckCircle2, ArrowUpDown, DollarSign
} from 'lucide-react';

export default function AlternativePortsTable({
  alternatives = [],
  activeRouteId,
  onViewRoute,
  onOpenSimulation
}) {
  const [sortField, setSortField] = useState('rank');
  const [sortAsc, setSortAsc] = useState(true);

  // Section 27 exact 4 rows: GALLE, HAMBANTOTA, TRINCOMALEE, MALE
  const defaultPortRows = [
    {
      id: 'LKGAQ',
      rank: 1,
      port: 'GALLE',
      fullName: 'Port of Galle (LK GAQ)',
      country: 'Sri Lanka',
      distanceChange: '+52 NM',
      distanceNum: 52,
      etaChange: '+1h 45m',
      delayReduction: '-1h 05m',
      delayReductionNum: 65,
      fuelImpact: '+12 MT',
      costImpact: '+$8,420',
      costNum: 8420,
      congestion: 'LOW',
      reliability: '4.6 / 5',
      reliabilityNum: 4.6,
      isRecommended: true,
      coordinates: [80.217, 6.033],
      route_waypoints: [
        [92.450, 6.214],
        [88.000, 6.200],
        [84.000, 6.100],
        [81.200, 5.950],
        [80.217, 6.033]
      ]
    },
    {
      id: 'LKHRI',
      rank: 2,
      port: 'HAMBANTOTA',
      fullName: 'Hambantota International Port (LK HRI)',
      country: 'Sri Lanka',
      distanceChange: '+118 NM',
      distanceNum: 118,
      etaChange: '+2h 30m',
      delayReduction: '-40m',
      delayReductionNum: 40,
      fuelImpact: '+26 MT',
      costImpact: '+$12,760',
      costNum: 12760,
      congestion: 'LOW',
      reliability: '4.4 / 5',
      reliabilityNum: 4.4,
      isRecommended: false,
      coordinates: [81.117, 6.117],
      route_waypoints: [
        [92.450, 6.214],
        [88.000, 6.150],
        [84.000, 6.050],
        [81.117, 6.117]
      ]
    },
    {
      id: 'LKTRR',
      rank: 3,
      port: 'TRINCOMALEE',
      fullName: 'Port of Trincomalee (LK TRR)',
      country: 'Sri Lanka',
      distanceChange: '+142 NM',
      distanceNum: 142,
      etaChange: '+3h 15m',
      delayReduction: '-25m',
      delayReductionNum: 25,
      fuelImpact: '+32 MT',
      costImpact: '+$15,800',
      costNum: 15800,
      congestion: 'VERY LOW',
      reliability: '4.2 / 5',
      reliabilityNum: 4.2,
      isRecommended: false,
      coordinates: [81.233, 8.567],
      route_waypoints: [
        [92.450, 6.214],
        [88.000, 6.800],
        [84.000, 7.800],
        [81.233, 8.567]
      ]
    },
    {
      id: 'MLE',
      rank: 4,
      port: 'MALE',
      fullName: 'Port of Male (MV MLE)',
      country: 'Maldives',
      distanceChange: '+235 NM',
      distanceNum: 235,
      etaChange: '+5h 20m',
      delayReduction: '+15m (Delay)',
      delayReductionNum: -15,
      fuelImpact: '+48 MT',
      costImpact: '+$24,100',
      costNum: 24100,
      congestion: 'MEDIUM',
      reliability: '3.9 / 5',
      reliabilityNum: 3.9,
      isRecommended: false,
      coordinates: [73.513, 4.175],
      route_waypoints: [
        [92.450, 6.214],
        [84.000, 5.000],
        [78.000, 4.500],
        [73.513, 4.175]
      ]
    }
  ];

  // Sorting logic
  const sortedRows = useMemo(() => {
    return [...defaultPortRows].sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];
      if (typeof valA === 'string') {
        return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortAsc ? valA - valB : valB - valA;
    });
  }, [sortField, sortAsc]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortAsc(prev => !prev);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  return (
    <div className="bg-[#070D1E]/95 backdrop-blur-xl border border-slate-700/80 rounded-xl p-3.5 shadow-2xl text-slate-100 flex flex-col gap-3 select-none w-full">
      {/* ── Title & Ranking Subtitle ── */}
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
        <div className="flex items-center gap-2">
          <Navigation className="w-4 h-4 text-[#00F0FF]" />
          <h3 className="text-xs font-black uppercase tracking-wider font-mono text-white">
            ALTERNATIVE PORT COMPARISON TABLE
          </h3>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-mono">
          <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-bold flex items-center gap-1">
            <Award className="w-3 h-3 text-emerald-400" />
            <span>RECOMMENDED: GALLE (RANK 1)</span>
          </span>
        </div>
      </div>

      {/* ── Table with exact Section 27 Columns ── */}
      <div className="overflow-x-auto custom-scrollbar">
        <table className="w-full text-left text-xs font-mono">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400 text-[10px] uppercase bg-[#0B132B]">
              <th className="py-2.5 px-3 cursor-pointer hover:text-white" onClick={() => handleSort('rank')}>
                <div className="flex items-center gap-1">
                  <span>PORT</span>
                  <ArrowUpDown className="w-2.5 h-2.5" />
                </div>
              </th>
              <th className="py-2.5 px-2 cursor-pointer hover:text-white" onClick={() => handleSort('distanceNum')}>
                <div className="flex items-center gap-1">
                  <span>DISTANCE CHANGE</span>
                  <ArrowUpDown className="w-2.5 h-2.5" />
                </div>
              </th>
              <th className="py-2.5 px-2 cursor-pointer hover:text-white" onClick={() => handleSort('etaChange')}>
                <div className="flex items-center gap-1">
                  <span>ETA CHANGE</span>
                  <ArrowUpDown className="w-2.5 h-2.5" />
                </div>
              </th>
              <th className="py-2.5 px-2 cursor-pointer hover:text-white" onClick={() => handleSort('delayReductionNum')}>
                <div className="flex items-center gap-1">
                  <span>DELAY REDUCTION</span>
                  <ArrowUpDown className="w-2.5 h-2.5" />
                </div>
              </th>
              <th className="py-2.5 px-2 cursor-pointer hover:text-white" onClick={() => handleSort('fuelImpact')}>
                <div className="flex items-center gap-1">
                  <span>FUEL IMPACT</span>
                  <ArrowUpDown className="w-2.5 h-2.5" />
                </div>
              </th>
              <th className="py-2.5 px-2 cursor-pointer hover:text-white" onClick={() => handleSort('costNum')}>
                <div className="flex items-center gap-1">
                  <span>COST IMPACT</span>
                  <ArrowUpDown className="w-2.5 h-2.5" />
                </div>
              </th>
              <th className="py-2.5 px-2 cursor-pointer hover:text-white" onClick={() => handleSort('congestion')}>
                <div className="flex items-center gap-1">
                  <span>CONGESTION</span>
                  <ArrowUpDown className="w-2.5 h-2.5" />
                </div>
              </th>
              <th className="py-2.5 px-2 cursor-pointer hover:text-white" onClick={() => handleSort('reliabilityNum')}>
                <div className="flex items-center gap-1">
                  <span>RELIABILITY</span>
                  <ArrowUpDown className="w-2.5 h-2.5" />
                </div>
              </th>
              <th className="py-2.5 px-3 text-right">ACTIONS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {sortedRows.map((row) => {
              const isSelected = activeRouteId === row.id;
              const isRec = row.isRecommended;

              return (
                <tr
                  key={row.id}
                  className={`transition-colors ${
                    isRec
                      ? 'bg-emerald-950/30 border-l-4 border-l-emerald-400 hover:bg-emerald-950/40'
                      : isSelected
                      ? 'bg-cyan-950/30 border-l-4 border-l-cyan-400 hover:bg-cyan-950/40'
                      : 'hover:bg-slate-800/40'
                  }`}
                >
                  {/* PORT */}
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2">
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                        isRec ? 'bg-emerald-500 text-slate-950 font-black' : 'bg-slate-800 text-slate-300'
                      }`}>
                        {row.rank}
                      </span>
                      <div>
                        <div className="font-extrabold text-white text-sm tracking-wide flex items-center gap-1.5">
                          <span>{row.port}</span>
                          {isRec && (
                            <span className="px-1.5 py-0.2 rounded text-[8px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                              RECOMMENDED
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400">{row.fullName}</div>
                      </div>
                    </div>
                  </td>

                  {/* DISTANCE CHANGE */}
                  <td className="py-3 px-2 text-slate-200 font-bold">
                    {row.distanceChange}
                  </td>

                  {/* ETA CHANGE */}
                  <td className="py-3 px-2 text-cyan-300 font-semibold">
                    {row.etaChange}
                  </td>

                  {/* DELAY REDUCTION */}
                  <td className="py-3 px-2">
                    <span className={`font-black text-sm ${
                      row.delayReductionNum > 0 ? 'text-emerald-400' : 'text-red-400'
                    }`}>
                      {row.delayReduction}
                    </span>
                  </td>

                  {/* FUEL IMPACT */}
                  <td className="py-3 px-2 text-amber-300">
                    {row.fuelImpact}
                  </td>

                  {/* COST IMPACT */}
                  <td className="py-3 px-2 text-amber-300 font-semibold">
                    {row.costImpact}
                  </td>

                  {/* CONGESTION */}
                  <td className="py-3 px-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      row.congestion.includes('LOW')
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                    }`}>
                      {row.congestion}
                    </span>
                  </td>

                  {/* RELIABILITY */}
                  <td className="py-3 px-2 text-cyan-400 font-bold">
                    ★ {row.reliability}
                  </td>

                  {/* ACTIONS */}
                  <td className="py-3 px-3 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => onViewRoute && onViewRoute(row)}
                        className={`py-1 px-2 rounded text-[10px] font-bold border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-cyan-500/20 text-[#00F0FF] border-[#00F0FF]'
                            : 'bg-slate-800 text-slate-300 border-slate-700 hover:border-cyan-400 hover:text-white'
                        }`}
                      >
                        <Eye className="w-3 h-3 inline mr-1" />
                        <span>{isSelected ? 'ACTIVE' : 'VIEW ROUTE'}</span>
                      </button>

                      <button
                        onClick={() => onOpenSimulation && onOpenSimulation(row)}
                        className="py-1 px-2.5 rounded text-[10px] font-extrabold bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-slate-950 transition-all cursor-pointer shadow-sm"
                      >
                        SIMULATE
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
