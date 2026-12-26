import React from 'react';
import SafetyStatusBadge from './SafetyStatusBadge';

export default function PersonTrackingTable({ tracks = [] }) {
  const latest = [...tracks].reduce((acc, row) => { const previous = acc.get(row.track_id); if (!previous || row.frame_number > previous.frame_number) acc.set(row.track_id, row); return acc; }, new Map());
  return (
    <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Track ID</th><th>Life jacket</th><th>Confidence</th><th>Last timestamp</th><th>Frame</th></tr></thead><tbody>{[...latest.values()].map(row => <tr key={row.track_id}><td className="font-bold text-cyan-300">ID {row.track_id}</td><td><SafetyStatusBadge value={row.life_jacket_status} /></td><td>{(row.confidence * 100).toFixed(1)}%</td><td>{row.timestamp_seconds.toFixed(2)}s</td><td>{row.frame_number}</td></tr>)}</tbody></table>{latest.size === 0 && <p className="py-6 text-center text-[10px] text-slate-500">No tracked people are available for this video.</p>}</div>
  );
}

