import React from 'react';
import SafetyStatusBadge from './SafetyStatusBadge';

export default function IncidentTable({ incidents = [] }) {
  return <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Type</th><th>Detected</th><th>Severity</th><th>Confidence</th><th>Status</th><th>Video</th></tr></thead><tbody>{incidents.map(item => <tr key={item.id}><td className="font-bold text-white">{item.incident_type.replaceAll('_', ' ')}</td><td>{new Date(item.created_at).toLocaleString()}</td><td><SafetyStatusBadge value={item.severity} /></td><td>{item.confidence == null ? '—' : `${(item.confidence * 100).toFixed(1)}%`}</td><td><SafetyStatusBadge value={item.status} /></td><td className="max-w-32 truncate text-slate-400">{item.video_id || '—'}</td></tr>)}</tbody></table>{incidents.length === 0 && <p className="py-6 text-center text-[10px] text-slate-500">No persisted incidents.</p>}</div>;
}

