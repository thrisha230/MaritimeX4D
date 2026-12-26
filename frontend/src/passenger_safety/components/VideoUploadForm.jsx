import React, { useEffect, useState } from 'react';
import { UploadCloud, Video } from 'lucide-react';

export default function VideoUploadForm({ onUpload, busy, error }) {
  const [file, setFile] = useState(null);
  const [cameraCode, setCameraCode] = useState('');
  const [preview, setPreview] = useState('');
  useEffect(() => {
    if (!file) { setPreview(''); return undefined; }
    const url = URL.createObjectURL(file); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); if (file) onUpload(file, cameraCode); }}>
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-cyan-500/40 bg-cyan-950/10 px-5 py-8 text-center hover:border-cyan-400">
        <UploadCloud className="mb-2 h-8 w-8 text-cyan-300" />
        <span className="text-xs font-bold text-white">Select an MP4, AVI, or MOV passenger-safety video</span>
        <span className="mt-1 text-[10px] text-slate-500">The backend validates size and format before queuing the job.</span>
        <input type="file" accept="video/mp4,video/x-msvideo,video/quicktime,.mp4,.avi,.mov" className="hidden" onChange={(event) => setFile(event.target.files?.[0] || null)} />
      </label>
      {preview && <video src={preview} controls className="max-h-64 w-full rounded-lg bg-black object-contain" />}
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <input value={cameraCode} onChange={(event) => setCameraCode(event.target.value)} placeholder="Camera code (optional, required for zone mapping)" className="rounded-lg border border-[#1E293B] bg-[#070D1E] px-3 py-2 text-xs text-white outline-none focus:border-cyan-500" />
        <button disabled={!file || busy} className="flex items-center justify-center gap-2 rounded-lg bg-emerald-400 px-5 py-2 text-xs font-black text-[#070D1E] disabled:cursor-not-allowed disabled:opacity-40"><Video className="h-4 w-4" />{busy ? 'UPLOADING…' : 'UPLOAD & PROCESS'}</button>
      </div>
      {file && <p className="text-[10px] text-slate-400">Selected: {file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB</p>}
      {error && <p className="rounded border border-red-500/30 bg-red-950/30 p-2 text-[10px] text-red-300">{error}</p>}
    </form>
  );
}
