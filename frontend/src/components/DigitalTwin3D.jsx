import React, { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Text, Html, Grid, Float, MeshDistortMaterial } from '@react-three/drei';

function CruiseShipMesh({ activeDeck, activeHazards }) {
  const groupRef = useRef();

  useFrame((state, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.04;
    }
  });

  return (
    <group ref={groupRef}>
      {/* ── Main Ship Hull Structure ── */}
      {/* Lower Hull (Keel) */}
      <mesh position={[0, -0.6, 0]}>
        <boxGeometry args={[16, 1.4, 4.2]} />
        <meshStandardMaterial color="#0B132B" metalness={0.8} roughness={0.2} />
      </mesh>

      {/* Aerodynamic Ship Bow */}
      <mesh position={[8.8, -0.2, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[2.1, 3.2, 8]} />
        <meshStandardMaterial color="#1C2541" metalness={0.7} roughness={0.3} />
      </mesh>

      {/* Ship Stern */}
      <mesh position={[-8.5, -0.2, 0]}>
        <boxGeometry args={[1.5, 1.2, 3.8]} />
        <meshStandardMaterial color="#1C2541" metalness={0.7} roughness={0.3} />
      </mesh>

      {/* ── Decks (Multi-Level Glassmorphism Translucent Layers) ── */}
      {/* Deck 1 — Lower Promenade & Engine Access */}
      <mesh position={[0, 0.7, 0]}>
        <boxGeometry args={[13.5, 0.7, 3.8]} />
        <meshStandardMaterial 
          color={activeDeck === 'Deck 1' ? '#00F0FF' : '#2A3B5C'} 
          transparent 
          opacity={activeDeck === 'Deck 1' ? 0.85 : 0.4} 
          emissive={activeDeck === 'Deck 1' ? '#00F0FF' : '#000000'}
          emissiveIntensity={activeDeck === 'Deck 1' ? 0.35 : 0}
        />
      </mesh>

      {/* Deck 2 — Main Passenger Atrium & Restaurants */}
      <mesh position={[-0.5, 1.6, 0]}>
        <boxGeometry args={[11.5, 0.7, 3.5]} />
        <meshStandardMaterial 
          color={activeDeck === 'Deck 2' ? '#06D6A0' : '#2A3B5C'} 
          transparent 
          opacity={activeDeck === 'Deck 2' ? 0.85 : 0.4} 
          emissive={activeDeck === 'Deck 2' ? '#06D6A0' : '#000000'}
          emissiveIntensity={activeDeck === 'Deck 2' ? 0.35 : 0}
        />
      </mesh>

      {/* Deck 3 — Sun Deck, Pool & Lifeboat Stations */}
      <mesh position={[-1.2, 2.5, 0]}>
        <boxGeometry args={[9.5, 0.7, 3.2]} />
        <meshStandardMaterial 
          color={activeDeck === 'Deck 3' ? '#FFB703' : '#2A3B5C'} 
          transparent 
          opacity={activeDeck === 'Deck 3' ? 0.9 : 0.4} 
          emissive={activeDeck === 'Deck 3' ? '#FFB703' : '#000000'}
          emissiveIntensity={activeDeck === 'Deck 3' ? 0.35 : 0}
        />
      </mesh>

      {/* Bridge / Navigation Deck */}
      <mesh position={[4.2, 2.6, 0]}>
        <boxGeometry args={[2.5, 0.8, 3.6]} />
        <meshStandardMaterial color="#00F0FF" transparent opacity={0.6} wireframe />
      </mesh>

      {/* Chimney Funnels (Iconic Cruise Twin Smokestacks) */}
      <mesh position={[-2.5, 3.4, 0.6]} rotation={[0, 0, -0.2]}>
        <cylinderGeometry args={[0.5, 0.6, 1.4, 8]} />
        <meshStandardMaterial color="#FF0055" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[-2.5, 3.4, -0.6]} rotation={[0, 0, -0.2]}>
        <cylinderGeometry args={[0.5, 0.6, 1.4, 8]} />
        <meshStandardMaterial color="#FF0055" metalness={0.5} roughness={0.4} />
      </mesh>

      {/* ── Active Hazard Overlays ── */}
      {activeHazards.includes('CORRIDOR_1B') && (
        <Float speed={6} rotationIntensity={1.5} floatIntensity={1.2} position={[2.2, 1.0, 0.8]}>
          <mesh>
            <sphereGeometry args={[0.5, 16, 16]} />
            <meshStandardMaterial color="#FF0055" emissive="#FF0055" emissiveIntensity={3} />
          </mesh>
          <Html position={[0, 0.8, 0]}>
            <div className="bg-red-950/95 text-red-400 border border-red-500 px-2.5 py-1 rounded text-[11px] font-mono font-bold shadow-lg shadow-red-950/80 animate-pulse whitespace-nowrap">
              🔥 FIRE INCIDENT: CORRIDOR 1B
            </div>
          </Html>
        </Float>
      )}

      {/* ── Passenger Flow Particle Nodes ── */}
      {[-4, -2.5, -1, 0.5, 2, 3.5, 5].map((x, i) => (
        <mesh key={x} position={[x, 1.8, (i % 2 === 0 ? 0.9 : -0.9)]}>
          <sphereGeometry args={[0.16, 8, 8]} />
          <meshStandardMaterial color="#00F0FF" emissive="#00F0FF" emissiveIntensity={1.8} />
        </mesh>
      ))}

      {/* ── Lifeboat Stations Mounted on Deck 3 ── */}
      {[-3, -1, 1, 3].map((pos) => (
        <React.Fragment key={pos}>
          <mesh position={[pos, 2.3, 1.8]}>
            <capsuleGeometry args={[0.25, 0.8, 4, 8]} />
            <meshStandardMaterial color="#FFB703" emissive="#FFB703" emissiveIntensity={0.5} />
          </mesh>
          <mesh position={[pos, 2.3, -1.8]}>
            <capsuleGeometry args={[0.25, 0.8, 4, 8]} />
            <meshStandardMaterial color="#FFB703" emissive="#FFB703" emissiveIntensity={0.5} />
          </mesh>
        </React.Fragment>
      ))}

      {/* ── CCTV Camera Viewport Cones ── */}
      <mesh position={[4.8, 1.8, 1.5]} rotation={[Math.PI / 4, 0, 0.3]}>
        <coneGeometry args={[0.6, 1.5, 6]} />
        <meshStandardMaterial color="#00F0FF" transparent opacity={0.2} wireframe />
      </mesh>
      <mesh position={[-3.5, 2.8, -1.4]} rotation={[-Math.PI / 4, 0, -0.3]}>
        <coneGeometry args={[0.6, 1.5, 6]} />
        <meshStandardMaterial color="#06D6A0" transparent opacity={0.2} wireframe />
      </mesh>
    </group>
  );
}

