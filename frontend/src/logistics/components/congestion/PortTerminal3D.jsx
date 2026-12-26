import React, { useRef, useState, useMemo, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Text, Html, PerspectiveCamera, Sky } from '@react-three/drei';
import * as THREE from 'three';
import {
  Anchor, CheckCircle2, AlertTriangle, ArrowRight,
  Maximize2, Eye, Compass, RotateCcw, Ship, Crosshair,
  Layers, Sliders, Play, Clock, Sparkles
} from 'lucide-react';

// ── Realistic Trochoidal Water Simulation ──────────────────────────────────────
function TerminalWater() {
  const meshRef = useRef();

  useFrame((state) => {
    if (meshRef.current) {
      const time = state.clock.getElapsedTime();
      const pos = meshRef.current.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i);
        const v = pos.getY(i);
        const z = Math.sin(u * 0.15 + time * 1.2) * 0.12 +
                  Math.cos(v * 0.12 + time * 0.9) * 0.10;
        pos.setZ(i, z);
      }
      meshRef.current.geometry.computeVertexNormals();
      pos.needsUpdate = true;
    }
  });

  return (
    <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.15, 0]} receiveShadow>
      <planeGeometry args={[120, 100, 48, 48]} />
      <meshStandardMaterial
        color="#061A35"
        roughness={0.15}
        metalness={0.85}
        transparent
        opacity={0.94}
      />
    </mesh>
  );
}

// ── Detailed 3D Container Ship Moored at Pier ──────────────────────────────────
function MooredContainerShip({
  vesselName = 'CONTAINER VESSEL',
  isNewlyAllocated = false,
  length = 3.6,
  hullColor = '#1E293B',
  stackColors = ['#00F0FF', '#F59E0B', '#EF4444']
}) {
  const shipGroup = useRef();

  useFrame((state) => {
    if (shipGroup.current) {
      const t = state.clock.getElapsedTime();
      // Gentle harbour swell motion (subtle roll & heave)
      shipGroup.current.position.y = Math.sin(t * 1.5) * 0.03;
      shipGroup.current.rotation.z = Math.sin(t * 1.2) * 0.008;
    }
  });

  return (
    <group ref={shipGroup}>
      {/* Main Keel & Hull */}
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[length, 0.65, 1.05]} />
        <meshStandardMaterial color={hullColor} metalness={0.65} roughness={0.35} />
      </mesh>

      {/* Aerodynamic Bulbous Bow */}
      <mesh position={[length / 2 + 0.45, 0.45, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.52, 0.9, 10]} />
        <meshStandardMaterial color="#0F172A" metalness={0.8} roughness={0.25} />
      </mesh>

      {/* Stern Transom */}
      <mesh position={[-length / 2 - 0.15, 0.5, 0]}>
        <boxGeometry args={[0.3, 0.55, 0.95]} />
        <meshStandardMaterial color={hullColor} metalness={0.65} roughness={0.35} />
      </mesh>

      {/* Multi-Tier Container Stacks */}
      <mesh position={[0.7, 1.05, 0]} castShadow>
        <boxGeometry args={[1.3, 0.65, 0.88]} />
        <meshStandardMaterial color={stackColors[0]} metalness={0.3} roughness={0.5} />
      </mesh>
      <mesh position={[-0.4, 1.1, 0]} castShadow>
        <boxGeometry args={[1.0, 0.72, 0.88]} />
        <meshStandardMaterial color={stackColors[1]} metalness={0.3} roughness={0.5} />
      </mesh>
      <mesh position={[-1.25, 0.98, 0]} castShadow>
        <boxGeometry args={[0.7, 0.5, 0.88]} />
        <meshStandardMaterial color={stackColors[2]} metalness={0.3} roughness={0.5} />
      </mesh>

      {/* Bridge / Wheelhouse Superstructure */}
      <mesh position={[-1.45, 1.5, 0]} castShadow>
        <boxGeometry args={[0.45, 0.85, 0.76]} />
        <meshStandardMaterial color="#F8FAFC" metalness={0.4} roughness={0.3} />
      </mesh>
      {/* Navigation Bridge Windows */}
      <mesh position={[-1.22, 1.72, 0]}>
        <boxGeometry args={[0.04, 0.18, 0.66]} />
        <meshBasicMaterial color="#00F0FF" />
      </mesh>
      {/* Exhaust Funnel */}
      <mesh position={[-1.75, 1.9, 0]}>
        <cylinderGeometry args={[0.08, 0.11, 0.5, 8]} />
        <meshStandardMaterial color="#EF4444" metalness={0.5} />
      </mesh>

      {/* Mooring Lines (Thick Hawsers to Pier Bollards) */}
      <mesh position={[length / 2 - 0.2, 0.55, 0.7]} rotation={[0, 0.35, 0.2]}>
        <cylinderGeometry args={[0.02, 0.02, 1.1, 6]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.9} />
      </mesh>
      <mesh position={[-length / 2 + 0.3, 0.55, 0.7]} rotation={[0, -0.35, 0.2]}>
        <cylinderGeometry args={[0.02, 0.02, 1.1, 6]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.9} />
      </mesh>

      {/* Newly Allocated Emerald Glow Ripple */}
      {isNewlyAllocated && (
        <group position={[0, -0.05, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[2.2, 2.7, 32]} />
            <meshBasicMaterial color="#10B981" transparent opacity={0.65} side={THREE.DoubleSide} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[length / 2 + 0.2, length / 2 + 0.6, 32]} />
            <meshBasicMaterial color="#00F0FF" transparent opacity={0.45} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}
    </group>
  );
}

