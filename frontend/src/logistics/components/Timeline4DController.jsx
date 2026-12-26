import React from 'react';
import {
  Play, Pause, RotateCcw, SkipBack, SkipForward,
  ChevronLeft, ChevronRight, Clock, Eye, Layers, ShieldAlert, Sparkles
} from 'lucide-react';

const TIME_STEPS = [
  { label: 'PAST (-30m)', offsetSeconds: -1800 },
  { label: 'NOW (Live)', offsetSeconds: 0 },
  { label: '+30s', offsetSeconds: 30 },
  { label: '+1m', offsetSeconds: 60 },
  { label: '+2m', offsetSeconds: 120 },
  { label: '+5m', offsetSeconds: 300 },
  { label: '+10m', offsetSeconds: 600 },
  { label: '+30m', offsetSeconds: 1800 }
];

export default function Timeline4DController({
  timeOffset = 0,
  setTimeOffset,
  isPlaying = false,
  onTogglePlay,
  playbackSpeed = 1,
  onChangePlaybackSpeed,
  onResetTime,
  isLiveAIS = true,
  onToggleDemoMode
}) {
  const currentStepIndex = TIME_STEPS.findIndex(s => s.offsetSeconds === timeOffset);

  const handleStepPrev = () => {
    const idx = currentStepIndex > 0 ? currentStepIndex - 1 : 0;
    setTimeOffset(TIME_STEPS[idx].offsetSeconds);
  };

  const handleStepNext = () => {
    const idx = currentStepIndex < TIME_STEPS.length - 1 ? currentStepIndex + 1 : TIME_STEPS.length - 1;
    setTimeOffset(TIME_STEPS[idx].offsetSeconds);
  };

  return (
    <div className="w-full glass-panel-glow rounded-xl p-3.5 border border-maritime-border shadow-2xl font-mono text-slate-100 space-y-3">
      
      {/* Top Bar: Playback Controls + Current Time HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        
        {/* Left: Mode Badge + Clock */}
        <div className="flex items-center gap-3">
          <button
            onClick={onToggleDemoMode}
            className={`px-2.5 py-1 rounded-md text-[10px] font-bold border transition-colors flex items-center gap-1.5 ${
              isLiveAIS
                ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-400'
                : 'bg-cyan-950/60 border-cyan-500/50 text-cyan-400'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isLiveAIS ? 'bg-emerald-400 animate-ping' : 'bg-cyan-400'}`} />
            {isLiveAIS ? 'LIVE AIS CONNECTED' : 'DEMO SIMULATION'}
          </button>

          <div className="flex items-center gap-1.5 text-xs text-slate-300">
            <Clock className="w-3.5 h-3.5 text-maritime-accent" />
            <span>4D HORIZON:</span>
            <span className="text-maritime-accent font-bold">
              {timeOffset === 0 ? 'NOW (Real-Time)' : timeOffset < 0 ? `PAST (${timeOffset / 60}m)` : `+${timeOffset / 60}m PREDICTED`}
            </span>
          </div>
        </div>

        {/* Center: Playback Buttons */}
        <div className="flex items-center gap-1.5 bg-maritime-darker p-1 rounded-lg border border-maritime-border">
          <button
            onClick={() => setTimeOffset(-1800)}
            className="p-1.5 hover:bg-maritime-card rounded text-slate-400 hover:text-white transition-colors"
            title="Jump to Start (-30m)"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={handleStepPrev}
            className="p-1.5 hover:bg-maritime-card rounded text-slate-400 hover:text-white transition-colors"
            title="Previous Step"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            onClick={onTogglePlay}
            className={`px-3 py-1.5 rounded-md font-bold text-xs flex items-center gap-1.5 transition-all shadow-md ${
              isPlaying
                ? 'bg-amber-500 hover:bg-amber-400 text-black shadow-amber-900/40'
                : 'bg-maritime-accent hover:bg-cyan-300 text-maritime-dark glow-cyan shadow-cyan-900/40'
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" /> PAUSE
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" /> PLAY
              </>
            )}
          </button>

          <button
            onClick={handleStepNext}
            className="p-1.5 hover:bg-maritime-card rounded text-slate-400 hover:text-white transition-colors"
            title="Next Step"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            onClick={() => setTimeOffset(1800)}
            className="p-1.5 hover:bg-maritime-card rounded text-slate-400 hover:text-white transition-colors"
            title="Jump to Horizon (+30m)"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={onResetTime}
            className="p-1.5 hover:bg-maritime-card rounded text-slate-400 hover:text-white transition-colors"
            title="Reset to NOW"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right: Playback Speed Selector */}
        <div className="flex items-center gap-1 bg-maritime-darker p-1 rounded-lg border border-maritime-border text-xs">
          <span className="text-[10px] text-slate-400 px-1.5">Speed:</span>
          {[0.5, 1, 2, 5].map((speed) => (
            <button
              key={speed}
              onClick={() => onChangePlaybackSpeed(speed)}
              className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                playbackSpeed === speed
                  ? 'bg-maritime-accent text-maritime-dark'
                  : 'text-slate-400 hover:text-white hover:bg-maritime-card'
              }`}
            >
              {speed}×
            </button>
          ))}
        </div>
      </div>

      {/* 4D Time Horizon Scrubber */}
      <div className="space-y-1.5">
        <div className="grid grid-cols-8 gap-1">
          {TIME_STEPS.map((step, idx) => {
            const isSelected = timeOffset === step.offsetSeconds;
            const isNow = step.offsetSeconds === 0;
            const isPast = step.offsetSeconds < 0;
            return (
              <button
                key={step.label}
                onClick={() => setTimeOffset(step.offsetSeconds)}
                className={`py-2 px-1 rounded-lg text-[10px] font-bold transition-all flex flex-col items-center justify-center border ${
                  isSelected
                    ? isNow
                      ? 'bg-emerald-500 text-black border-white shadow-lg shadow-emerald-900/50 scale-105'
                      : 'bg-maritime-accent text-maritime-dark border-white shadow-lg shadow-cyan-900/50 scale-105'
                    : isPast
                    ? 'bg-maritime-card text-slate-300 border-maritime-border hover:border-slate-500'
                    : 'bg-maritime-darker text-slate-400 border-maritime-border hover:border-maritime-accent/40'
                }`}
              >
                <span>{step.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Trajectory Legend */}
      <div className="pt-2 border-t border-maritime-border flex flex-wrap items-center justify-between text-[10px] text-slate-400">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#00F0FF] rounded-full inline-block" />
            <span className="text-white font-bold">● OBSERVED</span>
            <span className="text-slate-500">(Solid)</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#FFB703] border-b border-dashed border-amber-400 inline-block" />
            <span className="text-amber-400 font-bold">● PREDICTED</span>
            <span className="text-slate-500">(Dashed)</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#9D4EDD] border-b border-dotted border-purple-400 inline-block" />
            <span className="text-purple-400 font-bold">● SIMULATED</span>
            <span className="text-slate-500">(Dotted)</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            <span>Risk Zone</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            <span>Congestion Buffer</span>
          </div>
        </div>
      </div>
    </div>
  );
}
