import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, Line, OrbitControls, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';
import { Box, Crosshair, Map, RotateCcw } from 'lucide-react';
import { DEMO_BERTHS, DEMO_SCENARIO_META, DEMO_VESSELS } from './portScenarioData';
import { playbackSnapshot } from './scenarioModel';
import { simulationTimestamp } from './congestionForecast';
import { buildNavigableRoute, vesselRouteState } from './portNavigation';
import { worldFromWgs84 } from './geoValidation';

const STATUS_COLOR = {
  OCCUPIED: '#ef4444',
  AVAILABLE: '#22c55e',
  RESERVED: '#f59e0b',
  APPROACHING: '#38bdf8',
  MAINTENANCE: '#94a3b8',
  CLOSED: '#64748b',
};

const toWorld = coordinates => worldFromWgs84(coordinates);
const clamp01 = value => Math.max(0, Math.min(1, value));
const smooth = value => {
  const bounded = clamp01(value);
  return bounded * bounded * (3 - 2 * bounded);
};

function ContainerStack({ position, color, levels = 2 }) {
  return <group position={position}>{Array.from({ length: levels }).map((_, level) => (
    <mesh key={level} position={[0, 0.23 + level * 0.42, 0]} castShadow>
      <boxGeometry args={[0.92, 0.36, 0.38]} />
      <meshStandardMaterial color={color} roughness={0.55} metalness={0.2} />
    </mesh>
  ))}</group>;
}

function GantryCrane({ position, active }) {
  const color = active ? '#38bdf8' : '#f59e0b';
  return <group position={position}>
    {[-0.44, 0.44].flatMap(x => [-0.35, 0.35].map(z => (
      <mesh key={`${x}-${z}`} position={[x, 1.15, z]} castShadow>
        <boxGeometry args={[0.08, 2.3, 0.08]} />
        <meshStandardMaterial color={color} metalness={0.6} roughness={0.3} />
      </mesh>
    )))}
    <mesh position={[0, 2.28, 0]} castShadow>
      <boxGeometry args={[1.12, 0.14, 0.8]} />
      <meshStandardMaterial color={color} metalness={0.65} roughness={0.25} />
    </mesh>
    <mesh position={[-0.72, 2.23, 0]} rotation={[0, 0, -0.2]} castShadow>
      <boxGeometry args={[1.35, 0.1, 0.12]} />
      <meshStandardMaterial color={color} metalness={0.65} roughness={0.25} />
    </mesh>
  </group>;
}

