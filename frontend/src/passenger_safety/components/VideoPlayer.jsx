import React, { useEffect, useState } from 'react';
import passengerSafetyApi from '../../services/passengerSafetyApi';

export default function VideoPlayer({ videoId }) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!videoId) return undefined;
    setUrl('');
    setError('');
    const controller = new AbortController(); let objectUrl = '';
    passengerSafetyApi.downloadProcessedVideo(videoId, controller.signal)
      .then(blob => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [videoId]);
  if (error) return <p className="rounded border border-red-500/30 p-3 text-[10px] text-red-300">{error}</p>;
  if (!url) return <div className="flex aspect-video items-center justify-center rounded-lg bg-black text-[10px] text-slate-500">Loading protected processed video…</div>;
  return <video key={url} src={url} controls autoPlay muted playsInline preload="metadata" onError={() => setError('The browser could not play the processed video. Use Download to save the file.')} className="aspect-video w-full rounded-lg bg-black object-contain" />;
}
