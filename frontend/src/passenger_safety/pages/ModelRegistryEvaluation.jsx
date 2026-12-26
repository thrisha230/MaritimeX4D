import React, { useEffect, useState } from 'react';
import { Cpu } from 'lucide-react';
import passengerSafetyApi from '../../services/passengerSafetyApi';
import SafetyStatusBadge from '../components/SafetyStatusBadge';

export default function ModelRegistryEvaluation() {
  const [models, setModels] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { const controller = new AbortController(); passengerSafetyApi.models(controller.signal).then(setModels).catch(err => { if (err.name !== 'AbortError') setError(err.message); }); return () => controller.abort(); }, []);
  return <div className="glass-panel rounded-2xl border border-emerald-500/20 p-6"><div className="mb-4 flex items-center gap-2"><Cpu className="h-5 w-5 text-emerald-300" /><div><h2 className="text-lg font-bold text-white">Passenger Safety model registry</h2><p className="text-xs text-slate-400">Live backend configuration; API keys are never returned to the browser.</p></div></div>{error && <p className="text-xs text-red-300">{error}</p>}<div className="grid gap-4 md:grid-cols-2">{['life_jacket', 'fire_smoke'].map(key => { const model = models?.[key]; return <div key={key} className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-4"><div className="flex items-center justify-between"><span className="text-xs font-black uppercase text-white">{key.replaceAll('_', ' ')}</span><SafetyStatusBadge value={model?.available ? 'COMPLETED' : 'PENDING'} /></div><p className="mt-3 text-xs text-slate-400">{model?.message || model?.model_id || 'Loading…'}</p></div>; })}</div></div>;
}
