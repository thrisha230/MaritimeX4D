import React, { useState } from 'react';
import { connectLocalSafety, disconnectLocalSafety, hasLocalSafetyConnection, usesLocalVideoProcessing } from '../../services/passengerSafetyApi';

export default function LocalVideoConnection({ children }) {
  const [connected, setConnected] = useState(hasLocalSafetyConnection);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!usesLocalVideoProcessing()) return children;

  async function connect(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await connectLocalSafety(username, password);
      setPassword('');
      setConnected(true);
    } catch (err) {
      setError(err instanceof TypeError ? 'Cannot reach the local processor on port 8000. Start the local backend and allow local network access in your browser.' : err.message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="space-y-2">
    <div className="mx-4 mt-4 rounded-lg border border-cyan-500/30 bg-[#0B132B] p-4 text-xs text-slate-200">
      {connected ? <div className="flex items-center justify-between gap-3"><span>Local video processing connected on this PC.</span><button className="text-cyan-300" onClick={() => { disconnectLocalSafety(); setConnected(false); }}>Reconnect</button></div> : <form onSubmit={connect} className="space-y-3">
        <h2 className="font-bold text-cyan-300">Connect local video processor</h2>
        <p>Sign in to your local MaritimeX backend. Video processing runs on this PC while you use the live site.</p>
        <div className="flex flex-wrap gap-2">
          <input required autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} placeholder="Local username" className="rounded border border-slate-700 bg-[#070D1E] p-2" />
          <input required type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Local password" className="rounded border border-slate-700 bg-[#070D1E] p-2" />
          <button disabled={busy} className="rounded bg-cyan-500 px-4 py-2 font-bold text-slate-950">{busy ? 'Connecting…' : 'Connect'}</button>
        </div>
        {error && <p className="text-red-300">{error}</p>}
      </form>}
    </div>
    {connected && children}
  </div>;
}
