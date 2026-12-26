import React from 'react';
import { Shield, ShieldAlert, ShieldCheck, Clock, User, X, FileText, CheckCircle2 } from 'lucide-react';

export default function AuditLogDrawer({ isOpen, onClose, auditLogs = [] }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-xl h-full bg-[#0B132B] border-l border-maritime-border shadow-2xl p-6 flex flex-col font-mono text-slate-100">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-maritime-border pb-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-maritime-card border border-maritime-accent/40 text-maritime-accent">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-maritime-accent tracking-widest uppercase">RBAC SECURITY & COMPLIANCE</span>
              <h2 className="text-lg font-bold text-white">OPERATIONAL AUDIT TRAIL</h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-maritime-card rounded-lg text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Audit Log Entries List */}
        <div className="flex-1 overflow-y-auto space-y-3 custom-scrollbar pr-1">
          {auditLogs.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-xs">
              No audit events recorded yet.
            </div>
          ) : (
            auditLogs.map((log) => {
              const isDenied = log.authorization_result === 'DENIED';
              return (
                <div
                  key={log.id}
                  className={`p-3.5 rounded-xl border text-xs space-y-2 transition-all ${
                    isDenied
                      ? 'bg-red-950/30 border-red-500/40 glow-red'
                      : 'bg-maritime-card border-maritime-border hover:border-maritime-accent/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">{log.action}</span>
                      {log.vessel_name && (
                        <span className="px-2 py-0.5 rounded bg-maritime-darker text-maritime-accent text-[10px] border border-maritime-accent/20">
                          {log.vessel_name}
                        </span>
                      )}
                    </div>
                    <span className={`badge ${isDenied ? 'badge-critical' : 'badge-low'}`}>
                      {isDenied ? 'DENIED' : 'AUTHORIZED'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400">
                    <div className="flex items-center gap-1.5">
                      <User className="w-3 h-3 text-maritime-accent" />
                      <span>Operator:</span> <strong className="text-slate-200">{log.user} ({log.role})</strong>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3 h-3 text-slate-500" />
                      <span>{new Date(log.timestamp).toLocaleTimeString()} UTC</span>
                    </div>
                  </div>

                  {log.details && (
                    <p className={`text-[11px] pt-1 border-t border-maritime-border/50 ${
                      isDenied ? 'text-red-300' : 'text-slate-300'
                    }`}>
                      {log.details}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-maritime-border flex items-center justify-between text-[10px] text-slate-500">
          <span>Total Logged Events: {auditLogs.length}</span>
          <span className="text-emerald-400 font-bold">● IMMUTABLE AUDIT LOG ACTIVE</span>
        </div>
      </div>
    </div>
  );
}
