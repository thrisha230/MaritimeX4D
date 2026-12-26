import React, { useCallback, useEffect, useState } from 'react';
import { Download, LifeBuoy } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import passengerSafetyApi from '../../services/passengerSafetyApi';
import PersonTrackingTable from '../components/PersonTrackingTable';
import ProcessingProgress from '../components/ProcessingProgress';
import SafetyPage, { EmptyState, Panel } from '../components/SafetyPage';
import VideoPlayer from '../components/VideoPlayer';
import VideoUploadForm from '../components/VideoUploadForm';
import useVideoProcessing from '../hooks/useVideoProcessing';

const isJacketVideo = row => (row.model_status?.task_type || row.summary?.task_type || 'life_jacket') === 'life_jacket';

export default function LifeJacketDetection() {
  const [params, setParams] = useSearchParams();
  const [videos, setVideos] = useState([]);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const videoId = params.get('video') || '';
  const { job, error: pollError } = useVideoProcessing(videoId);

  const loadVideos = useCallback(async signal => {
    try {
      const rows = await passengerSafetyApi.videos(100, signal);
      const jacketVideos = rows.filter(isJacketVideo);
      setVideos(jacketVideos);
      if (!videoId && jacketVideos[0]) setParams({ video: jacketVideos[0].id }, { replace: true });
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message);
    }
  }, [setParams, videoId]);

  useEffect(() => {
    const controller = new AbortController();
    void loadVideos(controller.signal);
    return () => controller.abort();
  }, [loadVideos]);

  useEffect(() => {
    if (!videoId || (job && job.status !== 'COMPLETED')) { setResult(null); return undefined; }
    const controller = new AbortController();
    passengerSafetyApi.videoResult(videoId, controller.signal).then(setResult).catch(err => { if (err.name !== 'AbortError') setError(err.message); });
    return () => controller.abort();
  }, [videoId, job?.status]);

  useEffect(() => {
    if (job && ['COMPLETED', 'FAILED'].includes(job.status)) void loadVideos();
  }, [job?.status, loadVideos]);

  const upload = async (file, cameraCode) => {
    setBusy(true); setError(''); setResult(null);
    try {
      const queued = await passengerSafetyApi.queueVideo(file, cameraCode, 'life_jacket');
      setVideos(current => [queued, ...current.filter(item => item.id !== queued.id)]);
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
      const url = URL.createObjectURL(blob); const link = document.createElement('a');
      link.href = url; link.download = `processed-${result?.video?.original_filename || 'video.mp4'}`;
      link.click(); URL.revokeObjectURL(url);
    } catch (err) { setError(err.message); }
  };

  const summary = result?.video?.summary || job?.summary || {};
  return <SafetyPage title="Life-Jacket Detection & Tracking" subtitle="Upload, process, review, and download jacket-detection videos on this page" icon={LifeBuoy} actions={<select value={videoId} onChange={event => setParams({ video: event.target.value })} className="max-w-72 rounded-lg border border-[#1E293B] bg-[#0B132B] px-3 py-2 text-[10px] text-white"><option value="">Select jacket video</option>{videos.map(video => <option key={video.id} value={video.id}>{video.original_filename} · {video.status}</option>)}</select>}>
    {(error || pollError) && <p className="rounded border border-red-500/30 p-3 text-xs text-red-300">{error || pollError}</p>}
    <div className="grid gap-4 xl:grid-cols-[1.2fr_.8fr]">
      <Panel title="Upload life-jacket video" subtitle="Only passenger tracking and jacket detection run for this upload"><VideoUploadForm onUpload={upload} busy={busy} error="" /></Panel>
      <Panel title="Jacket processing status" subtitle="Processing starts automatically after upload">{job ? <ProcessingProgress job={job} /> : <EmptyState title="No jacket video selected" detail="Upload a video or select an earlier jacket job." />}</Panel>
    </div>
    {job?.status === 'COMPLETED' && result && <><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6"><div className="kpi-card"><div><p className="kpi-label">Unique passengers</p><p className="kpi-value text-cyan-300">{summary.total_unique_passengers ?? summary.tracked_people ?? '—'}</p></div></div><div className="kpi-card"><div><p className="kpi-label">Wearing</p><p className="kpi-value text-emerald-300">{summary.wearing_jackets ?? summary.wearing_life_jacket ?? '—'}</p></div></div><div className="kpi-card"><div><p className="kpi-label">Not wearing</p><p className="kpi-value text-red-300">{summary.not_wearing_jackets ?? summary.not_wearing_life_jacket ?? '—'}</p></div></div><div className="kpi-card"><div><p className="kpi-label">Uncertain</p><p className="kpi-value text-amber-300">{summary.uncertain ?? summary.unknown_status ?? '—'}</p></div></div><div className="kpi-card"><div><p className="kpi-label">Compliance</p><p className="kpi-value text-white">{summary.compliance_pct == null ? 'N/A' : `${summary.compliance_pct}%`}</p></div></div><div className="kpi-card"><div><p className="kpi-label">Safety violations</p><p className="kpi-value text-red-300">{summary.safety_violations ?? summary.not_wearing_life_jacket ?? '—'}</p></div></div></div><Panel title="Processed jacket video" action={<button onClick={download} className="flex items-center gap-1 rounded border border-cyan-500/40 px-2 py-1 text-[9px] font-bold text-cyan-300"><Download className="h-3 w-3" />DOWNLOAD</button>}><VideoPlayer videoId={videoId} /></Panel><Panel title="Latest state per temporary track" subtitle="Green = wearing; red = not wearing; amber = temporally uncertain"><PersonTrackingTable tracks={result.tracks || []} /></Panel></>}
  </SafetyPage>;
}