// ── 3D STS (Ship-To-Shore) Gantry Crane with Dynamic Booms ─────────────────────
function STSGantryCrane({
  position = [0, 0, 0],
  isWorking = true,
  isAllocated = false,
  craneColor = '#F59E0B'
}) {
  // Boom angle: lowered over ship if working or allocated, raised 45° if standby
  const boomAngle = (isWorking || isAllocated) ? 0 : -Math.PI / 4.5;

  return (
    <group position={position}>
      {/* 4 Heavy Steel Tubular Portal Legs */}
      <mesh position={[-0.6, 2.0, -0.6]} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 4.0, 8]} />
        <meshStandardMaterial color={craneColor} metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0.6, 2.0, -0.6]} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 4.0, 8]} />
        <meshStandardMaterial color={craneColor} metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[-0.6, 2.0, 0.6]} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 4.0, 8]} />
        <meshStandardMaterial color={craneColor} metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0.6, 2.0, 0.6]} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 4.0, 8]} />
        <meshStandardMaterial color={craneColor} metalness={0.6} roughness={0.35} />
      </mesh>

      {/* Main Upper Crossbeam Frame */}
      <mesh position={[0, 4.0, 0]} castShadow>
        <boxGeometry args={[1.5, 0.45, 1.4]} />
        <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.4} />
      </mesh>

      {/* A-Frame Tower Apex */}
      <mesh position={[0, 5.2, -0.2]} castShadow>
        <boxGeometry args={[0.8, 2.0, 0.6]} />
        <meshStandardMaterial color={craneColor} metalness={0.5} roughness={0.4} />
      </mesh>

      {/* Outbound Cantilever Boom Extending over Ship Berth */}
      <group position={[0, 4.1, 0.7]} rotation={[boomAngle, 0, 0]}>
        <mesh position={[0, 0, 2.6]} castShadow>
          <boxGeometry args={[0.55, 0.4, 5.2]} />
          <meshStandardMaterial color="#EF4444" metalness={0.5} roughness={0.35} />
        </mesh>
        {/* Trolley & Spreader Spreader Hoist */}
        <mesh position={[0, -0.4, 2.8]}>
          <boxGeometry args={[0.5, 0.3, 0.6]} />
          <meshStandardMaterial color="#00F0FF" />
        </mesh>
        {/* Suspended Hoist Wire Rope */}
        {(isWorking || isAllocated) && (
          <mesh position={[0, -1.2, 2.8]}>
            <cylinderGeometry args={[0.015, 0.015, 1.4, 4]} />
            <meshStandardMaterial color="#94A3B8" />
          </mesh>
        )}
      </group>

      {/* Backstay Counterweight Arm */}
      <mesh position={[0, 4.2, -1.8]} castShadow>
        <boxGeometry args={[0.55, 0.4, 2.4]} />
        <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0, 4.2, -2.8]} castShadow>
        <boxGeometry args={[1.1, 0.8, 0.9]} />
        <meshStandardMaterial color="#475569" metalness={0.4} />
      </mesh>
    </group>
  );
}

