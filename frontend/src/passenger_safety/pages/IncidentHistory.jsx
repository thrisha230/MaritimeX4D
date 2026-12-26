import React, { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import passengerSafetyApi from '../../services/passengerSafetyApi';
import IncidentTable from '../components/IncidentTable';
import SafetyPage, { Panel } from '../components/SafetyPage';

export default function IncidentHistory() {
  const [incidents, setIncidents] = useState([]); const [error, setError] = useState('');
  useEffect(() => { const controller = new AbortController(); passengerSafetyApi.incidents(500, controller.signal).then(setIncidents).catch(err => { if (err.name !== 'AbortError') setError(err.message); }); return () => controller.abort(); }, []);
  return <SafetyPage title="Passenger Safety Incident History" subtitle="Audit view distinguishing AI detections from operator-acknowledged incidents" icon={FileText}>{error && <p className="rounded border border-red-500/30 p-3 text-xs text-red-300">{error}</p>}<Panel title={`${incidents.length} persisted incident${incidents.length === 1 ? '' : 's'}`}><IncidentTable incidents={incidents} /></Panel></SafetyPage>;
}