function VesselModel({ vessel, assignment, clockHour, berthPosition, selected, highlighted, onSelect }) {
  const groupRef = useRef();
  const berth = DEMO_BERTHS.find(item => item.id === (assignment?.berth_id || vessel.berth));
  const routeState = vesselRouteState(vessel, berth, assignment, clockHour);
  const world = toWorld(routeState.coordinates || vessel.coordinates);
  const desired = [world[0], 0.16, world[2]];
  const desiredRotation = (90 - Number(routeState.heading ?? vessel.heading)) * Math.PI / 180;
  const scheduleStatus = routeState.status;

  useFrame(() => {
    if (!groupRef.current) return;
    groupRef.current.position.lerp(new THREE.Vector3(...desired), 0.12);
    const difference = Math.atan2(Math.sin(desiredRotation - groupRef.current.rotation.y), Math.cos(desiredRotation - groupRef.current.rotation.y));
    groupRef.current.rotation.y += difference * 0.12;
  });

  const color = scheduleStatus === 'APPROACHING' ? STATUS_COLOR.APPROACHING : selected ? '#67e8f9' : vessel.color;
  return <group
    ref={groupRef}
    position={desired}
    rotation={[0, desiredRotation, 0]}
    onClick={event => { event.stopPropagation(); onSelect?.({ type: 'VESSEL', id: vessel.id }); }}
  >
    <mesh castShadow>
      <boxGeometry args={[2.15, 0.4, 0.68]} />
      <meshStandardMaterial color="#172033" metalness={0.65} roughness={0.3} emissive={highlighted ? color : '#000000'} emissiveIntensity={highlighted ? 0.25 : 0} />
    </mesh>
    <mesh position={[1.2, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
      <coneGeometry args={[0.34, 0.62, 8]} />
      <meshStandardMaterial color="#172033" metalness={0.65} roughness={0.3} />
    </mesh>
    <mesh position={[-0.62, 0.48, 0]} castShadow>
      <boxGeometry args={[0.5, 0.54, 0.55]} />
      <meshStandardMaterial color="#e2e8f0" roughness={0.35} />
    </mesh>
    {[-0.05, 0.48].map((x, index) => <mesh key={x} position={[x, 0.4, 0]} castShadow>
      <boxGeometry args={[0.42, 0.32 + index * 0.08, 0.56]} />
      <meshStandardMaterial color={index ? '#f59e0b' : '#0ea5e9'} roughness={0.5} />
    </mesh>)}
    <mesh position={[0, -0.17, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[1.25, selected || highlighted ? 1.48 : 1.34, 30]} />
      <meshBasicMaterial color={color} transparent opacity={selected || highlighted ? 0.8 : 0.34} side={THREE.DoubleSide} />
    </mesh>
    <Html position={[0, 1.15, 0]} center distanceFactor={16} style={{ pointerEvents: 'none' }}>
      <div className={`whitespace-nowrap rounded-md border px-2 py-1 font-mono text-[9px] shadow-xl backdrop-blur ${selected || highlighted ? 'border-cyan-300 bg-cyan-950/95 text-white' : 'border-slate-600 bg-slate-950/90 text-slate-200'}`}>
        <div className="font-black">{vessel.name}</div>
        <div style={{ color }}>{scheduleStatus}{assignment ? ` · ${assignment.berth_id} · ${Number(routeState.sog || 0).toFixed(1)} kn` : ''}</div>
      </div>
    </Html>
  </group>;
}

function CameraDirector({ controlsRef, followVesselId, assignments, clockHour, selectedEvent }) {
  const { camera } = useThree();
  const focusFrames = useRef(0);
  const previousEvent = useRef(null);
  useFrame(() => {
    const selectedVessel = followVesselId ? DEMO_VESSELS.find(vessel => vessel.id === followVesselId) : null;
    let target = null;
    let offset = null;
    if (selectedVessel) {
      const assignment = assignments.find(item => item.vessel_id === selectedVessel.id);
      const berth = DEMO_BERTHS.find(item => item.id === (assignment?.berth_id || selectedVessel.berth));
      const state = vesselRouteState(selectedVessel, berth, assignment, clockHour);
      const world = toWorld(state.coordinates || selectedVessel.coordinates);
      target = new THREE.Vector3(world[0], 0.3, world[2]);
      offset = new THREE.Vector3(-6, 7, 9);
    } else if (selectedEvent) {
      if (previousEvent.current !== selectedEvent.id) { previousEvent.current = selectedEvent.id; focusFrames.current = 80; }
      if (focusFrames.current > 0) {
        const world = toWorld(selectedEvent.coordinates);
        target = new THREE.Vector3(world[0], 0, world[2]);
        offset = new THREE.Vector3(-7, 9, 10);
        focusFrames.current -= 1;
      }
    }
    if (!target || !offset) return;
    camera.position.lerp(target.clone().add(offset), followVesselId ? 0.08 : 0.055);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(target, followVesselId ? 0.12 : 0.08);
      controlsRef.current.update();
    }
  });
  return null;
}

function BerthModel({ berth, position, status, assignedVessel, availabilityText, selected, highlighted, onSelect }) {
  const color = STATUS_COLOR[status] || STATUS_COLOR.AVAILABLE;
  const quayRotation = (90 - Number(berth.heading || 0)) * Math.PI / 180;
  return <group position={position} rotation={[0, quayRotation, 0]}>
    <mesh position={[2.25, 0.18, 0]} receiveShadow castShadow onClick={event => { event.stopPropagation(); onSelect?.({ type: 'BERTH', id: berth.id }); }}>
      <boxGeometry args={[4.6, 0.38, 1.35]} />
      <meshStandardMaterial color={selected ? '#164e63' : '#334155'} roughness={0.72} metalness={0.25} emissive={highlighted ? color : '#000000'} emissiveIntensity={highlighted ? 0.2 : 0} />
    </mesh>
    <mesh position={[-0.15, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} onClick={event => { event.stopPropagation(); onSelect?.({ type: 'BERTH', id: berth.id }); }}>
      <ringGeometry args={[0.38, selected ? 0.72 : 0.6, 28]} />
      <meshBasicMaterial color={color} transparent opacity={0.92} side={THREE.DoubleSide} />
    </mesh>
    <pointLight position={[-0.15, 0.6, 0]} color={color} intensity={selected ? 3 : 1.4} distance={4} />
    <GantryCrane position={[1.15, 0.35, -0.35]} active={status === 'OCCUPIED'} />
    <GantryCrane position={[2.75, 0.35, 0.35]} active={status === 'OCCUPIED'} />
    <Html position={[0, 2.7, 0]} center distanceFactor={15} style={{ pointerEvents: 'none' }}>
      <div className={`min-w-[142px] rounded-lg border px-2 py-1.5 font-mono shadow-2xl backdrop-blur ${selected ? 'border-cyan-300 bg-cyan-950/95' : 'border-slate-700 bg-[#06101f]/95'}`}>
        <div className="flex justify-between gap-2 text-[9px] font-black text-white"><span>{berth.id} · {berth.name}</span><span style={{ color }}>{status}</span></div>
        <div className="mt-0.5 text-[8px] text-slate-300">{assignedVessel?.name || 'No vessel alongside'}</div>
        <div className="text-[7px] text-slate-500">Available {availabilityText}</div>
      </div>
    </Html>
  </group>;
}

function CongestionZone3D({ event, selected, onSelect }) {
  const position = toWorld(event.coordinates);
  const color = event.severity === 'CRITICAL' ? '#ef4444' : event.severity === 'HIGH' ? '#f97316' : event.severity === 'MODERATE' ? '#facc15' : '#22c55e';
  const radius = 1.2 + Math.min(2.4, event.score / 36 + event.affectedVesselIds.length * 0.25);
  return <group position={[position[0], 0.025, position[2]]} onClick={clickEvent => { clickEvent.stopPropagation(); onSelect?.(event); }}>
    <mesh rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[radius, 42]} />
      <meshBasicMaterial color={color} transparent opacity={selected ? 0.34 : 0.18} depthWrite={false} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[radius * 0.8, radius, 42]} />
      <meshBasicMaterial color={color} transparent opacity={selected ? 0.95 : 0.66} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
    <pointLight position={[0, 1.1, 0]} color={color} intensity={selected ? 4 : 1.8} distance={radius * 3.2} />
    <Html position={[0, 0.5, 0]} center distanceFactor={18} style={{ pointerEvents: 'none' }}>
      <div className="whitespace-nowrap rounded-md border px-2 py-1 font-mono text-[8px] font-black shadow-xl backdrop-blur" style={{ borderColor: color, color, background: 'rgba(3,10,24,.9)' }}>{event.locationId} · {event.severity}<div className="text-[7px] font-medium text-slate-300">{event.affectedVesselIds.length} vessels · {event.averageWaitingHours.toFixed(1)}h avg</div></div>
    </Html>
  </group>;
}

function PortScene({ assignments, clockHour, selectedCause, selectedFeature, selectedAllocation, snapshot, onSelectFeature, congestionEvents, selectedEventId, onSelectEvent }) {
  const berthPositions = useMemo(() => Object.fromEntries(DEMO_BERTHS.map(berth => [berth.id, toWorld(berth.coordinates)])), []);
  const assignmentByVessel = useMemo(() => Object.fromEntries(assignments.map(item => [item.vessel_id, item])), [assignments]);
  const assignmentByBerth = useMemo(() => Object.fromEntries(assignments.map(item => [item.berth_id, item])), [assignments]);

  const berthState = berth => {
    const activeVesselId = snapshot?.berthOccupancy?.[berth.id];
    const allocation = assignmentByBerth[berth.id];
    if (activeVesselId) return { status: 'OCCUPIED', vesselId: activeVesselId, availableAt: allocation?.end_hour ?? berth.availableFromHours };
    if (berth.status === 'MAINTENANCE' && clockHour < (berth.maintenanceEndHours || Infinity)) return { status: 'MAINTENANCE', vesselId: null, availableAt: berth.maintenanceEndHours };
    if (allocation && clockHour < allocation.start_hour) return { status: 'RESERVED', vesselId: allocation.vessel_id, availableAt: allocation.end_hour };
    if (!snapshot && berth.status === 'OCCUPIED') return { status: 'OCCUPIED', vesselId: berth.assignedVesselId, availableAt: berth.availableFromHours };
    if (!snapshot && berth.status === 'RESERVED') return { status: 'RESERVED', vesselId: berth.assignedVesselId, availableAt: berth.availableFromHours };
    return { status: 'AVAILABLE', vesselId: null, availableAt: clockHour };
  };

  return <>
    <color attach="background" args={['#020817']} />
    <fog attach="fog" args={['#071426', 22, 58]} />
    <ambientLight intensity={0.58} />
    <hemisphereLight args={['#9bdcff', '#07111f', 0.78]} />
    <directionalLight position={[18, 26, 12]} intensity={1.7} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} />
    <pointLight position={[-10, 8, 8]} color="#0ea5e9" intensity={2.2} distance={32} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.24, 0]} receiveShadow>
      <planeGeometry args={[90, 70, 1, 1]} />
      <meshStandardMaterial color="#06203a" roughness={0.24} metalness={0.65} />
    </mesh>
    <mesh position={[10.5, 0, 0]} receiveShadow>
      <boxGeometry args={[14, 0.44, 42]} />
      <meshStandardMaterial color="#1e293b" roughness={0.82} />
    </mesh>
    {Array.from({ length: 7 }).flatMap((_, row) => Array.from({ length: 5 }).map((__, column) => (
      <ContainerStack key={`${row}-${column}`} position={[7.2 + column * 1.05, 0.22, -9 + row * 3]} color={['#0ea5e9', '#f59e0b', '#ef4444', '#10b981'][(row + column) % 4]} levels={1 + ((row + column) % 3)} />
    )))}
    <mesh position={[14, 1.4, 10]} castShadow>
      <boxGeometry args={[5.4, 2.8, 4.4]} />
      <meshStandardMaterial color="#334155" roughness={0.68} />
    </mesh>
    <mesh position={[14, 3.0, 10]}>
      <boxGeometry args={[5.55, 0.35, 4.55]} />
      <meshStandardMaterial color="#0f172a" metalness={0.45} />
    </mesh>

    {congestionEvents.map(event => <CongestionZone3D key={event.id} event={event} selected={selectedEventId === event.id} onSelect={onSelectEvent} />)}

    {assignments.map(item => {
      const vessel = DEMO_VESSELS.find(candidate => candidate.id === item.vessel_id);
      const berthPosition = berthPositions[item.berth_id];
      if (!vessel || !berthPosition) return null;
      const berth = DEMO_BERTHS.find(candidate => candidate.id === item.berth_id);
      const state = vesselRouteState(vessel, berth, item, clockHour);
      if (state.animationBlocked) return null;
      const points = buildNavigableRoute(vessel, berth).map(coordinates => { const point = toWorld(coordinates); return [point[0], 0.08, point[2]]; });
      return <Line key={`${item.vessel_id}-${item.berth_id}`} points={points} color={clockHour < item.start_hour ? '#38bdf8' : '#22c55e'} lineWidth={1.25} dashed dashScale={0.35} dashSize={0.3} gapSize={0.22} transparent opacity={0.72} />;
    })}

    {DEMO_BERTHS.map(berth => {
      const state = berthState(berth);
      const assignedVessel = DEMO_VESSELS.find(vessel => vessel.id === state.vesselId);
      return <BerthModel
        key={berth.id}
        berth={berth}
        position={berthPositions[berth.id]}
        status={state.status}
        assignedVessel={assignedVessel}
        availabilityText={state.availableAt <= clockHour ? 'now' : `T+${Number(state.availableAt).toFixed(1)}h`}
        selected={(selectedFeature?.type === 'BERTH' && selectedFeature.id === berth.id) || selectedAllocation?.berthId === berth.id}
        highlighted={selectedCause?.berths?.includes(berth.id)}
        onSelect={onSelectFeature}
      />;
    })}

    {DEMO_VESSELS.map(vessel => {
      const assignment = assignmentByVessel[vessel.id];
      const berthPosition = berthPositions[assignment?.berth_id || vessel.berth];
      return <VesselModel
        key={vessel.id}
        vessel={vessel}
        assignment={assignment}
        clockHour={clockHour}
        berthPosition={berthPosition}
        selected={(selectedFeature?.type === 'VESSEL' && selectedFeature.id === vessel.id) || selectedAllocation?.vesselId === vessel.id}
        highlighted={selectedCause?.vessels?.includes(vessel.id)}
        onSelect={onSelectFeature}
      />;
    })}
  </>;
}

