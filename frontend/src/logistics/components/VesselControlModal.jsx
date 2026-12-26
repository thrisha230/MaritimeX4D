import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  Play, Pause, RotateCcw, FastForward, Rewind, Square,
  ShieldAlert, ShieldCheck, Navigation, Clock, AlertTriangle,
  Compass, CheckCircle2, Lock, X
} from 'lucide-react';
import axios from 'axios';

export default function VesselControlModal({
  vessel,
  onClose,
  onUpdateVessel,
  onRecordAudit
}) {
  const { currentRole, user } = useAuth();
  const [loadingAction, setLoadingAction] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [deniedModal, setDeniedModal] = useState(false);

  if (!vessel) return null;

  // RBAC Permission Check
  const checkIsAuthorized = () => {
    if (currentRole === 'SUPER_ADMIN') return true;
    if (currentRole === 'LOGISTICS_MANAGER') return true;
    if (currentRole === 'CAPTAIN') {
      // Captain is authorized for VESSEL-001 (MSC LONDON) or if name matches
      if (vessel.id === 'VESSEL-001' || vessel.assigned_captain?.toLowerCase().includes(user?.username?.toLowerCase())) {
        return true;
      }
    }
    return false;
  };

  const isAuthorized = checkIsAuthorized();

  const handleCommand = async (command) => {
    if (!isAuthorized) {
      setDeniedModal(true);
      if (onRecordAudit) {
        onRecordAudit({
          id: `AUD-${Date.now()}`,
          timestamp: new Date().toISOString(),
          user: user?.full_name || currentRole,
          role: currentRole,
          vessel_id: vessel.id,
          vessel_name: vessel.name,
          action: command,
          previous_state: vessel.status,
          new_state: vessel.status,
          authorization_result: 'DENIED',
          details: `ACCESS DENIED: Role '${currentRole}' lacks vessel.control permission on ${vessel.name}.`
        });
      }
      return;
    }

    setLoadingAction(command);
    setFeedback(null);

    try {
      // Call backend API if available, fallback to local state mutation
      let newStatus = vessel.status;
      let newSpeed = vessel.speed_knots;

      if (command === 'START_MOVEMENT') {
        newStatus = 'MOVING';
        newSpeed = vessel.target_speed || 14.2;
      } else if (command === 'PAUSE_MOVEMENT') {
        newStatus = 'PAUSED';
      } else if (command === 'STOP_SIMULATION') {
        newStatus = 'IDLE';
        newSpeed = 0.0;
      } else if (command === 'RESET') {
        newStatus = 'IDLE';
        newSpeed = 14.2;
      } else if (command === 'SPEED_UP') {
        newSpeed = Math.min(24.0, Number((newSpeed + 2.0).toFixed(1)));
      } else if (command === 'SLOW_DOWN') {
        newSpeed = Math.max(4.0, Number((newSpeed - 2.0).toFixed(1)));
      }

      // Optimistic state update
      const updatedVessel = {
        ...vessel,
        status: newStatus,
        speed_knots: newSpeed
      };

      if (onUpdateVessel) onUpdateVessel(updatedVessel);

      if (onRecordAudit) {
        onRecordAudit({
          id: `AUD-${Date.now()}`,
          timestamp: new Date().toISOString(),
          user: user?.full_name || currentRole,
          role: currentRole,
          vessel_id: vessel.id,
          vessel_name: vessel.name,
          action: command,
          previous_state: vessel.status,
          new_state: newStatus,
          authorization_result: 'AUTHORIZED',
          details: `Executed command '${command}' successfully. Speed: ${newSpeed} kn.`
        });
      }

      setFeedback({ type: 'success', message: `Command '${command}' executed successfully.` });

      // Attempt live backend call
      try {
        await axios.post(
          `/api/v1/logistics/vessels/${vessel.id}/control`,
          { command, speed: newSpeed },
          {
            headers: {
              ...(localStorage.getItem('maritimex_access_token') || localStorage.getItem('access_token')
                ? { Authorization: `Bearer ${localStorage.getItem('maritimex_access_token') || localStorage.getItem('access_token')}` }
                : {}),
            },
          }
        );
      } catch (err) {
        // Backend optional in client demo mode
      }
    } catch (error) {
      setFeedback({ type: 'error', message: error.message });
    } finally {
      setLoadingAction(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-2xl bg-[#0B132B] border border-maritime-border rounded-2xl shadow-2xl p-6 text-slate-100 font-mono space-y-5">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-maritime-border pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-maritime-card border border-maritime-accent/40 text-maritime-accent">
              <Navigation className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-maritime-accent tracking-widest uppercase">VESSEL CONTROL PANEL</span>
              <h2 className="text-lg font-bold text-white tracking-wide">{vessel.name}</h2>
              <p className="text-xs text-slate-400">IMO {vessel.imo} • MMSI {vessel.mmsi} • Flag {vessel.flag || '🇵🇦'}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-maritime-card rounded-lg text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Telemetry Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-maritime-card rounded-xl border border-maritime-border">
            <span className="text-[9px] text-slate-500 block uppercase">CURRENT POSITION</span>
            <span className="font-bold text-white mt-1 block">{vessel.lat?.toFixed(3)}°N, {vessel.lon?.toFixed(3)}°E</span>
          </div>
          <div className="p-3 bg-maritime-card rounded-xl border border-maritime-border">
            <span className="text-[9px] text-slate-500 block uppercase">DESTINATION & ETA</span>
            <span className="font-bold text-maritime-accent mt-1 block">{vessel.destination}</span>
            <span className="text-[10px] text-slate-400">{vessel.eta_predicted || '2026-09-04 08:30 UTC'}</span>
          </div>
          <div className="p-3 bg-maritime-card rounded-xl border border-maritime-border">
            <span className="text-[9px] text-slate-500 block uppercase">SPEED & HEADING</span>
            <span className="font-bold text-emerald-400 mt-1 block">{vessel.speed_knots} kn</span>
            <span className="text-[10px] text-slate-400">Course: {vessel.course_deg}°</span>
          </div>
          <div className="p-3 bg-maritime-card rounded-xl border border-maritime-border">
            <span className="text-[9px] text-slate-500 block uppercase">CURRENT STATUS</span>
            <span className={`font-bold mt-1 block ${vessel.status === 'MOVING' ? 'text-emerald-400' : 'text-amber-400'}`}>
              ● {vessel.status}
            </span>
            <span className="text-[10px] text-slate-400">Risk: {vessel.risk_status}</span>
          </div>
        </div>

        {/* Controller & RBAC Status */}
        <div className="p-3.5 bg-maritime-darker rounded-xl border border-maritime-border flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Controller:</span>
            <span className="font-bold text-white">{vessel.controller || 'Captain / Logistics Manager'}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Your Authorization:</span>
            {isAuthorized ? (
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-950/60 text-emerald-400 border border-emerald-500/40 font-bold">
                <ShieldCheck className="w-3.5 h-3.5" /> AUTHORIZED ({currentRole})
              </span>
            ) : (
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-950/60 text-red-400 border border-red-500/40 font-bold">
                <Lock className="w-3.5 h-3.5" /> RESTRICTED ({currentRole})
              </span>
            )}
          </div>
        </div>

        {/* Feedback Message */}
        {feedback && (
          <div className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-950/50 text-emerald-300 border-emerald-500/40'
              : 'bg-red-950/50 text-red-300 border-red-500/40'
          }`}>
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Movement Controls */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-maritime-accent" /> MOVEMENT SIMULATION CONTROLS
            </span>
            <span className="text-[10px] text-slate-500">RBAC: vessel.control required</span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <button
              onClick={() => handleCommand('START_MOVEMENT')}
              disabled={loadingAction === 'START_MOVEMENT'}
              className={`py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-lg ${
                isAuthorized
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-emerald-900/40 glow-emerald'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
              }`}
              title={!isAuthorized ? 'Permission required: vessel.control' : 'Start physical trajectory simulation'}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>▶ START MOVEMENT</span>
            </button>

            <button
              onClick={() => handleCommand('PAUSE_MOVEMENT')}
              disabled={loadingAction === 'PAUSE_MOVEMENT'}
              className={`py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all ${
                isAuthorized
                  ? 'bg-amber-500 hover:bg-amber-400 text-black shadow-amber-900/40'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
              }`}
              title={!isAuthorized ? 'Permission required: vessel.control' : 'Pause movement'}
            >
              <Pause className="w-3.5 h-3.5 fill-current" />
              <span>⏸ PAUSE</span>
            </button>

            <button
              onClick={() => handleCommand('RESET')}
              disabled={loadingAction === 'RESET'}
              className={`py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all ${
                isAuthorized
                  ? 'bg-maritime-card hover:bg-slate-700 text-slate-200 border border-maritime-border'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>↻ RESET</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-1">
            <button
              onClick={() => handleCommand('SPEED_UP')}
              className={`py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all ${
                isAuthorized
                  ? 'bg-maritime-card hover:bg-maritime-accent/20 text-maritime-accent border border-maritime-accent/40'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
              }`}
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>⏩ SPEED UP (+2kn)</span>
            </button>

            <button
              onClick={() => handleCommand('SLOW_DOWN')}
              className={`py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all ${
                isAuthorized
                  ? 'bg-maritime-card hover:bg-slate-700 text-slate-300 border border-maritime-border'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
              }`}
            >
              <Rewind className="w-3.5 h-3.5" />
              <span>⏪ SLOW DOWN (-2kn)</span>
            </button>

            <button
              onClick={() => handleCommand('STOP_SIMULATION')}
              className={`py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all ${
                isAuthorized
                  ? 'bg-red-950/60 hover:bg-red-900/80 text-red-300 border border-red-500/50'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
              }`}
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>⏹ STOP SIMULATION</span>
            </button>
          </div>
        </div>

        {/* Route Controls */}
        <div className="pt-2 border-t border-maritime-border flex items-center justify-between text-xs">
          <span className="text-slate-400">Route Controls:</span>
          <div className="flex gap-2">
            <button
              onClick={() => handleCommand('VIEW_ROUTE')}
              className="px-3 py-1.5 bg-maritime-card hover:bg-slate-700 rounded-lg text-slate-300 border border-maritime-border"
            >
              VIEW ROUTE
            </button>
            <button
              onClick={() => handleCommand('SIMULATE_ALTERNATIVE')}
              className="px-3 py-1.5 bg-maritime-accent/10 hover:bg-maritime-accent/20 text-maritime-accent border border-maritime-accent/40 rounded-lg"
            >
              SIMULATE ALTERNATIVE
            </button>
          </div>
        </div>
      </div>

      {/* Access Denied Modal Popup */}
      {deniedModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-scale-in">
          <div className="w-full max-w-md bg-red-950 border-2 border-red-500 rounded-2xl p-6 text-slate-100 font-mono space-y-4 shadow-2xl glow-red">
            <div className="flex items-center gap-3">
              <ShieldAlert className="w-8 h-8 text-red-400 animate-bounce" />
              <div>
                <h3 className="text-base font-bold text-red-400">ACCESS DENIED</h3>
                <p className="text-[10px] text-red-300">RBAC Security Violation</p>
              </div>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed">
              You do not have permission to control this vessel. Operational movement requires Role-Based Access Control authorization (<code className="text-maritime-accent">vessel.control</code>).
            </p>
            <div className="p-3 bg-black/40 rounded-lg border border-red-900/60 text-[11px] space-y-1">
              <div className="flex justify-between text-slate-400">
                <span>Attempted By:</span> <span className="text-white font-bold">{user?.full_name || currentRole}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Active Role:</span> <span className="text-red-400 font-bold">{currentRole}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Target Vessel:</span> <span className="text-white">{vessel.name}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Audit Action:</span> <span className="text-amber-400">LOGGED TO AUDIT TRAIL</span>
              </div>
            </div>
            <button
              onClick={() => setDeniedModal(false)}
              className="w-full py-2 bg-red-600 hover:bg-red-500 text-white font-bold text-xs rounded-lg transition-colors"
            >
              ACKNOWLEDGE & CLOSE
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
