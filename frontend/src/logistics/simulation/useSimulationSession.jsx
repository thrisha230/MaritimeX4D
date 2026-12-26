import { useCallback, useState } from 'react';

const clone = value => {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
};

export default function useSimulationSession() {
  const [session, setSession] = useState({
    isActive: false,
    liveSnapshot: null,
    initialParameters: null,
    parameters: null,
    approval: null,
  });

  const startSimulation = useCallback((liveState, parameters) => {
    setSession({
      isActive: true,
      liveSnapshot: clone(liveState),
      initialParameters: clone(parameters),
      parameters: clone(parameters),
      approval: null,
    });
  }, []);

  const updateParameters = useCallback(update => {
    setSession(previous => ({
      ...previous,
      parameters: {
        ...previous.parameters,
        ...(typeof update === 'function' ? update(previous.parameters) : update),
      },
      approval: null,
    }));
  }, []);

  const resetSimulation = useCallback(() => {
    setSession(previous => ({
      ...previous,
      parameters: clone(previous.initialParameters),
      approval: null,
    }));
  }, []);

  const exitSimulation = useCallback(() => {
    setSession({ isActive: false, liveSnapshot: null, initialParameters: null, parameters: null, approval: null });
  }, []);

  const approveSimulation = useCallback(summary => {
    setSession(previous => ({ ...previous, approval: { ...clone(summary), approvedAt: new Date().toISOString() } }));
  }, []);

  return { ...session, startSimulation, updateParameters, resetSimulation, exitSimulation, approveSimulation };
}