export default function DigitalTwin3D({ activeDeck = 'Deck 1', activeHazards = ['CORRIDOR_1B'] }) {
  return (
    <div className="w-full h-full min-h-[360px] bg-maritime-dark rounded-xl relative overflow-hidden border border-maritime-border">
      {/* 3D Canvas */}
      <Canvas camera={{ position: [14, 11, 14], fov: 42 }}>
        <ambientLight intensity={0.8} />
        <directionalLight position={[12, 18, 12]} intensity={1.4} color="#E2E8F0" />
        <pointLight position={[-10, 10, -10]} intensity={0.8} color="#00F0FF" />
        <pointLight position={[0, -5, 0]} intensity={0.5} color="#03045E" />
        
        <CruiseShipMesh activeDeck={activeDeck} activeHazards={activeHazards} />
        <Grid position={[0, -1.4, 0]} args={[36, 36]} cellColor="#3A506B" sectionColor="#00F0FF" fadeDistance={30} />
        <OrbitControls enablePan enableZoom enableRotate maxPolarAngle={Math.PI / 2.05} autoRotateSpeed={0.5} />
      </Canvas>

      {/* Digital Twin HUD Overlay Header */}
      <div className="absolute top-3 left-3 bg-maritime-dark/85 backdrop-blur-md border border-maritime-border px-3 py-1.5 rounded-lg flex items-center gap-3 shadow-xl">
        <div className="w-2.5 h-2.5 rounded-full bg-maritime-accent animate-ping" />
        <span className="text-xs font-mono font-bold text-maritime-accent tracking-wider uppercase">
          4D DIGITAL TWIN • CRUISE VESSEL M/V HORIZON
        </span>
        <span className="text-[11px] text-emerald-400 font-mono font-bold">| ACTIVE VIEW: {activeDeck.toUpperCase()}</span>
      </div>

      {/* Status Overlay Badges */}
      <div className="absolute top-3 right-3 flex items-center gap-2">
        <div className="bg-maritime-dark/80 backdrop-blur border border-maritime-border px-2.5 py-1 rounded text-[10px] font-mono text-slate-300">
          HEADING: <span className="text-maritime-accent font-bold">065°</span>
        </div>
        <div className="bg-maritime-dark/80 backdrop-blur border border-maritime-border px-2.5 py-1 rounded text-[10px] font-mono text-slate-300">
          SPEED: <span className="text-emerald-400 font-bold">14.2 KTS</span>
        </div>
      </div>

      {/* Control Legend */}
      <div className="absolute bottom-3 right-3 bg-maritime-dark/85 backdrop-blur border border-maritime-border px-3 py-1.5 rounded-lg text-[10px] text-slate-400 font-mono flex gap-4">
        <span>🖱 Left Click: Rotate</span>
        <span>🖱 Right Click: Pan</span>
        <span>🔍 Scroll: Zoom</span>
      </div>
    </div>
  );
}