function ControlButton({ active, disabled, onClick, icon: Icon, label }) {
  return <button type="button" disabled={disabled} onClick={onClick} className={`flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[8px] font-black tracking-wide transition disabled:cursor-not-allowed disabled:opacity-35 ${active ? 'border-cyan-300 bg-cyan-400 text-slate-950' : 'border-slate-700 bg-slate-950/80 text-slate-200 hover:border-cyan-500/60'}`}><Icon className="h-3.5 w-3.5" />{label}</button>;
}

export default function Port4DTwin({
  assignments = [], result, scheduleMode = 'baseline', selectedCause, selectedFeature, selectedAllocation, onSelectFeature,
  congestionEvents = [], selectedEventId, onSelectEvent,
  progress = 0, clockHour = 0, playbackState = 'stopped', playbackSpeed = 1,
  onPlay, onPause, onReset, onSeek, onSpeedChange, onShowSatellite,
}) {
  const [cameraReset, setCameraReset] = useState(0);
  const [followSelected, setFollowSelected] = useState(false);
  const controlsRef = useRef();
  const windowHours = Number(result?.optimized_metrics?.measurement_window_hours || result?.baseline_metrics?.measurement_window_hours || DEMO_SCENARIO_META.measurementWindowHours);
  const sceneSnapshot = useMemo(() => playbackSnapshot({ assignments }, clockHour), [assignments, clockHour]);
  const selectedBerth = selectedFeature?.type === 'BERTH' ? DEMO_BERTHS.find(berth => berth.id === selectedFeature.id) : null;
  const selectedVesselFeature = selectedFeature?.type === 'VESSEL' ? DEMO_VESSELS.find(vessel => vessel.id === selectedFeature.id) : null;
  const selectedAssignment = selectedBerth ? assignments.find(item => item.berth_id === selectedBerth.id) : null;
  const selectedVessel = selectedAssignment ? DEMO_VESSELS.find(vessel => vessel.id === selectedAssignment.vessel_id) : DEMO_VESSELS.find(vessel => vessel.id === selectedBerth?.assignedVesselId);
  const selectedOccupied = selectedBerth ? Boolean(sceneSnapshot.berthOccupancy[selectedBerth.id]) : false;
  const selectedVesselAssignment = selectedVesselFeature ? assignments.find(item => item.vessel_id === selectedVesselFeature.id) : null;
  const selectedVesselBerth = selectedVesselFeature ? DEMO_BERTHS.find(item => item.id === (selectedVesselAssignment?.berth_id || selectedVesselFeature.berth)) : null;
  const selectedVesselRouteState = selectedVesselFeature ? vesselRouteState(selectedVesselFeature, selectedVesselBerth, selectedVesselAssignment, clockHour) : null;
  const selectedVesselStatus = selectedVesselRouteState?.status || (selectedVesselFeature ? sceneSnapshot.vesselStatuses[selectedVesselFeature.id] || selectedVesselFeature.status : null);
  const selectedEvent = congestionEvents.find(event => event.id === selectedEventId) || null;

  useEffect(() => {
    if (selectedAllocation?.vesselId) setFollowSelected(true);
  }, [selectedAllocation]);
  const resetPortView = () => {
    setFollowSelected(false);
    setCameraReset(value => value + 1);
  };

  return <section className="relative h-full min-h-[610px] overflow-hidden rounded-xl border border-cyan-500/25 bg-[#020817] shadow-[0_20px_55px_rgba(0,0,0,.52)]">
    <Canvas key={cameraReset} shadows dpr={[1, 1.7]} gl={{ antialias: true }}>
      <PerspectiveCamera makeDefault position={[-21, 23, 27]} fov={46} />
      <OrbitControls ref={controlsRef} enableDamping dampingFactor={0.08} enablePan enableRotate enableZoom minDistance={9} maxDistance={62} maxPolarAngle={Math.PI / 2.04} target={[0, 0, 1]} />
      <CameraDirector controlsRef={controlsRef} followVesselId={followSelected ? selectedVesselFeature?.id : null} assignments={assignments} clockHour={clockHour} selectedEvent={selectedEvent} />
      <PortScene assignments={assignments} clockHour={clockHour} selectedCause={selectedCause} selectedFeature={selectedFeature} selectedAllocation={selectedAllocation} snapshot={sceneSnapshot} onSelectFeature={onSelectFeature} congestionEvents={congestionEvents} selectedEventId={selectedEventId} onSelectEvent={onSelectEvent} />
    </Canvas>

    <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-start justify-between gap-3">
      <div className="rounded-xl border border-cyan-500/35 bg-[#06101f]/92 px-3 py-2 shadow-xl backdrop-blur-xl">
        <div className="flex items-center gap-2 text-[10px] font-black tracking-wider text-white"><Box className="h-4 w-4 text-cyan-300" />PORT OF COLOMBO · 4D OPERATIONS TWIN</div>
        <div className="mt-1 flex flex-wrap gap-x-3 text-[7px] font-bold text-slate-400"><span className="text-amber-300">SIMULATED 3D GEOMETRY</span><span>CONSTRAINT-VALIDATED SCHEDULE</span><span className="text-cyan-300">LK4001-ALIGNED DEMO WATER ROUTES</span><span>MODE · {scheduleMode.toUpperCase()}</span><span>{DEMO_SCENARIO_META.generatedAt}</span></div>
      </div>
      <div className="pointer-events-auto flex flex-wrap justify-end gap-1.5 rounded-lg border border-slate-700/70 bg-[#06101f]/90 p-1.5 shadow-xl backdrop-blur-xl">
        <ControlButton onClick={onShowSatellite} icon={Map} label="SATELLITE" />
        <ControlButton disabled={!selectedVesselFeature} active={followSelected} onClick={() => setFollowSelected(value => !value)} icon={Crosshair} label={followSelected ? 'FOLLOWING' : 'FOLLOW VESSEL'} />
        <ControlButton onClick={resetPortView} icon={RotateCcw} label="RESET TO PORT" />
      </div>
    </div>

    <div className="pointer-events-none absolute left-3 top-[72px] z-10 flex flex-wrap gap-2 rounded-lg border border-slate-700/70 bg-[#06101f]/90 px-2.5 py-1.5 font-mono text-[7px] shadow-xl backdrop-blur-xl">
      <span className="text-red-300">● OCCUPIED</span><span className="text-emerald-300">● FREE</span><span className="text-orange-300">● RESERVED</span><span className="text-sky-300">● APPROACHING</span><span className="text-slate-400">DRAG ROTATE · WHEEL ZOOM · RIGHT-DRAG PAN</span>
    </div>

    {selectedBerth && <div className="absolute right-3 top-[74px] z-10 w-64 rounded-xl border border-cyan-500/40 bg-[#06101f]/95 p-3 font-mono shadow-2xl backdrop-blur-xl">
      <div className="flex items-center justify-between"><span className="text-[10px] font-black text-white">{selectedBerth.id} · {selectedBerth.name}</span><span className={`text-[8px] font-black ${selectedOccupied ? 'text-red-300' : selectedAssignment ? 'text-orange-300' : 'text-emerald-300'}`}>{selectedOccupied ? 'OCCUPIED' : selectedAssignment ? 'RESERVED' : 'FREE'}</span></div>
      <div className="mt-2 space-y-1 text-[8px] text-slate-300"><div>Assigned vessel: <b className="text-cyan-200">{selectedVessel?.name || 'None'}</b></div><div>Available: <b className="text-white">{selectedOccupied || selectedAssignment ? `T+${Number(selectedAssignment?.end_hour ?? selectedBerth.availableFromHours).toFixed(1)}h` : 'Now'}</b></div><div>Depth / max LOA: <b className="text-white">{selectedBerth.depth}m / {selectedBerth.maxLength}m</b></div><div className="text-amber-200">Chart and satellite-aligned demonstration berth</div></div>
    </div>}
    {selectedVesselFeature && <div className="absolute right-3 top-[74px] z-10 w-64 rounded-xl border border-cyan-500/40 bg-[#06101f]/95 p-3 font-mono shadow-2xl backdrop-blur-xl">
      <div className="flex items-center justify-between"><span className="text-[10px] font-black text-white">{selectedVesselFeature.name}</span><span className={`text-[8px] font-black ${['WAITING', 'DELAYED'].includes(selectedVesselStatus) ? 'text-red-300' : selectedVesselStatus === 'APPROACHING' ? 'text-sky-300' : 'text-emerald-300'}`}>{selectedVesselStatus}</span></div>
      <div className="mt-2 space-y-1 text-[8px] text-slate-300"><div>ID: <b className="text-white">{selectedVesselFeature.imo}</b></div><div>Type: <b className="text-white">{selectedVesselFeature.vesselType}</b></div><div>Validated simulated position: <b className="text-white">{selectedVesselFeature.coordinates[1].toFixed(5)}, {selectedVesselFeature.coordinates[0].toFixed(5)}</b></div><div>SOG / COG / heading: <b className="text-white">{selectedVesselFeature.sog.toFixed(1)} kn / {selectedVesselFeature.cog}° / {selectedVesselFeature.heading}°</b></div><div>LOA / beam / draft: <b className="text-white">{selectedVesselFeature.length}m / {selectedVesselFeature.beam}m / {selectedVesselFeature.draft}m</b></div><div>Waiting duration: <b className="text-orange-200">{Number(selectedVesselAssignment?.wait_hours ?? selectedVesselFeature.waitingHours).toFixed(1)}h</b></div><div>Assigned berth: <b className="text-cyan-200">{selectedVesselAssignment?.berth_id || selectedVesselFeature.berth || 'None'}</b></div><div>Estimated docking: <b className="text-white">{selectedVesselAssignment ? `T+${selectedVesselAssignment.start_hour.toFixed(1)}h` : selectedVesselFeature.eta}</b></div><div>Position source: <b className="text-amber-200">{selectedVesselFeature.positionSource}</b></div>{selectedVesselRouteState?.animationBlocked && <div className="text-red-300">Route animation withheld: navigation geometry is unverified.</div>}<div>Congestion: <b className={selectedCause?.vessels?.includes(selectedVesselFeature.id) ? 'text-red-300' : 'text-emerald-300'}>{selectedCause?.vessels?.includes(selectedVesselFeature.id) ? 'AFFECTED' : 'NORMAL'}</b></div></div>
    </div>}

  </section>;
}
