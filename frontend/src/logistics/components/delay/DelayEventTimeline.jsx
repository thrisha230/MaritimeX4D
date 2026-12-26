import React from 'react';
import {
  AlertTriangle, Clock, MapPin, Wind, Anchor,
  Gauge, Route, ArrowRight, Crosshair
} from 'lucide-react';

export default function DelayEventTimeline({
  events = [
    {
      id: 'EVT-01',
      time: '10 May 02:10 UTC',
      title: 'AIS Kinematic Speed Drop (14.2 ➔ 8.7 kn)',
      location: '06° 12\' 44" N, 80° 04\' 18" E (Arabian Sea)',
      coords: [80.071, 6.212],
      zoom: 9.2,
      impact: '+1h 20m',
      severity: 'CRITICAL',
      severityStyle: 'text-red-400 bg-red-950/90 border-red-500/50',
      icon: Gauge,
      description: 'Vessel decelerated sharply by 5.5 knots due to head-sea slamming forces exceeding hull stress safety thresholds.'
    },
    {
      id: 'EVT-02',
      time: '09 May 21:40 UTC',
      title: 'Monsoon Swell & Severe Sea State',
      location: 'South of Sri Lanka Approach Corridor',
      coords: [82.500, 6.250],
      zoom: 7.8,
      impact: '+40m',
      severity: 'HIGH',
      severityStyle: 'text-orange-400 bg-orange-950/90 border-orange-500/50',
      icon: Wind,
      description: 'Significant wave height peaked at 4.5m with 28.4 kn sustained WSW winds, inducing heavy ship roll and pitch.'
    },
    {
      id: 'EVT-03',
      time: '09 May 14:10 UTC',
      title: 'Port Authority Congestion Advisory',
      location: 'Port of Colombo (LKCMB)',
      coords: [79.845, 6.942],
      zoom: 12.5,
      impact: '+30m',
      severity: 'MEDIUM',
      severityStyle: 'text-amber-400 bg-amber-950/90 border-amber-500/50',
      icon: Anchor,
      description: 'Sri Lanka Ports Authority (SLPA) notified 19 container vessels awaiting anchorage; assigned berth window LKCMB-04 slipped by 1h 45m.'
    },
    {
      id: 'EVT-04',
      time: '08 May 16:30 UTC',
      title: 'Tactical Anti-Collision Course Deviation',
      location: 'Bay of Bengal Shipping Channel',
      coords: [86.000, 6.400],
      zoom: 7.2,
      impact: '+10m',
      severity: 'LOW',
      severityStyle: 'text-cyan-400 bg-cyan-950/90 border-cyan-500/50',
      icon: Route,
      description: 'Course deflected 22° south to clear dense concentration of unlit artisanal fishing boats and sub-surface shoals.'
    }
  ],
  onFocusEvent = null,
  activeEventId = null
}) {
  return (
    <div className="w-full bg-[#070D1E]/90 backdrop-blur-xl border border-[#1E293B] rounded-2xl p-4 text-xs font-mono shadow-2xl space-y-3.5">
      {/* ── Header ── */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#EF4444]" />
          <h3 className="text-xs font-black text-white uppercase tracking-wider">
            DELAY EVENT LOG &amp; CHRONOLOGY
          </h3>
        </div>
        <span className="text-[10px] text-slate-400 font-bold">
          4 Incident Logged
        </span>
      </div>

      {/* ── Chronological Incident Feed ── */}
      <div className="space-y-3">
        {events.map((evt, idx) => {
          const Icon = evt.icon;
          const isActive = activeEventId === evt.id;

          return (
            <div
              key={evt.id}
              className={`p-3 rounded-xl border transition-all ${
                isActive
                  ? 'bg-cyan-950/50 border-[#00F0FF] shadow-[0_0_12px_rgba(0,240,255,0.2)]'
                  : 'bg-[#0B132B]/70 border-slate-800/80 hover:border-slate-600'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <div className="p-2 rounded-lg bg-slate-800 text-slate-200 shrink-0 mt-0.5">
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-400 font-bold">{evt.time}</span>
                      <span className={`px-1.5 py-0.2 rounded border text-[8px] font-extrabold ${evt.severityStyle}`}>
                        ● {evt.severity}
                      </span>
                    </div>
                    <h4 className="text-xs font-bold text-white mt-0.5">{evt.title}</h4>
                    <div className="flex items-center gap-1 text-[9px] text-slate-400 mt-0.5">
                      <MapPin className="w-3 h-3 text-cyan-400 shrink-0" />
                      <span>{evt.location}</span>
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-xs font-black text-[#EF4444] block">
                    {evt.impact}
                  </span>
                  <button
                    type="button"
                    onClick={() => onFocusEvent && onFocusEvent(evt)}
                    className="mt-1.5 px-2 py-0.8 rounded bg-[#070D1E] hover:bg-[#00F0FF]/20 border border-cyan-500/40 hover:border-[#00F0FF] text-[9px] text-[#00F0FF] font-bold flex items-center gap-1 transition-all shadow"
                    title="Focus satellite map on incident coordinates"
                  >
                    <Crosshair className="w-2.5 h-2.5" />
                    <span>FLY MAP</span>
                  </button>
                </div>
              </div>

              <p className="text-[10px] text-slate-300 mt-2 bg-[#070D1E]/60 p-2 rounded-lg border border-slate-800/40 leading-relaxed">
                {evt.description}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