// ── Camera Controller Rig for Cinematic Lerp Zoom on Allocated/Selected Berths ──
function CameraRig({ focusedBerthIndex, totalBerths, resetCount, controlsRef }) {
  const { camera } = useThree();

  useEffect(() => {
    if (controlsRef && controlsRef.current) {
      if (focusedBerthIndex !== null && focusedBerthIndex >= 0) {
        const spacing = 7.6;
        const posX = (focusedBerthIndex - (totalBerths - 1) / 2) * spacing;
        controlsRef.current.target.set(posX, 1.2, 0);
        camera.position.set(posX, 5.8, 11.8);
        controlsRef.current.update();
      } else {
        controlsRef.current.target.set(0, 1, 0);
        camera.position.set(0, 16, 24);
        controlsRef.current.update();
      }
    }
  }, [focusedBerthIndex, totalBerths, resetCount, controlsRef, camera]);

  return null;
}

// ── Single 3D Berth Slot Unit (Pier + Crane + Mooring + Ship/Empty Hologram) ───
function BerthSlot3D({
  berth,
  index,
  totalBerths,
  isSelected,
  isAllocatedByMe,
  allocatedVessel,
  allocationVesselName,
  isAllocating,
  onSelectBerth,
  onQuickAllocate,
  onDeallocateBerth
}) {
  const normalizedStatus = (berth.status || '').toUpperCase();
  const isAvailable = normalizedStatus === 'AVAILABLE' && !isAllocatedByMe;
  const isUnavailable = normalizedStatus === 'MAINTENANCE' || normalizedStatus === 'CLOSED';
  const isOccupied = !isAvailable && !isUnavailable;

  // Spatial alignment along the linear Quay wall:
  const spacing = 7.6;
  const posX = (index - (totalBerths - 1) / 2) * spacing;
  const quayZ = -4.0;
  const waterSlotZ = 0.5;

  const currentVesselName = isAllocatedByMe
    ? (allocatedVessel?.name || 'ALLOCATED VESSEL')
    : (berth.vessel && berth.vessel !== '—' && berth.vessel !== '--' ? berth.vessel : null);

  return (
    <group position={[posX, 0, 0]}>
      {/* ── Concrete Pier Segment ── */}
      <mesh position={[0, 0.45, quayZ]} castShadow receiveShadow>
        <boxGeometry args={[spacing - 0.3, 0.9, 6.5]} />
        <meshStandardMaterial color="#1E293B" metalness={0.4} roughness={0.7} />
      </mesh>

      {/* Pier Edge Safety Stripe (Yellow & Black Hatching) */}
      <mesh position={[0, 0.92, quayZ + 3.2]}>
        <boxGeometry args={[spacing - 0.4, 0.04, 0.22]} />
        <meshBasicMaterial color={isAvailable ? '#10B981' : isAllocatedByMe ? '#00F0FF' : '#F59E0B'} />
      </mesh>

      {/* Cast Iron Mooring Bollards */}
      {[-2.2, 0, 2.2].map((bx) => (
        <mesh key={bx} position={[bx, 1.05, quayZ + 3.0]} castShadow>
          <cylinderGeometry args={[0.08, 0.11, 0.35, 12]} />
          <meshStandardMaterial color="#0F172A" metalness={0.9} roughness={0.2} />
        </mesh>
      ))}

      {/* STS Gantry Crane along quay rails */}
      <STSGantryCrane
        position={[0, 0.92, quayZ + 1.2]}
        isWorking={isOccupied}
        isAllocated={isAllocatedByMe}
        craneColor={isAvailable ? '#10B981' : isAllocatedByMe ? '#00F0FF' : '#F59E0B'}
      />

      {/* Container Yard Stacks Behind Quay */}
      <group position={[0, 1.25, quayZ - 1.8]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[spacing - 1.2, 1.5, 2.2]} />
          <meshStandardMaterial
            color={index % 3 === 0 ? '#0284C7' : index % 3 === 1 ? '#D97706' : '#DC2626'}
            metalness={0.3}
            roughness={0.6}
          />
        </mesh>
      </group>

      {/* ── Condition A: Berth is EMPTY & AVAILABLE for Allocation ────────────── */}
      {isAvailable && (
        <group
          position={[0, 0, waterSlotZ]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectBerth(berth);
          }}
          className="cursor-pointer"
        >
          {/* Pulsing Holographic Mooring Dock Box */}
          <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[spacing - 1.2, 3.2]} />
            <meshStandardMaterial
              color="#10B981"
              emissive="#10B981"
              emissiveIntensity={0.6}
              transparent
              opacity={0.38}
              side={THREE.DoubleSide}
            />
          </mesh>

          {/* Green Dock Box Border Outline */}
          <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[2.2, 2.38, 32]} />
            <meshBasicMaterial color="#10B981" side={THREE.DoubleSide} />
          </mesh>

          {/* Floating 3D Empty Allocation Marker */}
          <Html position={[0, 2.6, 0]} center distanceFactor={20} zIndexRange={[100, 0]}>
            <div
              onClick={(e) => {
                e.stopPropagation();
                onSelectBerth(berth);
              }}
              className={`cursor-pointer px-3 py-2 rounded-xl border-2 transition-all flex flex-col items-center select-none shadow-2xl backdrop-blur-md ${
                isSelected
                  ? 'bg-emerald-950/95 border-white ring-4 ring-emerald-400 shadow-[0_0_35px_rgba(16,185,129,0.95)] scale-110'
                  : 'bg-[#070D1E]/95 border-emerald-500/80 hover:border-emerald-300 shadow-[0_0_22px_rgba(16,185,129,0.5)] hover:scale-105'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                <span className="text-[11px] font-mono font-black text-emerald-300 tracking-wider">
                  {berth.berthLabel || berth.name || `BERTH 0${index + 1}`}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-black text-[8.5px] font-mono font-black">
                  EMPTY / AVAILABLE
                </span>
              </div>
              <div className="text-[8.5px] font-mono text-slate-300 mt-0.5">
                Max LOA: {berth.length_m || 400}m · Draft: {berth.draft_m || 16}m · {berth.cranes || 0} Cranes · 0h Wait
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickAllocate(berth);
                }}
                disabled={isAllocating}
                className="mt-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 disabled:opacity-60 disabled:cursor-wait text-slate-950 text-[9.5px] font-mono font-black transition-all flex items-center gap-1 shadow-[0_0_12px_rgba(16,185,129,0.7)] cursor-pointer hover:scale-105"
              >
                <Sparkles className="w-3.5 h-3.5 fill-slate-950" />
                <span>{isAllocating ? 'ALLOCATING…' : `ALLOCATE ${allocationVesselName || 'VESSEL'} HERE`}</span>
              </button>
            </div>
          </Html>
        </group>
      )}

      {isUnavailable && (
        <group position={[0, 0, waterSlotZ]}>
          <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[spacing - 1.2, 3.2]} />
            <meshStandardMaterial color="#334155" transparent opacity={0.45} side={THREE.DoubleSide} />
          </mesh>
          <Html position={[0, 2.2, 0]} center distanceFactor={25} zIndexRange={[80, 0]}>
            <div className="px-2.5 py-1 rounded-lg bg-slate-950/90 border border-slate-600 text-[9px] font-mono text-slate-300 whitespace-nowrap">
              <strong>{berth.name || berth.berthLabel || berth.id}</strong> · {normalizedStatus}
            </div>
          </Html>
        </group>
      )}

      {/* ── Condition B: Berth is OCCUPIED (Pre-existing or Newly Allocated) ─── */}
      {isOccupied && (
        <group
          position={[0, 0, waterSlotZ]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectBerth(berth);
          }}
          className="cursor-pointer"
        >
          {/* Moored 3D Ship Mesh */}
          <MooredContainerShip
            vesselName={currentVesselName}
            isNewlyAllocated={isAllocatedByMe}
            length={spacing - 2.2}
            hullColor={isAllocatedByMe ? '#0284C7' : '#1E293B'}
            stackColors={
              isAllocatedByMe
                ? ['#10B981', '#00F0FF', '#F59E0B']
                : ['#EF4444', '#F59E0B', '#38BDF8']
            }
          />

          {/* Floating 3D Occupied / Allocated Telemetry Badge */}
          <Html position={[0, 3.2, 0]} center distanceFactor={22} zIndexRange={[100, 0]}>
            <div
              onClick={(e) => {
                e.stopPropagation();
                onSelectBerth(berth);
              }}
              className={`cursor-pointer rounded-xl border transition-all flex items-center select-none shadow-2xl backdrop-blur-md ${
                isAllocatedByMe
                  ? 'px-3 py-1.5 flex-col bg-emerald-950/95 border-emerald-400 shadow-[0_0_35px_rgba(16,185,129,0.95)] ring-2 ring-white scale-105'
                  : isSelected
                  ? 'px-3 py-1.5 flex-col bg-cyan-950/95 border-white ring-2 ring-cyan-400 shadow-[0_0_25px_rgba(0,240,255,0.7)]'
                  : 'px-2 py-1 flex-row bg-[#070D1E]/90 border-slate-700/80 hover:border-cyan-400 shadow-xl'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isAllocatedByMe
                      ? 'bg-emerald-400 animate-pulse'
                      : (berth.status || '').toUpperCase() === 'CONGESTED'
                      ? 'bg-orange-400'
                      : 'bg-red-400'
                  }`}
                />
                <span className="text-[10.5px] font-mono font-black text-white">
                  {berth.berthLabel || berth.name || `BERTH 0${index + 1}`}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[8px] font-mono font-black uppercase ${
                    isAllocatedByMe
                      ? 'bg-emerald-400 text-black'
                      : (berth.status || '').toUpperCase() === 'CONGESTED'
                      ? 'bg-orange-500 text-black'
                      : 'bg-red-500/30 text-red-300 border border-red-500/50'
                  }`}
                >
                  {isAllocatedByMe ? '✓ ALLOCATED IN 4D' : berth.status || 'OCCUPIED'}
                </span>
              </div>
              {(isAllocatedByMe || isSelected) && (
                <>
                  <div className="flex items-center gap-1 text-[9px] font-mono font-bold text-cyan-300 mt-0.5">
                    <Ship className="w-3 h-3 text-cyan-400" />
                    <span>{currentVesselName || 'UNKNOWN SHIP'}</span>
                  </div>
                  <div className="text-[8px] font-mono text-slate-400 mt-0.5">
                    {isAllocatedByMe
                      ? 'MOORED · STS CRANE UNLOADING ACTIVE · DEMURRAGE $0'
                      : `ETD: ${berth.etd ? berth.etd.replace('2026-09-04 ', '') : '22:30 UTC'} · Occ: ${berth.teu_occupancy || berth.teuOccupancy || 88}%`}
                  </div>
                </>
              )}
              {isAllocatedByMe && onDeallocateBerth && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeallocateBerth(berth.id);
                  }}
                  className="mt-1 px-2 py-0.5 rounded bg-red-950/80 hover:bg-red-900 border border-red-500/60 text-red-300 text-[8px] font-mono font-bold transition-all cursor-pointer"
                >
                  ✕ RELEASE BERTH
                </button>
              )}
            </div>
          </Html>
        </group>
      )}
    </group>
  );
}

