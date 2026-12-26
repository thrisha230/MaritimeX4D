import React, { useRef, useState, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Text, Html, Float, PerspectiveCamera, Sky } from '@react-three/drei';
import * as THREE from 'three';

// ── Trochoidal Ocean Water with Wave Crests & Specular Sun Glitter ───────────
function RealisticOcean({ weatherSeverity = 0.3, hasHeatmap = false }) {
  const meshRef = useRef();
  const waveHeight = weatherSeverity * 1.6;

  useFrame((state) => {
    if (meshRef.current) {
      const time = state.clock.getElapsedTime();
      const pos = meshRef.current.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i);
        const v = pos.getY(i);
        // Multi-directional trochoidal ocean wave displacement
        const z = Math.sin(u * 0.18 + time * 1.4) * (0.15 + waveHeight * 0.35) +
                  Math.cos(v * 0.14 + time * 1.1) * (0.15 + waveHeight * 0.35) +
                  Math.sin((u * 0.8 + v) * 0.1 + time * 1.8) * 0.08;
        pos.setZ(i, z);
      }
      meshRef.current.geometry.computeVertexNormals();
      pos.needsUpdate = true;
    }
  });

  return (
    <group>
      <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.15, 0]} receiveShadow>
        <planeGeometry args={[160, 160, 64, 64]} />
        <meshStandardMaterial
          color={weatherSeverity > 0.6 ? '#051124' : '#071A38'}
          roughness={0.12}
          metalness={0.88}
          transparent
          opacity={0.94}
        />
      </mesh>

      {/* Atmospheric Horizon Ring / Distant Coastline Fog */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.18, 0]}>
        <ringGeometry args={[70, 85, 64]} />
        <meshBasicMaterial color="#030914" transparent opacity={0.8} />
      </mesh>
    </group>
  );
}

