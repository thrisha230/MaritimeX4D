import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Flame } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import passengerSafetyApi from '../../services/passengerSafetyApi';
import IncidentTable from '../components/IncidentTable';
import ProcessingProgress from '../components/ProcessingProgress';
import SafetyPage, { EmptyState, Panel } from '../components/SafetyPage';
import SafetyStatusBadge from '../components/SafetyStatusBadge';
import VideoPlayer from '../components/VideoPlayer';
import VideoUploadForm from '../components/VideoUploadForm';
import useVideoProcessing from '../hooks/useVideoProcessing';

const isHazard = item => ['FIRE', 'SMOKE'].includes(item.incident_type);

export default function FireSmokeDetection() {
  const [incidents, setIncidents] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [model, setModel] = useState(null);
  const [result, setResult] = useState(null);
  const [params, setParams] = useSearchParams();
  const videoId = params.get('video') || '';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { job, error: pollError } = useVideoProcessing(videoId);
  const isFireSmokeJob = job?.model_status?.task_type === 'fire_smoke';

  useEffect(() => {
    if (videoId) return undefined;
    const controller = new AbortController();
    passengerSafetyApi.videos(100, controller.signal)
      .then(rows => {
        const latest = rows.find(row => row.model_status?.task_type === 'fire_smoke');
        if (latest && !controller.signal.aborted) {
          setParams({ video: latest.id }, { replace: true });
        }
      })
      .catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [videoId, setParams]);

  const loadHazards = useCallback(async (signal) => {
    try {
      const [rows, alertRows, models] = await Promise.all([
        passengerSafetyApi.incidents(200, signal),
        passengerSafetyApi.alerts(false, signal),
        passengerSafetyApi.models(signal),
      ]);
      setIncidents(rows.filter(isHazard));
      setAlerts(alertRows.filter(item => ['FIRE', 'SMOKE'].includes(item.alert_type)));
      setModel(models.fire_smoke);
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadHazards(controller.signal);
    return () => controller.abort();
  }, [loadHazards]);

  useEffect(() => {
    if (job?.status !== 'COMPLETED' || !isFireSmokeJob) {
      setResult(null);
      return undefined;
    }
    const controller = new AbortController();
    passengerSafetyApi.videoResult(job.id, controller.signal)
      .then(setResult)
      .catch(err => { if (err.name !== 'AbortError') setError(err.message); });
    void loadHazards(controller.signal);
    return () => controller.abort();
  }, [job?.id, job?.status, isFireSmokeJob, loadHazards]);

  const upload = async (file, cameraCode) => {
    setBusy(true); setError(''); setResult(null);
    try {
      const queued = await passengerSafetyApi.queueVideo(file, cameraCode, 'fire_smoke');
      setParams({ video: queued.id });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const download = async () => {
    try {
      const blob = await passengerSafetyApi.downloadProcessedVideo(videoId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `fire-smoke-${job?.original_filename || 'processed.mp4'}`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  };

  const hazardDetections = useMemo(
    () => (result?.detections || []).filter(item => item.detector === 'fire_smoke'),
    [result],
  );
  const summary = job?.summary || result?.video?.summary || {};

  return (
    <SafetyPage title="Fire & Smoke Detection" subtitle="Automatic Roboflow video inference with temporal hazard confirmation" icon={Flame}>
      {(error || pollError) && <p className="rounded border border-red-500/30 p-3 text-xs text-red-300">{error || pollError}</p>}
      {job && !isFireSmokeJob && <p className="rounded border border-amber-500/30 bg-amber-950/20 p-3 text-xs text-amber-200">This is not a fire/smoke-only job. Upload the video again on this page to generate a clean fire/smoke result.</p>}
      <Panel title="Detector availability">
        <div className="flex items-start gap-3"><SafetyStatusBadge value={model?.available ? 'COMPLETED' : 'PENDING'} /><div><p className="text-xs font-bold text-white">{model?.available ? 'Fire/smoke model configured' : 'Fire/smoke detection unavailable'}</p><p className="mt-1 text-[10px] text-slate-400">{model?.message || model?.model_id || 'Loading…'}</p></div></div>
      </Panel>
      <div className="grid gap-4 xl:grid-cols-[1.2fr_.8fr]">
        <Panel title="Upload fire/smoke video" subtitle="Processing starts automatically after upload">
          <VideoUploadForm onUpload={upload} busy={busy} error="" />
        </Panel>
        <Panel title="Current processing job" subtitle="Status is read from the existing persistent queue">
          {job ? <ProcessingProgress job={job} /> : <EmptyState title="No active upload" detail="Select a video and upload it for automatic inference." />}
        </Panel>
      </div>
      {job?.status === 'COMPLETED' && isFireSmokeJob && <>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="kpi-card"><div><p className="kpi-label">Fire detections</p><p className="kpi-value text-red-300">{summary.fire_detections ?? 0}</p></div></div>
          <div className="kpi-card"><div><p className="kpi-label">Smoke detections</p><p className="kpi-value text-orange-300">{summary.smoke_detections ?? 0}</p></div></div>
          <div className="kpi-card"><div><p className="kpi-label">Fire confidence</p><p className="kpi-value text-red-300">{summary.fire_max_confidence ? `${(summary.fire_max_confidence * 100).toFixed(1)}%` : '—'}</p></div></div>
          <div className="kpi-card"><div><p className="kpi-label">Smoke confidence</p><p className="kpi-value text-orange-300">{summary.smoke_max_confidence ? `${(summary.smoke_max_confidence * 100).toFixed(1)}%` : '—'}</p></div></div>
        </div>
        <Panel title="Processed video" subtitle="Fire boxes are red; smoke boxes are orange" action={<button onClick={download} className="flex items-center gap-1 rounded border border-cyan-500/40 px-2 py-1 text-[9px] font-bold text-cyan-300"><Download className="h-3 w-3" />DOWNLOAD</button>}>
          <VideoPlayer videoId={videoId} />
        </Panel>
        <Panel title="Fire and smoke detections" subtitle="Actual model predictions with video timestamps and confidence scores">
          <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Class</th><th>Confidence</th><th>Timestamp</th><th>Frame</th></tr></thead><tbody>{hazardDetections.map(item => <tr key={item.id}><td className={item.class_name.toLowerCase().includes('smoke') ? 'font-bold text-orange-300' : 'font-bold text-red-300'}>{item.class_name}</td><td>{(item.confidence * 100).toFixed(1)}%</td><td>{item.timestamp_seconds.toFixed(2)}s</td><td>{item.frame_number}</td></tr>)}</tbody></table>{hazardDetections.length === 0 && <EmptyState title="No fire or smoke detected" detail="The configured model returned no hazard predictions above the confidence threshold." />}</div>
        </Panel>
      </>}
      <Panel title="Safety alerts" subtitle="Duplicate consecutive-frame hazards are temporally consolidated">
        {alerts.length ? <div className="space-y-2">{alerts.map(item => <div key={item.id} className="rounded-lg border border-red-500/20 bg-red-950/20 p-3"><div className="flex items-center justify-between gap-3"><p className="text-xs font-bold text-red-200">{item.alert_type}</p><SafetyStatusBadge value={item.acknowledged ? 'ACKNOWLEDGED' : item.severity} /></div><p className="mt-1 text-[10px] text-slate-300">{item.message}</p></div>)}</div> : <EmptyState title="No fire or smoke alerts" detail="Confirmed hazards will appear here automatically." />}
      </Panel>
      <Panel title="Temporally confirmed hazard incidents" subtitle="No configured model means no fabricated hazard detections">
        {incidents.length ? <IncidentTable incidents={incidents} /> : <EmptyState title="No confirmed fire or smoke incidents" detail={model?.available ? 'The configured model has not produced a confirmed hazard.' : 'Configure FIRE_SMOKE_MODEL_ID with the versioned model ID from Roboflow Deploy.'} />}
      </Panel>
    </SafetyPage>
  );
}