// ── Main 3D Port Terminal Digital Twin Scene Canvas Component ──────────────────
export default function PortTerminal3D({
  portData,
  berths = [],
  selectedBerth,
  onSelectBerth,
  allocatedBerths = {},
  onAllocateVessel,
  onConfirmAllocation,
  onDeallocateBerth,
  waitingQueue = [],
  selectedVessel = null
}) {
  const controlsRef = useRef();
  const [resetCount, setResetCount] = useState(0);
  const [activeCameraTargetIdx, setActiveCameraTargetIdx] = useState(null);
  const [allocationPendingBerthId, setAllocationPendingBerthId] = useState(null);

  const displayBerths = useMemo(() => berths || [], [berths]);
  const queueVessels = useMemo(() => Array.isArray(waitingQueue) ? waitingQueue : [], [waitingQueue]);
  const [selectedQueueVesselId, setSelectedQueueVesselId] = useState('');
  const availableBerths = useMemo(
    () => displayBerths.filter(b => (b.status || '').toUpperCase() === 'AVAILABLE' && !allocatedBerths[b.id]),
    [displayBerths, allocatedBerths]
  );

  useEffect(() => {
    if (!queueVessels.length) {
      setSelectedQueueVesselId('');
      return;
    }
    const preferredId = selectedVessel?.id;
    const preferred = queueVessels.find(v => v.id === preferredId);
    setSelectedQueueVesselId(current => {
      if (queueVessels.some(v => v.id === current)) return current;
      return preferred?.id || queueVessels[0].id;
    });
  }, [queueVessels, selectedVessel?.id]);

  const allocationVessel = useMemo(
    () => queueVessels.find(v => v.id === selectedQueueVesselId) || queueVessels[0] || selectedVessel || null,
    [queueVessels, selectedQueueVesselId, selectedVessel]
  );

  // Compute latest allocated berth for celebration HUD and autofocus
  const latestAllocated = useMemo(() => {
    const keys = Object.keys(allocatedBerths);
    if (keys.length === 0) return null;
    const lastKey = keys[keys.length - 1];
    const berthObj = displayBerths.find(b => b.id === lastKey);
    return {
      id: lastKey,
      berthLabel: berthObj?.berthLabel || berthObj?.name || `BERTH ${lastKey.replace('B10', '0')}`,
      ...allocatedBerths[lastKey]
    };
  }, [allocatedBerths, displayBerths]);

  // Sync camera target when selectedBerth or latestAllocated changes
  useEffect(() => {
    if (selectedBerth?.id) {
      const idx = displayBerths.findIndex(b => b.id === selectedBerth.id);
      if (idx !== -1) setActiveCameraTargetIdx(idx);
    } else if (latestAllocated?.id) {
      const idx = displayBerths.findIndex(b => b.id === latestAllocated.id);
      if (idx !== -1) setActiveCameraTargetIdx(idx);
    }
  }, [selectedBerth, latestAllocated, displayBerths]);

  // Handle Quick Allocate
  const handleQuickAllocate = async (b) => {
    if (!allocationVessel) return;
    if (!onConfirmAllocation) {
      onAllocateVessel?.(b);
      return;
    }
    setAllocationPendingBerthId(b.id);
    try {
      await onConfirmAllocation(b.id, allocationVessel);
    } finally {
      setAllocationPendingBerthId(null);
    }
  };

  // Camera presets
  const handleResetCamera = () => {
    setActiveCameraTargetIdx(null);
    setResetCount(p => p + 1);
  };

  const handleFocusBerth = (berthId) => {
    const idx = displayBerths.findIndex(b => b.id === berthId);
    if (idx !== -1) {
      setActiveCameraTargetIdx(idx);
      if (onSelectBerth) onSelectBerth(displayBerths[idx]);
    }
  };

  return (
    <div className="relative w-full h-full min-h-[480px] bg-[#030914] overflow-hidden select-none">
      {/* ── Top Floating HUD: 3D Port Navigation & Quick Allocation Stats ── */}
      <div className="absolute top-3 left-3 right-3 z-20 flex flex-col gap-2 pointer-events-none">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-2 bg-[#070D1E]/95 backdrop-blur-md border border-[#1E293B] px-3 py-1.5 rounded-xl shadow-2xl">
            <div className="flex items-center gap-1.5 text-cyan-400 font-mono text-xs font-black">
              <Anchor className="w-4 h-4 text-[#00F0FF]" />
              <span>4D BERTH OPERATIONS</span>
            </div>
            <span className="text-slate-600">|</span>
            <div className="flex items-center gap-2 text-[10px] font-mono">
              <span className="flex items-center gap-1 text-emerald-400 font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                <span>
                  {availableBerths.length} FREE BERTHS
                </span>
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-cyan-300 font-bold">
                {Object.keys(allocatedBerths).length} MOORED IN 4D
              </span>
            </div>
          </div>

          {/* Quick Focus Controls */}
          <div className="pointer-events-auto flex items-center gap-1.5 bg-[#070D1E]/95 backdrop-blur-md border border-[#1E293B] p-1 rounded-xl shadow-2xl">
            {availableBerths.slice(0, 2).map(berth => (
              <button
                key={berth.id}
                onClick={() => handleFocusBerth(berth.id)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0B132B] hover:bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 text-[9.5px] font-mono font-bold transition-all cursor-pointer"
                title={`Focus 4D camera on ${berth.name || berth.id}`}
              >
                <Crosshair className="w-3 h-3 text-emerald-400" />
                <span>{berth.id} FREE</span>
              </button>
            ))}
            {latestAllocated && (
              <button
                onClick={() => handleFocusBerth(latestAllocated.id)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-950 hover:bg-cyan-900 border border-cyan-400 text-cyan-300 text-[9.5px] font-mono font-bold transition-all cursor-pointer"
                title="Focus 3D Camera on Newly Allocated Ship"
              >
                <Ship className="w-3 h-3 text-cyan-400" />
                <span>FOCUS ALLOCATED</span>
              </button>
            )}
            <button
              onClick={handleResetCamera}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B132B] hover:bg-cyan-950/80 border border-[#1E293B] text-slate-300 hover:text-cyan-300 text-[9.5px] font-mono font-bold transition-all cursor-pointer"
              title="Reset 3D Orbit Camera to Terminal Overview"
            >
              <RotateCcw className="w-3 h-3" />
              <span>OVERVIEW</span>
            </button>
          </div>
        </div>

        {/* Celebratory 3D Allocation HUD Banner */}
        {latestAllocated && (
          <div className="self-center pointer-events-auto bg-emerald-950/95 border border-emerald-400/80 rounded-xl px-4 py-1.5 shadow-[0_0_30px_rgba(16,185,129,0.5)] flex items-center gap-2.5 text-[10.5px] font-mono animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span className="text-white font-bold">
              4D ALLOCATION CONFIRMED: <span className="text-cyan-300 font-extrabold">{latestAllocated.vessel?.name}</span> moored at <span className="text-emerald-300 font-extrabold">{latestAllocated.berthLabel}</span>
            </span>
            <span className="text-slate-500">|</span>
            <span className="text-emerald-400 font-bold">0h Wait · Demurrage Saved +$21,000</span>
          </div>
        )}
      </div>

      <div className="absolute top-16 right-3 z-20 w-[270px] pointer-events-auto rounded-xl border border-emerald-500/40 bg-[#070D1E]/95 backdrop-blur-xl shadow-2xl overflow-hidden">
        <div className="px-3 py-2 border-b border-[#1E293B] flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono font-black text-white tracking-wide">DIRECT 4D ALLOCATION</div>
            <div className="text-[8px] font-mono text-emerald-400">{portData?.port_name || 'Selected port'} · live berth state</div>
          </div>
          <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 text-[8px] font-black">{availableBerths.length} FREE</span>
        </div>

        <div className="p-2.5 space-y-2">
          <label className="block">
            <span className="block text-[8px] font-mono font-bold text-slate-400 mb-1">VESSEL WAITING FOR BERTH</span>
            <select
              value={selectedQueueVesselId}
              onChange={(event) => setSelectedQueueVesselId(event.target.value)}
              disabled={!queueVessels.length}
              className="w-full rounded-lg border border-[#263653] bg-[#0B132B] px-2 py-1.5 text-[10px] font-mono font-bold text-white outline-none focus:border-cyan-400 disabled:text-slate-500"
            >
              {!queueVessels.length && <option value="">No vessel queue available</option>}
              {queueVessels.map(vessel => (
                <option key={vessel.id} value={vessel.id}>
                  {vessel.name} · {vessel.wait_time || 'Waiting'} · Draft {vessel.draft || vessel.draught || '—'}m
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1.5 max-h-44 overflow-y-auto custom-scrollbar">
            {availableBerths.map(berth => (
              <div key={berth.id} className="rounded-lg border border-emerald-500/35 bg-emerald-950/20 p-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-[9.5px] font-mono font-black text-emerald-300">{berth.name || berth.berthLabel || berth.id}</div>
                    <div className="text-[8px] font-mono text-slate-400">Draft {berth.draft_m || 16}m · {berth.cranes || 0} cranes · immediate</div>
                  </div>
                  <button
                    onClick={() => handleFocusBerth(berth.id)}
                    className="p-1 rounded border border-slate-700 bg-slate-900 text-slate-300 hover:text-emerald-300 hover:border-emerald-500"
                    title={`Focus ${berth.id} in 4D`}
                  >
                    <Crosshair className="w-3 h-3" />
                  </button>
                </div>
                <button
                  onClick={() => handleQuickAllocate(berth)}
                  disabled={!allocationVessel || allocationPendingBerthId === berth.id}
                  className="mt-1.5 w-full rounded-md bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 px-2 py-1 text-[8.5px] font-mono font-black text-slate-950 transition-colors"
                >
                  {allocationPendingBerthId === berth.id ? 'CHECKING CONSTRAINTS…' : `ALLOCATE TO ${berth.id}`}
                </button>
              </div>
            ))}
            {!availableBerths.length && (
              <div className="rounded-lg border border-slate-700 bg-slate-900/60 px-2 py-3 text-center text-[9px] font-mono text-slate-400">
                No free berth is currently available.
              </div>
            )}
          </div>
        </div>
      </div>

      {!displayBerths.length && (
        <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
          <div className="rounded-xl border border-amber-500/40 bg-[#070D1E]/95 px-4 py-3 text-center font-mono shadow-2xl">
            <AlertTriangle className="w-5 h-5 text-amber-400 mx-auto mb-1" />
            <div className="text-xs font-bold text-white">Berth data unavailable</div>
            <div className="text-[9px] text-slate-400">No synthetic berth layout has been substituted.</div>
          </div>
        </div>
      )}

      {/* ── Bottom Floating Legend: Berth Status Indicators ── */}
      <div className="absolute bottom-3 left-3 z-20 pointer-events-auto bg-[#070D1E]/95 backdrop-blur-md border border-[#1E293B] px-3 py-1.5 rounded-xl shadow-2xl flex items-center gap-3 text-[9.5px] font-mono">
        <div className="flex items-center gap-1.5 text-emerald-400 font-bold">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
          <span>EMPTY / AVAILABLE BERTH</span>
        </div>
        <div className="flex items-center gap-1.5 text-[#00F0FF] font-bold">
          <span className="w-2.5 h-2.5 rounded-full bg-[#00F0FF] shadow-[0_0_8px_rgba(0,240,255,0.8)]" />
          <span>ALLOCATED IN 4D</span>
        </div>
        <div className="flex items-center gap-1.5 text-red-400 font-bold">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
          <span>OCCUPIED / CONGESTED</span>
        </div>
        <div className="flex items-center gap-1 text-slate-400 ml-2">
          <span>SELECT VESSEL → ALLOCATE FREE BERTH</span>
        </div>
      </div>

      {/* ── Three.js WebGL Scene Canvas ── */}
      <Canvas
        shadows
        camera={{ position: [0, 18, 22], fov: 48 }}
        style={{ width: '100%', height: '100%', background: '#020617' }}
      >
        <PerspectiveCamera makeDefault position={[0, 16, 24]} fov={46} />
        <OrbitControls
          ref={controlsRef}
          enableDamping
          dampingFactor={0.08}
          maxPolarAngle={Math.PI / 2.1}
          minDistance={6}
          maxDistance={60}
          target={[0, 1, 0]}
        />

        <CameraRig
          focusedBerthIndex={activeCameraTargetIdx}
          totalBerths={displayBerths.length}
          resetCount={resetCount}
          controlsRef={controlsRef}
        />

        {/* Ambient & Directional Sun Lighting */}
        <ambientLight intensity={0.65} />
        <directionalLight
          position={[25, 35, 20]}
          intensity={1.4}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-far={80}
          shadow-camera-left={-30}
          shadow-camera-right={30}
          shadow-camera-top={30}
          shadow-camera-bottom={-30}
        />
        {/* Fill light from water reflections */}
        <directionalLight position={[-20, 15, -15]} intensity={0.4} color="#00F0FF" />

        {/* Atmospheric Sky Dome */}
        <Sky
          distance={450000}
          sunPosition={[25, 15, 20]}
          inclination={0.4}
          azimuth={0.25}
          turbidity={8}
          rayleigh={2}
        />

        {/* Realistic Harbour Water */}
        <TerminalWater />

        {/* ── Berth Slot Linear Array (Berths 01 through 08) ── */}
        <group position={[0, 0, 0]}>
          {displayBerths.map((b, idx) => (
            <BerthSlot3D
              key={b.id || idx}
              berth={b}
              index={idx}
              totalBerths={displayBerths.length}
              isSelected={selectedBerth?.id === b.id}
              isAllocatedByMe={Boolean(allocatedBerths[b.id])}
              allocatedVessel={allocatedBerths[b.id]?.vessel}
              allocationVesselName={allocationVessel?.name}
              isAllocating={allocationPendingBerthId === b.id}
              onSelectBerth={onSelectBerth}
              onQuickAllocate={handleQuickAllocate}
              onDeallocateBerth={onDeallocateBerth}
            />
          ))}
        </group>
      </Canvas>
    </div>
  );
}