// ── Dedicated 3D Ship Mesh Generator by Type ─────────────────────────────────
function ShipGeometryByType({ type = 'Container Ship' }) {
  if (type.includes('Tanker')) {
    // Crude Oil Tanker: Long flat red/black hull, manifold pipes, catwalk, aft bridge
    return (
      <group>
        {/* Main Hull */}
        <mesh position={[0, 0.35, 0]} castShadow>
          <boxGeometry args={[3.6, 0.55, 1.1]} />
          <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.3} />
        </mesh>
        {/* Rounded Bow */}
        <mesh position={[1.9, 0.35, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.55, 0.7, 12]} />
          <meshStandardMaterial color="#0F172A" metalness={0.8} roughness={0.2} />
        </mesh>
        {/* Flat Cargo Deck */}
        <mesh position={[0.2, 0.65, 0]}>
          <boxGeometry args={[2.6, 0.08, 0.95]} />
          <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
        </mesh>
        {/* Manifold Piping & Expansion Valves */}
        <mesh position={[0.2, 0.75, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 2.4, 8]} rotation={[0, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#F59E0B" metalness={0.8} roughness={0.2} />
        </mesh>
        {/* Catwalk */}
        <mesh position={[0.2, 0.8, 0]}>
          <boxGeometry args={[2.5, 0.04, 0.15]} />
          <meshStandardMaterial color="#CBD5E1" />
        </mesh>
        {/* Aft Bridge & Living Quarters */}
        <mesh position={[-1.4, 1.1, 0]}>
          <boxGeometry args={[0.5, 0.9, 0.8]} />
          <meshStandardMaterial color="#E2E8F0" />
        </mesh>
        {/* Bridge Windows */}
        <mesh position={[-1.14, 1.35, 0]}>
          <boxGeometry args={[0.04, 0.15, 0.7]} />
          <meshBasicMaterial color="#00F0FF" />
        </mesh>
        {/* Funnel */}
        <mesh position={[-1.55, 1.6, 0]}>
          <cylinderGeometry args={[0.08, 0.1, 0.45, 8]} />
          <meshStandardMaterial color="#EF4444" />
        </mesh>
      </group>
    );
  }

  if (type.includes('Bulk')) {
    // Capesize Bulk Carrier: Cargo holds with hatch covers and deck cranes
    return (
      <group>
        <mesh position={[0, 0.35, 0]} castShadow>
          <boxGeometry args={[3.4, 0.55, 1.0]} />
          <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[1.8, 0.35, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.5, 0.7, 10]} />
          <meshStandardMaterial color="#1E293B" metalness={0.8} roughness={0.2} />
        </mesh>
        {/* 4 Raised Hatch Covers */}
        {[-0.8, -0.2, 0.4, 1.0].map((hx) => (
          <mesh key={hx} position={[hx, 0.7, 0]}>
            <boxGeometry args={[0.45, 0.15, 0.75]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.5} roughness={0.5} />
          </mesh>
        ))}
        {/* Deck Gantry Cranes between hatches */}
        {[-0.5, 0.1, 0.7].map((cx) => (
          <mesh key={cx} position={[cx, 0.88, 0]}>
            <boxGeometry args={[0.08, 0.35, 0.8]} />
            <meshStandardMaterial color="#F59E0B" />
          </mesh>
        ))}
        {/* Aft Bridge */}
        <mesh position={[-1.3, 1.15, 0]}>
          <boxGeometry args={[0.45, 0.95, 0.75]} />
          <meshStandardMaterial color="#F1F5F9" />
        </mesh>
        <mesh position={[-1.07, 1.4, 0]}>
          <boxGeometry args={[0.04, 0.15, 0.65]} />
          <meshBasicMaterial color="#00F0FF" />
        </mesh>
      </group>
    );
  }

  if (type.includes('Passenger') || type.includes('Cruise') || type.includes('Ferry')) {
    // Passenger Cruise Liner: Multi-deck illuminated superstructure, promenades, sleek white hull
    return (
      <group>
        <mesh position={[0, 0.4, 0]} castShadow>
          <boxGeometry args={[3.8, 0.65, 1.1]} />
          <meshStandardMaterial color="#0284C7" metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh position={[2.0, 0.4, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.55, 0.9, 12]} />
          <meshStandardMaterial color="#0284C7" metalness={0.6} roughness={0.3} />
        </mesh>
        {/* 4 Tiered Passenger Decks with Cabin Windows */}
        {[0.8, 1.1, 1.4, 1.7].map((dy, idx) => (
          <mesh key={dy} position={[-0.1 - idx * 0.15, dy, 0]}>
            <boxGeometry args={[2.8 - idx * 0.4, 0.25, 0.95 - idx * 0.1]} />
            <meshStandardMaterial color="#FFFFFF" metalness={0.2} roughness={0.4} />
          </mesh>
        ))}
        {/* Illuminated Cabin Windows */}
        <mesh position={[-0.1, 1.1, 0.49]}>
          <boxGeometry args={[2.5, 0.5, 0.02]} />
          <meshBasicMaterial color="#FEF08A" />
        </mesh>
        <mesh position={[-0.1, 1.1, -0.49]}>
          <boxGeometry args={[2.5, 0.5, 0.02]} />
          <meshBasicMaterial color="#FEF08A" />
        </mesh>
        {/* Dual Streamlined Funnels */}
        <mesh position={[-0.6, 2.0, 0]}>
          <boxGeometry args={[0.3, 0.4, 0.25]} />
          <meshStandardMaterial color="#EF4444" />
        </mesh>
        <mesh position={[-1.1, 1.95, 0]}>
          <boxGeometry args={[0.3, 0.35, 0.25]} />
          <meshStandardMaterial color="#EF4444" />
        </mesh>
      </group>
    );
  }

  if (type.includes('Tug')) {
    // Compact Port Tugboat: High wheelhouse, large bow fender, tow winch
    return (
      <group scale={[0.6, 0.6, 0.6]}>
        <mesh position={[0, 0.35, 0]} castShadow>
          <boxGeometry args={[2.0, 0.55, 0.9]} />
          <meshStandardMaterial color="#047857" metalness={0.6} roughness={0.4} />
        </mesh>
        <mesh position={[1.1, 0.35, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.45, 0.6, 8]} />
          <meshStandardMaterial color="#065F46" />
        </mesh>
        {/* Heavy Rubber Bow Fender */}
        <mesh position={[1.4, 0.35, 0]}>
          <sphereGeometry args={[0.4, 8, 8]} />
          <meshStandardMaterial color="#0F172A" roughness={0.9} />
        </mesh>
        {/* Pilothouse */}
        <mesh position={[0, 0.9, 0]}>
          <boxGeometry args={[0.7, 0.6, 0.6]} />
          <meshStandardMaterial color="#F1F5F9" />
        </mesh>
        <mesh position={[0.3, 0.95, 0]}>
          <boxGeometry args={[0.04, 0.2, 0.5]} />
          <meshBasicMaterial color="#00F0FF" />
        </mesh>
        {/* Tow Winch Aft */}
        <mesh position={[-0.6, 0.65, 0]}>
          <cylinderGeometry args={[0.2, 0.2, 0.3, 8]} />
          <meshStandardMaterial color="#F59E0B" />
        </mesh>
      </group>
    );
  }

  // Default: Ultra-Large Container Ship (MSC LONDON, EVER GIVEN, etc.)
  return (
    <group>
      {/* Keel & Main Hull */}
      <mesh position={[0, 0.4, 0]} castShadow>
        <boxGeometry args={[3.4, 0.6, 0.92]} />
        <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* Bulbous Bow Nose */}
      <mesh position={[1.9, 0.4, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.46, 0.8, 8]} />
        <meshStandardMaterial color="#0F172A" metalness={0.8} roughness={0.2} />
      </mesh>
      {/* Stern Transom */}
      <mesh position={[-1.75, 0.45, 0]}>
        <boxGeometry args={[0.3, 0.5, 0.82]} />
        <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.3} />
      </mesh>

      {/* Multi-Tier Colored Container Stacks */}
      {/* Forward Block (Cyan) */}
      <mesh position={[0.7, 0.92, 0]} castShadow>
        <boxGeometry args={[1.3, 0.55, 0.78]} />
        <meshStandardMaterial color="#00F0FF" metalness={0.3} roughness={0.6} />
      </mesh>
      {/* Midship Block (Yellow/Amber) */}
      <mesh position={[-0.35, 0.96, 0]} castShadow>
        <boxGeometry args={[0.95, 0.62, 0.78]} />
        <meshStandardMaterial color="#F59E0B" metalness={0.3} roughness={0.6} />
      </mesh>
      {/* Aft Block (Crimson) */}
      <mesh position={[-1.15, 0.88, 0]} castShadow>
        <boxGeometry args={[0.65, 0.45, 0.78]} />
        <meshStandardMaterial color="#EF4444" metalness={0.3} roughness={0.6} />
      </mesh>

      {/* Navigation Accommodation Bridge Tower */}
      <mesh position={[-1.35, 1.35, 0]} castShadow>
        <boxGeometry args={[0.42, 0.75, 0.68]} />
        <meshStandardMaterial color="#E2E8F0" metalness={0.4} roughness={0.4} />
      </mesh>
      {/* Bridge Glass Windows */}
      <mesh position={[-1.13, 1.55, 0]}>
        <boxGeometry args={[0.04, 0.16, 0.58]} />
        <meshBasicMaterial color="#00F0FF" />
      </mesh>
      {/* Exhaust Funnel */}
      <mesh position={[-1.6, 1.75, 0]}>
        <cylinderGeometry args={[0.08, 0.1, 0.45, 8]} />
        <meshStandardMaterial color="#EF4444" metalness={0.6} roughness={0.3} />
      </mesh>
    </group>
  );
}

