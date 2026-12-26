import { useCallback, useEffect, useState } from 'react';
import passengerSafetyApi from '../../services/passengerSafetyApi';

export default function useCommandCenter(intervalMs = 15000) {
  const [data, setData] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const refresh = useCallback(async (signal) => { try { const payload = await passengerSafetyApi.commandCenter(signal); setData(payload); setError(''); } catch (err) { if (err.name !== 'AbortError') setError(err.message); } finally { setLoading(false); } }, []);
  useEffect(() => { const controller = new AbortController(); refresh(controller.signal); const timer = setInterval(() => refresh(controller.signal), intervalMs); return () => { clearInterval(timer); controller.abort(); }; }, [intervalMs, refresh]);
  return { data, loading, error, refresh: () => refresh() };
}

