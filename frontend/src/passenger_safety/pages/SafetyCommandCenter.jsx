import React from 'react';
import { Activity, AlertTriangle, CheckCircle2, Flame, LifeBuoy, Shield, UploadCloud } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import ReactECharts from 'echarts-for-react';
import passengerSafetyApi from '../../services/passengerSafetyApi';
import useCommandCenter from '../hooks/useCommandCenter';
import SafetyPage, { EmptyState, Panel } from '../components/SafetyPage';
import SafetyStatusBadge from '../components/SafetyStatusBadge';
import IncidentTable from '../components/IncidentTable';

function Stat({ label, value, tone = 'text-white', icon: Icon }) {
  return <div className="kpi-card"><div><p className="kpi-label">{label}</p><p className={`kpi-value mt-1 ${tone}`}>{value ?? '—'}</p></div><Icon className={`h-7 w-7 ${tone} opacity-70`} /></div>;
}

export default function SafetyCommandCenter() {
  const navigate = useNavigate(); const { data, loading, error, refresh } = useCommandCenter(); const stats = data?.stats || {};
  const acknowledge = async id => { await passengerSafetyApi.acknowledgeAlert(id); refresh(); };
  const jacketChart = {
    backgroundColor: 'transparent', tooltip: { trigger: 'item' },
    legend: { bottom: 0, textStyle: { color: '#94a3b8', fontSize: 10 } },
    series: [{ type: 'pie', radius: ['45%', '70%'], center: ['50%', '45%'], label: { color: '#cbd5e1' }, data: [
      { name: 'Wearing', value: stats.wearing_life_jacket || 0, itemStyle: { color: '#34d399' } },
      { name: 'Not wearing', value: stats.not_wearing_life_jacket || 0, itemStyle: { color: '#ef4444' } },
    ] }],
  };
  const hazardChart = {
    backgroundColor: 'transparent', tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: ['Fire', 'Smoke'], axisLabel: { color: '#94a3b8' }, axisLine: { lineStyle: { color: '#334155' } } },
    yAxis: { type: 'value', minInterval: 1, axisLabel: { color: '#94a3b8' }, splitLine: { lineStyle: { color: '#1e293b' } } },
    series: [{ type: 'bar', barWidth: '45%', data: [
      { value: stats.fire_detections || 0, itemStyle: { color: '#ef4444', borderRadius: [5, 5, 0, 0] } },
      { value: stats.smoke_detections || 0, itemStyle: { color: '#f97316', borderRadius: [5, 5, 0, 0] } },
    ] }],
  };
  return <SafetyPage title="Passenger Safety Command Center" subtitle="Persisted AI detections, operator actions, processing activity, and advisory evacuation status" icon={Shield} actions={<button onClick={() => navigate('/safety/lifejacket')} className="flex items-center gap-2 rounded-lg bg-emerald-400 px-3 py-2 text-[10px] font-black text-[#070D1E]"><UploadCloud className="h-4 w-4" />PROCESS JACKET VIDEO</button>}>
    {error && <div className="rounded-lg border border-red-500/40 bg-red-950/30 p-3 text-xs text-red-300">{error}</div>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Stat label="Uploaded videos" value={loading ? '…' : stats.total_videos} icon={Activity} tone="text-cyan-300" /><Stat label="Pending / processing" value={loading ? '…' : stats.pending_jobs} icon={Activity} tone="text-amber-300" /><Stat label="Active alerts" value={loading ? '…' : stats.active_alerts} icon={AlertTriangle} tone="text-red-300" /><Stat label="Life-jacket compliance" value={stats.compliance_pct == null ? 'N/A' : `${stats.compliance_pct}%`} icon={LifeBuoy} tone="text-emerald-300" /></div>
    <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
      <Panel title="Latest AI-detected incidents" subtitle={data?.detection_notice}>{data?.recent_incidents?.length ? <IncidentTable incidents={data.recent_incidents.slice(0, 8)} /> : <EmptyState title="No incidents recorded" detail="The system does not create synthetic incident records." />}</Panel>
      <Panel title="Model readiness" subtitle="Backend-only credentials and independently configured detectors"><div className="space-y-3">{['life_jacket', 'fire_smoke'].map(key => { const model = data?.model_status?.[key]; return <div key={key} className="rounded-lg border border-[#1E293B] bg-[#0B132B] p-3"><div className="flex items-center justify-between"><span className="text-[10px] font-black uppercase text-white">{key.replaceAll('_', ' ')}</span><SafetyStatusBadge value={model?.available ? 'COMPLETED' : 'PENDING'} /></div><p className="mt-2 text-[9px] leading-4 text-slate-400">{model?.message || model?.model_id || 'Loading configuration…'}</p></div>; })}</div></Panel>
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Active safety alerts" subtitle="Acknowledgement records the authenticated operator">{data?.alerts?.filter(item => !item.acknowledged).length ? <div className="space-y-2">{data.alerts.filter(item => !item.acknowledged).map(alert => <div key={alert.id} className="flex items-start justify-between gap-3 rounded-lg border border-red-500/25 bg-red-950/20 p-3"><div><div className="flex items-center gap-2"><SafetyStatusBadge value={alert.severity} /><span className="text-[10px] font-bold text-white">{alert.alert_type.replaceAll('_', ' ')}</span></div><p className="mt-2 text-[10px] text-slate-300">{alert.message}</p></div><button onClick={() => acknowledge(alert.id)} className="shrink-0 rounded border border-emerald-500/40 px-2 py-1 text-[9px] font-bold text-emerald-300 hover:bg-emerald-500/10">ACKNOWLEDGE</button></div>)}</div> : <EmptyState title="No active alerts" detail="Acknowledged alerts remain available in incident history." />}</Panel>
      <Panel title="Operational breakdown"><div className="grid grid-cols-2 gap-3 sm:grid-cols-3"><div className="rounded-lg bg-cyan-950/30 p-4 text-center"><Activity className="mx-auto h-5 w-5 text-cyan-300" /><p className="mt-2 text-2xl font-black text-white">{stats.total_unique_passengers ?? 0}</p><p className="text-[9px] text-slate-400">UNIQUE PASSENGERS</p></div><div className="rounded-lg bg-emerald-950/30 p-4 text-center"><CheckCircle2 className="mx-auto h-5 w-5 text-emerald-300" /><p className="mt-2 text-2xl font-black text-white">{stats.wearing_life_jacket ?? 0}</p><p className="text-[9px] text-slate-400">WEARING JACKET</p></div><div className="rounded-lg bg-red-950/30 p-4 text-center"><Flame className="mx-auto h-5 w-5 text-red-300" /><p className="mt-2 text-2xl font-black text-white">{stats.not_wearing_life_jacket ?? 0}</p><p className="text-[9px] text-slate-400">NOT WEARING</p></div><div className="rounded-lg bg-amber-950/30 p-4 text-center"><AlertTriangle className="mx-auto h-5 w-5 text-amber-300" /><p className="mt-2 text-2xl font-black text-white">{stats.unknown_status ?? 0}</p><p className="text-[9px] text-slate-400">UNCERTAIN</p></div><div className="rounded-lg bg-red-950/30 p-4 text-center"><AlertTriangle className="mx-auto h-5 w-5 text-red-300" /><p className="mt-2 text-2xl font-black text-white">{stats.safety_violations ?? 0}</p><p className="text-[9px] text-slate-400">SAFETY VIOLATIONS</p></div><div className="rounded-lg bg-emerald-950/30 p-4 text-center"><LifeBuoy className="mx-auto h-5 w-5 text-emerald-300" /><p className="mt-2 text-2xl font-black text-white">{stats.compliance_pct == null ? 'N/A' : `${stats.compliance_pct}%`}</p><p className="text-[9px] text-slate-400">COMPLIANCE</p></div></div></Panel>
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Life-jacket detection results" subtitle={`${stats.life_jacket_videos || 0} completed jacket video(s)`}><ReactECharts option={jacketChart} style={{ height: 280 }} /></Panel>
      <Panel title="Fire and smoke detection results" subtitle={`${stats.fire_smoke_videos || 0} completed hazard video(s)`}><ReactECharts option={hazardChart} style={{ height: 280 }} /></Panel>
    </div>
  </SafetyPage>;
}
