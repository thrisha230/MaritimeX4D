import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Route, ShieldAlert } from 'lucide-react';
import passengerSafetyApi from '../../services/passengerSafetyApi';
import EvacuationMap from '../components/EvacuationMap';
import SafetyPage, { EmptyState, Panel } from '../components/SafetyPage';

const isHazard = item => ['FIRE', 'SMOKE'].includes(item.incident_type);

export default function EvacuationSimulation() {
  const [layouts, setLayouts] = useState([]);
  const [layoutId, setLayoutId] = useState('');
  const [source, setSource] = useState('');
  const [hazards, setHazards] = useState('');
  const [route, setRoute] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [manualHazard, setManualHazard] = useState(false);
  const [triggerVersion, setTriggerVersion] = useState(0);
  const [error, setError] = useState('');
  const [showRegister, setShowRegister] = useState(false);
  const [layoutMeta, setLayoutMeta] = useState({ vessel_code: '', name: '', deck_code: '', approved_procedure_reference: '' });
  const [graphText, setGraphText] = useState('');
  const lastIncidentId = useRef(null);

  const latestHazard = incidents[0] || null;
  const hazardActive = manualHazard || Boolean(latestHazard);

  const loadLayouts = useCallback(async (signal) => {
    try {
      const rows = await passengerSafetyApi.layouts(signal);
      setLayouts(rows);
      setLayoutId(current => current || rows[0]?.id || '');
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message);
    }
  }, []);

  const loadIncidents = useCallback(async (signal) => {
    try {
      const rows = (await passengerSafetyApi.incidents(200, signal)).filter(isHazard);
      setIncidents(rows);
      const newestId = rows[0]?.id;
      if (newestId && newestId !== lastIncidentId.current) {
        lastIncidentId.current = newestId;
        setTriggerVersion(value => value + 1);
      }
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadLayouts(controller.signal);
    void loadIncidents(controller.signal);
    const timer = window.setInterval(() => void loadIncidents(controller.signal), 10000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [loadIncidents, loadLayouts]);

  const calculate = async event => {
    event.preventDefault(); setError(''); setRoute(null);
    try {
      setRoute(await passengerSafetyApi.calculateEvacuation({
        layout_id: layoutId,
        source_node: source,
        hazard_nodes: hazards.split(',').map(item => item.trim()).filter(Boolean),
      }));
    } catch (err) { setError(err.message); }
  };

  const register = async event => {
    event.preventDefault(); setError('');
    try {
      const graph = JSON.parse(graphText);
      await passengerSafetyApi.createLayout({ ...layoutMeta, graph, camera_zones: {} });
      setShowRegister(false); setGraphText(''); await loadLayouts();
    } catch (err) { setError(err.message || 'Invalid graph JSON'); }
  };

  const startDemo = () => {
    setManualHazard(true);
    setTriggerVersion(value => value + 1);
  };

  return <SafetyPage title="Deck 3 Evacuation Simulation" subtitle="Animated passenger-flow visualization connected to confirmed fire and smoke incidents" icon={Route} actions={<div className="flex gap-2"><button type="button" onClick={startDemo} className="rounded bg-red-500 px-3 py-2 text-[10px] font-black text-white">RUN FIRE DEMO</button><button type="button" onClick={() => setShowRegister(value => !value)} className="rounded border border-cyan-500/40 px-3 py-2 text-[10px] font-bold text-cyan-300">{showRegister ? 'CLOSE' : 'REGISTER LAYOUT'}</button></div>}>
    {error && <p className="rounded border border-red-500/30 bg-red-950/20 p-3 text-xs text-red-300">{error}</p>}
    <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
      <Panel title="Realistic Deck 3 evacuation map" subtitle="Detected Zone 12 is isolated while simulated passengers move toward Muster Stations A and B"><EvacuationMap hazardActive={hazardActive} autoStart={triggerVersion > 0} incident={{ id: `${latestHazard?.id || 'manual'}-${triggerVersion}` }} /></Panel>
      <div className="space-y-4">
        <Panel title="Video detection trigger" subtitle="Updated automatically every 10 seconds">
          {latestHazard ? <div className="space-y-3"><div className="flex items-center gap-3"><Flame className="h-7 w-7 text-red-400" /><div><p className="text-sm font-black text-red-300">{latestHazard.incident_type} DETECTED</p><p className="text-[10px] text-slate-400">Zone 12 simulation activated</p></div></div><dl className="grid grid-cols-2 gap-2 text-[10px]"><dt className="text-slate-500">Confidence</dt><dd className="text-right font-bold text-white">{latestHazard.confidence == null ? '-' : `${(latestHazard.confidence * 100).toFixed(1)}%`}</dd><dt className="text-slate-500">Timestamp</dt><dd className="text-right font-bold text-white">{latestHazard.timestamp_seconds == null ? '-' : `${latestHazard.timestamp_seconds.toFixed(2)}s`}</dd><dt className="text-slate-500">Video</dt><dd className="truncate text-right font-bold text-cyan-300">{latestHazard.video_id || '-'}</dd></dl></div> : <EmptyState title="No confirmed hazard" detail="A confirmed fire/smoke video incident starts the simulation automatically. Use Run Fire Demo for a manual demonstration." />}
        </Panel>
        <Panel title="Route safety logic"><div className="flex gap-3"><ShieldAlert className="h-5 w-5 shrink-0 text-amber-300" /><p className="text-[10px] leading-5 text-slate-300">The displayed demo diverts passengers around the simulated Engine Room Door hazard. The route calculator below uses the existing Dijkstra service and excludes configured hazard nodes.</p></div></Panel>
      </div>
    </div>
    {showRegister && <Panel title="Register approved vessel graph" subtitle='Graph JSON requires nodes [{id,label,type,x,y}] and edges [{from,to,distance}]'><form onSubmit={register} className="grid gap-3 lg:grid-cols-2">{['vessel_code', 'name', 'deck_code', 'approved_procedure_reference'].map(key => <input key={key} required={key !== 'approved_procedure_reference'} value={layoutMeta[key]} onChange={event => setLayoutMeta(current => ({ ...current, [key]: event.target.value }))} placeholder={key.replaceAll('_', ' ')} className="rounded border border-[#1E293B] bg-[#070D1E] px-3 py-2 text-xs outline-none focus:border-cyan-500" />)}<textarea required value={graphText} onChange={event => setGraphText(event.target.value)} placeholder='{"nodes": [...], "edges": [...]}' className="min-h-32 rounded border border-[#1E293B] bg-[#070D1E] p-3 text-xs outline-none focus:border-cyan-500 lg:col-span-2" /><button className="rounded bg-cyan-400 px-4 py-2 text-[10px] font-black text-[#070D1E] lg:col-span-2">SAVE VESSEL LAYOUT</button></form></Panel>}
    {!layouts.length ? <EmptyState title="No vessel layout configured" detail="The visual demonstration remains available. Register approved nodes and passageways to calculate operational candidate routes." /> : <Panel title="Dijkstra candidate route" subtitle={route?.warning || 'Calculate a candidate path that excludes selected hazard nodes'}><form onSubmit={calculate} className="grid gap-3 md:grid-cols-4"><select value={layoutId} onChange={event => { setLayoutId(event.target.value); setRoute(null); }} className="rounded border border-[#1E293B] bg-[#070D1E] px-3 py-2 text-xs"><option value="">Select layout</option>{layouts.map(item => <option key={item.id} value={item.id}>{item.vessel_code} - {item.deck_code}</option>)}</select><input required value={source} onChange={event => setSource(event.target.value)} placeholder="Source node ID" className="rounded border border-[#1E293B] bg-[#070D1E] px-3 py-2 text-xs" /><input value={hazards} onChange={event => setHazards(event.target.value)} placeholder="Hazard node IDs, comma-separated" className="rounded border border-[#1E293B] bg-[#070D1E] px-3 py-2 text-xs" /><button disabled={!layoutId} className="rounded bg-emerald-400 px-4 py-2 text-[10px] font-black text-[#070D1E] disabled:opacity-40">CALCULATE CANDIDATE</button></form>{route && <div className="mt-3 grid gap-2 sm:grid-cols-3"><div className="rounded bg-[#0B132B] p-3"><p className="text-[9px] text-slate-500">DESTINATION</p><p className="mt-1 text-xs font-bold text-emerald-300">{route.destination}</p></div><div className="rounded bg-[#0B132B] p-3"><p className="text-[9px] text-slate-500">DISTANCE</p><p className="mt-1 text-xs font-bold text-white">{route.distance}</p></div><div className="rounded bg-[#0B132B] p-3"><p className="text-[9px] text-slate-500">PATH</p><p className="mt-1 text-xs font-bold text-cyan-300">{route.path.join(' -> ')}</p></div></div>}</Panel>}
  </SafetyPage>;
}