// ── Dynamic 3D Vessel with Physical Motion, Heading & Wake Foam ───────────────
function RealisticVessel3D({ vessel, isSelected, onSelect, timeOffset = 0, isConverging = false }) {
  const groupRef = useRef();
  const wakeRef = useRef();

  // Project geographic lat/lon to 3D sea space
  // Base center lat: 7.0, lon: 85.0
  const targetX = (vessel.lon - 85.0) * 4.5;
  const targetZ = -(vessel.lat - 7.0) * 4.5;
  const courseRad = THREE.MathUtils.degToRad(360 - (vessel.course_deg || vessel.course || 0) + 90);

  // Position state with live motion translation
  const [currentPos, setCurrentPos] = useState({ x: targetX, z: targetZ });

  useFrame((state, delta) => {
    if (groupRef.current) {
      const time = state.clock.getElapsedTime();
      const speed = vessel.speed_knots || vessel.speed || 14.0;
      const isMoving = vessel.status === 'MOVING';

      // Physical kinematic translation along heading vector
      if (isMoving) {
        const speedFactor = (speed / 14.0) * delta * 0.6;
        const rad = THREE.MathUtils.degToRad(vessel.course_deg || vessel.course || 0);
        // Translation in 3D: X = sin(course), Z = -cos(course)
        setCurrentPos(prev => ({
          x: prev.x + Math.sin(rad) * speedFactor,
          z: prev.z - Math.cos(rad) * speedFactor
        }));
      }

      // Smooth interpolation
      groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, currentPos.x, delta * 4);
      groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, currentPos.z, delta * 4);
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, courseRad, delta * 4);

      // Pitch & Roll Wave Response
      const bobbing = isMoving ? 0.08 : 0.03;
      groupRef.current.position.y = Math.sin(time * 2.2 + vessel.lon) * bobbing;
      groupRef.current.rotation.z = Math.sin(time * 1.6 + vessel.lat) * (bobbing * 0.4);

      // Expanding Wake Foam
      if (wakeRef.current && isMoving) {
        wakeRef.current.scale.x = 1.0 + Math.sin(time * 5.0) * 0.15;
      }
    }
  });

  const isCritical = vessel.risk_status === 'CRITICAL' || vessel.riskScore > 80;
  const isMoving = vessel.status === 'MOVING';

  return (
    <group
      ref={groupRef}
      position={[targetX, 0, targetZ]}
      rotation={[0, courseRad, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(vessel);
      }}
    >
      {/* ── Selection Ring ── */}
      {isSelected && (
        <mesh position={[0, -0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.4, 2.7, 32]} />
          <meshBasicMaterial color="#00F0FF" side={THREE.DoubleSide} transparent opacity={0.85} />
        </mesh>
      )}

      {/* ── Critical Risk Warning Target ── */}
      {isCritical && (
        <mesh position={[0, -0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.8, 3.2, 32]} />
          <meshBasicMaterial color="#EF4444" side={THREE.DoubleSide} transparent opacity={0.7} />
        </mesh>
      )}

      {/* ── Collision Risk Forward Danger Cone (Panel 7) ── */}
      {isConverging && (
        <group position={[1.8, 0.2, 0]}>
          <mesh rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[1.5, 6.0, 16, 1, true]} />
            <meshBasicMaterial color="#EF4444" transparent opacity={0.25} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[6.0, 0, 0]}>
            <sphereGeometry args={[0.4, 12, 12]} />
            <meshBasicMaterial color="#EF4444" />
          </mesh>
        </group>
      )}

      {/* ── Dedicated 3D Ship Mesh ── */}
      <ShipGeometryByType type={vessel.shipType || vessel.type || 'Container Ship'} />

      {/* ── Navigation Lights (COLREGS: Red Port, Green Starboard, White Stern) ── */}
      <mesh position={[0, 0.75, -0.5]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshBasicMaterial color="#EF4444" />
      </mesh>
      <mesh position={[0, 0.75, 0.5]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshBasicMaterial color="#10B981" />
      </mesh>
      <mesh position={[-1.75, 0.75, 0]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshBasicMaterial color="#FFFFFF" />
      </mesh>

      {/* ── Dynamic Wake Trail Effect with Foam Spray ── */}
      {isMoving && (
        <group ref={wakeRef} position={[-2.6, -0.06, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[3.4, 1.1]} />
            <meshBasicMaterial color="#E0F2FE" transparent opacity={0.4} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[-1.5, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[4.2, 1.8]} />
            <meshBasicMaterial color="#BAE6FD" transparent opacity={0.22} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}

      {/* ── Floating 3D Label & Live Telemetry ── */}
      <Html position={[0, 2.4, 0]} center distanceFactor={18} zIndexRange={[100, 0]}>
        <div
          onClick={(e) => {
            e.stopPropagation();
            onSelect(vessel);
          }}
          className={`cursor-pointer px-2.5 py-1 rounded text-[10px] font-mono font-bold whitespace-nowrap shadow-2xl transition-all border ${
            isSelected
              ? 'bg-[#00F0FF] text-black border-white shadow-[0_0_14px_rgba(0,240,255,0.6)] scale-110'
              : isCritical
              ? 'bg-[#450a0a]/90 text-red-300 border-red-500 shadow-red-900/50'
              : 'bg-[#0B132B]/90 text-slate-200 border-[#1E293B] hover:border-[#00F0FF]'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${isMoving ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
            <span>{vessel.name || vessel.shipName}</span>
            <span className="text-[9px] text-slate-400">({vessel.speed_knots || vessel.speed} kn)</span>
          </div>
        </div>
      </Html>
    </group>
  );
}

// ── Realistic 3D Container Port Terminal with Harbour Congestion Heatmap ──────
function RealisticPortTerminal3D({
  portName = 'Colombo',
  position = [18, 0, -4],
  showHeatmap = false
}) {
  return (
    <group position={position}>
      {/* Concrete Quay / Pier Wall */}
      <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[16, 0.9, 7]} />
        <meshStandardMaterial color="#1E293B" metalness={0.5} roughness={0.6} />
      </mesh>

      {/* Berth Edge Coping Line (Yellow Caution Striping) */}
      <mesh position={[0, 0.86, -3.45]}>
        <boxGeometry args={[15.8, 0.04, 0.15]} />
        <meshBasicMaterial color="#F59E0B" />
      </mesh>

      {/* 4 Ship-To-Shore (STS) Gantry Cranes */}
      {[-5.0, -1.8, 1.8, 5.0].map((x, idx) => (
        <group key={idx} position={[x, 0.85, -2.2]}>
          {/* Main Gantry A-Frame Legs */}
          <mesh position={[0, 2.2, 0]} castShadow>
            <boxGeometry args={[1.3, 4.4, 1.1]} />
            <meshStandardMaterial color="#F59E0B" metalness={0.5} roughness={0.4} />
          </mesh>
          {/* Outbound Boom Arm Extending Out Over Water */}
          <mesh position={[0, 4.2, 2.2]} castShadow>
            <boxGeometry args={[0.5, 0.45, 5.0]} />
            <meshStandardMaterial color="#EF4444" metalness={0.5} roughness={0.4} />
          </mesh>
          {/* Operator Cab */}
          <mesh position={[0, 3.5, 0.8]}>
            <boxGeometry args={[0.65, 0.65, 0.65]} />
            <meshStandardMaterial color="#00F0FF" />
          </mesh>
        </group>
      ))}

      {/* Container Yard Stacks in Distinct Rows (Cyan, Amber, Red) */}
      {[-5, -2.5, 0, 2.5, 5].map((cx, idx) => (
        <group key={cx} position={[cx, 1.1, 1.8]}>
          <mesh castShadow>
            <boxGeometry args={[1.8, 1.2, 2.2]} />
            <meshStandardMaterial
              color={idx % 3 === 0 ? '#00F0FF' : idx % 3 === 1 ? '#F59E0B' : '#EF4444'}
              metalness={0.3}
              roughness={0.6}
            />
          </mesh>
        </group>
      ))}

      {/* ── Vibrant 3D Harbour Congestion Heatmap Mesh (Panel 4) ── */}
      {showHeatmap && (
        <group position={[0, 0.05, -7]}>
          {/* Heatmap Water Overlay with Color Gradient */}
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[18, 9, 16, 16]} />
            <meshStandardMaterial
              color="#EF4444"
              emissive="#EF4444"
              emissiveIntensity={0.6}
              transparent
              opacity={0.45}
            />
          </mesh>
          {/* Congested Berth Marker Ring */}
          <mesh position={[-2, 0.1, 1]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[2.5, 3.5, 24]} />
            <meshBasicMaterial color="#EF4444" transparent opacity={0.65} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}

      {/* Port Name Floating Badge */}
      <Html position={[0, 6.0, 0]} center distanceFactor={22}>
        <div className="bg-[#070D1E]/95 text-white border border-[#00F0FF] px-3.5 py-1.5 rounded-lg text-xs font-mono font-extrabold whitespace-nowrap shadow-2xl tracking-wider">
          ⚓ PORT OF {portName.toUpperCase()}
        </div>
      </Html>
    </group>
  );
}

// ── Realistic 3D Cyclonic Storm Vortex (Panel 8) ──────────────────────────────
function RealisticCycloneVortex3D({ position = [12, 0.4, -15], severity = 0.8 }) {
  const vortexRef = useRef();

  useFrame((state, delta) => {
    if (vortexRef.current) {
      vortexRef.current.rotation.y += delta * 1.2;
    }
  });

  return (
    <group ref={vortexRef} position={position}>
      {/* Outer Spiral Atmospheric Swirl */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[7, 14, 32]} />
        <meshBasicMaterial color="#FF5400" transparent opacity={0.22} side={THREE.DoubleSide} />
      </mesh>
      {/* Intense Eye Wall Vortex */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.5, 7, 32]} />
        <meshBasicMaterial color="#EF4444" transparent opacity={0.38} side={THREE.DoubleSide} />
      </mesh>
      {/* Calm Eye */}
      <mesh position={[0, 0.1, 0]}>
        <sphereGeometry args={[1.0, 16, 16]} />
        <meshBasicMaterial color="#F59E0B" transparent opacity={0.65} />
      </mesh>

      <Html position={[0, 3.0, 0]} center distanceFactor={22}>
        <div className="bg-red-950/95 text-red-300 border border-red-500 px-3 py-1 rounded text-[10px] font-mono font-bold animate-pulse shadow-2xl">
          ⛈ CYCLONIC STORM VORTEX (28 kn • 4.5m Waves)
        </div>
      </Html>
    </group>
  );
}

// ── Illuminated Voyage Corridors & Waypoints ──────────────────────────────────
function RealisticVoyageCorridor3D({ selectedVessel }) {
  if (!selectedVessel || !selectedVessel.waypoints || selectedVessel.waypoints.length < 2) return null;

  const points = selectedVessel.waypoints.map(
    (wp) => new THREE.Vector3((wp.lon - 85.0) * 4.5, 0.25, -(wp.lat - 7.0) * 4.5)
  );
  const geometry = new THREE.BufferGeometry().setFromPoints(points);

  return (
    <group>
      {/* Main Illuminated Route Arc */}
      <line geometry={geometry}>
        <lineBasicMaterial color="#00F0FF" transparent opacity={0.8} linewidth={2} />
      </line>

      {/* Waypoint Nodes */}
      {points.map((pt, idx) => (
        <mesh key={idx} position={pt}>
          <cylinderGeometry args={[0.2, 0.2, 0.15, 8]} />
          <meshBasicMaterial
            color={idx === 0 ? '#10B981' : idx === points.length - 1 ? '#EF4444' : '#00F0FF'}
          />
        </mesh>
      ))}
    </group>
  );
}

// ── Master Exported 3D Digital Twin Component ────────────────────────────────
export default function MaritimeOcean3D({
  vessels = [],
  selectedVessel = null,
  onSelectVessel = () => {},
  showWeather = true,
  showPort = true,
  showRoutes = true,
  showHeatmap = false,
  isCollisionScenario = false,
  timeOffset = 0,
  height = '480px'
}) {
  return (
    <div className="relative w-full rounded-xl overflow-hidden border border-[#1E293B] bg-[#070D1E] shadow-2xl" style={{ height }}>
      <Canvas shadows camera={{ position: [0, 24, 30], fov: 45 }}>
        {/* Lighting Suite */}
        <ambientLight intensity={0.65} />
        <directionalLight
          position={[30, 45, 25]}
          intensity={1.7}
          color="#FFFBEB"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <pointLight position={[-20, 15, -20]} intensity={0.9} color="#00F0FF" />
        <pointLight position={[20, 10, 20]} intensity={0.7} color="#10B981" />

        {/* Dynamic Trochoidal Ocean */}
        <RealisticOcean weatherSeverity={showWeather ? 0.6 : 0.2} hasHeatmap={showHeatmap} />

        {/* 3D Port Terminal */}
        {showPort && (
          <RealisticPortTerminal3D
            portName="Colombo"
            position={[20, 0, -5]}
            showHeatmap={showHeatmap}
          />
        )}

        {/* Swirling Storm Vortex */}
        {showWeather && <RealisticCycloneVortex3D position={[12, 0.3, -15]} severity={0.8} />}

        {/* Dynamic Kinematic Vessels */}
        {vessels.map((v) => (
          <RealisticVessel3D
            key={v.id || v.name}
            vessel={v}
            isSelected={selectedVessel?.id === v.id || selectedVessel?.name === v.name}
            onSelect={onSelectVessel}
            timeOffset={timeOffset}
            isConverging={isCollisionScenario}
          />
        ))}

        {/* Route Corridors */}
        {showRoutes && <RealisticVoyageCorridor3D selectedVessel={selectedVessel} />}

        {/* Orbit Camera Controls */}
        <OrbitControls
          enablePan
          enableZoom
          enableRotate
          maxPolarAngle={Math.PI / 2.05}
          minDistance={6}
          maxDistance={75}
        />
      </Canvas>

      {/* 3D Viewport Top Indicator */}
      <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
        <div className="bg-[#070D1E]/90 backdrop-blur-md border border-[#1E293B] px-3 py-1.5 rounded-lg flex items-center gap-2 text-[11px] font-mono shadow-xl">
          <span className="w-2 h-2 rounded-full bg-[#00F0FF] animate-pulse" />
          <span className="font-bold text-white tracking-wider">3D MARITIME DIGITAL TWIN</span>
          <span className="text-[#00F0FF] font-bold">PHYSICAL KINEMATICS ENGINE</span>
        </div>
      </div>

      {/* Camera Instructions */}
      <div className="absolute bottom-3 right-3 z-10 bg-[#070D1E]/90 backdrop-blur-md border border-[#1E293B] px-3 py-1 rounded text-[9px] text-slate-400 font-mono flex gap-3 shadow-xl">
        <span>🖱 Left Click: Orbit 3D</span>
        <span>🖱 Right Click: Pan</span>
        <span>🔍 Scroll: Zoom</span>
      </div>
    </div>
  );
}
