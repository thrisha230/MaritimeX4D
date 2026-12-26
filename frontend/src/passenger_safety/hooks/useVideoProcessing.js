import { useEffect, useState } from 'react';
import passengerSafetyApi from '../../services/passengerSafetyApi';

const terminalStatuses = new Set(['COMPLETED', 'FAILED', 'UNAVAILABLE']);

export default function useVideoProcessing(videoId) {
  const [job, setJob] = useState(null);
  const [failure, setFailure] = useState(null);

  useEffect(() => {
    if (!videoId) return undefined;
    const controller = new AbortController();
    let timer;

    const poll = async () => {
      try {
        const payload = await passengerSafetyApi.videoStatus(videoId, controller.signal);
        if (controller.signal.aborted) return;
        setJob(payload);
        setFailure(null);
        if (!terminalStatuses.has(payload.status)) timer = setTimeout(poll, 2000);
      } catch (err) {
        if (controller.signal.aborted) return;
        setFailure({ videoId, message: err.message });
        if (!err.status || err.status === 429 || err.status >= 500) {
          timer = setTimeout(poll, 4000);
        }
      }
    };

    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [videoId]);

  return {
    job: job?.id === videoId ? job : null,
    error: failure?.videoId === videoId ? failure.message : '',
  };
}
