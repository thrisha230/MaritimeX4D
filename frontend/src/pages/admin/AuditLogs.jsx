import React, { useState } from 'react';
import { ShieldCheck, ShieldAlert, User, Clock, Filter, FileText, CheckCircle2, XCircle } from 'lucide-react';

export default function AuditLogs() {
  const [filterResult, setFilterResult] = useState('ALL');

  const logs = [
    {
      id: 'AUD-001',
      user: 'Captain Reynolds',
      role: 'Captain',
      vessel: 'MSC LONDON',
      action: 'START_MOVEMENT',
      prev: 'IDLE',
      next: 'MOVING',
      result: 'AUTHORIZED',
      time: '2026-09-02 12:45:10 UTC',
      ip: '192.168.1.104',
      details: 'Transit initiated along Singapore -> Chennai corridor.'
    },
    {
      id: 'AUD-002',
      user: 'Analyst Patel',
      role: 'Analyst',
      vessel: 'MSC LONDON',
      action: 'STOP_SIMULATION',
      prev: 'MOVING',
      next: 'MOVING',
      result: 'DENIED',
      time: '2026-09-02 12:30:15 UTC',
      ip: '192.168.1.189',
      details: 'ACCESS DENIED: Role \'Analyst\' lacks vessel.control permission.'
    },
    {
      id: 'AUD-003',
      user: 'Logistics Manager',
      role: 'Logistics Manager',
      vessel: 'OOCL HONG KONG',
      action: 'SPEED_UP (+2.0 kn)',
      prev: '10.6 kn',
      next: '12.6 kn',
      result: 'AUTHORIZED',
      time: '2026-09-02 12:15:22 UTC',
      ip: '10.0.4.15',
      details: 'Adjusted transit speed to mitigate Port Jebel Ali congestion delay.'
    },
    {
      id: 'AUD-004',
      user: 'Logistics Manager',
      role: 'Logistics Manager',
      vessel: 'MSC LONDON',
      action: 'APPROVE_DECISION',
      prev: 'PENDING_APPROVAL',
      next: 'APPROVED',
      result: 'AUTHORIZED',
      time: '2026-09-02 11:50:00 UTC',
      ip: '10.0.4.15',
      details: 'Approved Route C storm bypass optimization for DEC-2026-09-02-0012.'
    },
    {
      id: 'AUD-005',
      user: 'Viewer Guest',
      role: 'Viewer',
      vessel: 'EVER GIVEN',
      action: 'SET_ROUTE',
      prev: 'Route A',
      next: 'Route A',
      result: 'DENIED',
      time: '2026-09-02 11:20:45 UTC',
      ip: '172.16.8.2',
      details: 'ACCESS DENIED: Role \'Viewer\' is strictly read-only.'
    }
  ];

  const filteredLogs = filterResult === 'ALL'
    ? logs
    : logs.filter(l => l.result === filterResult);

  return (
    <div className="p-5 space-y-5 page-enter min-h-screen font-sans">
      
      {/* Header */}
      <div className="glass-panel-glow rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 font-mono">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-maritime-card border border-maritime-accent/40 flex items-center justify-center text-maritime-accent text-xl glow-cyan">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] text-maritime-accent tracking-widest uppercase">AUDIT & COMPLIANCE</span>
            <h1 className="text-base font-bold text-white uppercase tracking-wider">
              OPERATIONAL AUDIT TRAIL & RBAC EVENT TIMELINE
            </h1>
            <p className="text-xs text-slate-400">Immutable forensic record of all vessel movements, decisions, and security enforcements</p>
          </div>
        </div>

        {/* Filter */}
        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="text-slate-400">Filter:</span>
          {['ALL', 'AUTHORIZED', 'DENIED'].map((f) => (
            <button
              key={f}
              onClick={() => setFilterResult(f)}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                filterResult === f
                  ? f === 'DENIED' ? 'bg-red-500 text-white shadow-lg glow-red' : 'bg-maritime-accent text-maritime-dark shadow-lg glow-cyan'
                  : 'bg-maritime-card text-slate-400 hover:text-white border border-maritime-border'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Main Audit Table */}
      <div className="glass-panel p-4 rounded-xl font-mono text-xs overflow-x-auto custom-scrollbar">
        <table className="data-table">
          <thead>
            <tr>
              {['TIMESTAMP', 'USER / OPERATOR', 'ROLE', 'TARGET VESSEL', 'ACTION', 'STATUS RESULT', 'DETAILS', 'IP ADDRESS'].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filteredLogs.map((log) => {
              const isDenied = log.result === 'DENIED';
              return (
                <tr key={log.id} className={isDenied ? 'bg-red-950/20' : ''}>
                  <td className="text-slate-400 whitespace-nowrap">{log.time}</td>
                  <td className="font-bold text-white flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-maritime-accent" />
                    {log.user}
                  </td>
                  <td className="text-slate-300 font-bold">{log.role}</td>
                  <td className="text-maritime-accent font-bold">{log.vessel}</td>
                  <td className="font-bold text-white">{log.action}</td>
                  <td>
                    <span className={`badge ${isDenied ? 'badge-critical' : 'badge-low'}`}>
                      {log.result}
                    </span>
                  </td>
                  <td className="text-slate-300 max-w-md">{log.details}</td>
                  <td className="text-slate-500">{log.ip}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
