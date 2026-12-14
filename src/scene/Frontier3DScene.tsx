import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { Html, Line, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { ThemeMode } from '../App';
import { ASSET_SLEEVES, ClientMandate } from '../data/assetUniverse';
import { FrontierAnalysisResult, FrontierPortfolioPoint } from '../engine/FrontierOptimizer';
import { PortfolioMetrics } from '../engine/MonteCarloEngine';
import { TermInfoIcon } from '../components/TermInfo';

export type ZAxisMode = 'yield' | 'inflation' | 'illiquidity';
export type CameraPreset = 'observatory' | 'risk-return' | 'yield-return' | 'top-down';

interface Frontier3DSceneProps {
  theme: ThemeMode;
  frontier: FrontierAnalysisResult;
  liveMetrics: PortfolioMetrics;
  mandate: ClientMandate;
  zAxisMode: ZAxisMode;
  onZAxisModeChange: (mode: ZAxisMode) => void;
  onApplyWeights: (weights: number[], label?: string) => void;
}

const HALF = 3.5; // Coordinate box spans [-3.5, +3.5]

// Axis domain bounds
const X_MIN = 0.0;
const X_MAX = 0.175; // 0% to 17.5% Volatility
const Y_MIN = 0.038;
const Y_MAX = 0.122; // 3.8% to 12.2% Expected Return

function getZDomain(mode: ZAxisMode): {
  min: number;
  max: number;
  label: string;
  shortLabel: string;
  format: (v: number) => string;
} {
  if (mode === 'yield') {
    return {
      min: 0.014,
      max: 0.088,
      label: 'CASH YIELD (%)',
      shortLabel: 'Cash Yield',
      format: (v) => `${(v * 100).toFixed(1)}%`,
    };
  }
  if (mode === 'inflation') {
    return {
      min: -0.25,
      max: 0.9,
      label: 'INFLATION BETA (β)',
      shortLabel: 'Inflation β',
      format: (v) => `${v.toFixed(2)}β`,
    };
  }
  return {
    min: 0,
    max: 95,
    label: 'ILLIQUIDITY SCORE (%)',
    shortLabel: 'Illiquidity',
    format: (v) => `${v.toFixed(0)}%`,
  };
}

function getZValue(
  pt: { cashYield: number; inflationBeta: number; illiquidityScore: number },
  mode: ZAxisMode
): number {
  if (mode === 'yield') return pt.cashYield;
  if (mode === 'inflation') return pt.inflationBeta;
  return pt.illiquidityScore;
}

function mapCoord(val: number, min: number, max: number): number {
  const t = Math.max(0, Math.min(1, (val - min) / (max - min)));
  return -HALF + t * (HALF * 2);
}

function pointToVec3(
  pt: {
    volatility: number;
    expectedReturn: number;
    cashYield: number;
    inflationBeta: number;
    illiquidityScore: number;
  },
  zAxisMode: ZAxisMode
): [number, number, number] {
  const zDom = getZDomain(zAxisMode);
  const x = mapCoord(pt.volatility, X_MIN, X_MAX);
  const y = mapCoord(pt.expectedReturn, Y_MIN, Y_MAX);
  const z = mapCoord(getZValue(pt, zAxisMode), zDom.min, zDom.max);
  return [x, y, z];
}

function sharpeToColor(
  sharpe: number,
  compliant: boolean,
  dimNonCompliant: boolean,
  isDark: boolean
): THREE.Color {
  // Normalize Sharpe roughly from 0.15 to 0.92
  const t = Math.max(0, Math.min(1, (sharpe - 0.15) / 0.77));
  const c = new THREE.Color();

  const lowCol = isDark ? '#3b4c6b' : '#94a3b8';
  const midCol = isDark ? '#38bdf8' : '#0284c7';
  const tealCol = isDark ? '#2dd4bf' : '#0f766e';
  const highCol = isDark ? '#fbbf24' : '#d97706';

  if (t < 0.45) {
    c.lerpColors(new THREE.Color(lowCol), new THREE.Color(midCol), t / 0.45);
  } else if (t < 0.78) {
    c.lerpColors(new THREE.Color(midCol), new THREE.Color(tealCol), (t - 0.45) / 0.33);
  } else {
    c.lerpColors(new THREE.Color(tealCol), new THREE.Color(highCol), (t - 0.78) / 0.22);
  }

  if (dimNonCompliant && !compliant) {
    if (isDark) {
      c.multiplyScalar(0.32);
    } else {
      c.lerp(new THREE.Color('#e2e8f0'), 0.72);
    }
  }
  return c;
}

const CAMERA_PRESETS: Record<CameraPreset, [number, number, number]> = {
  observatory: [9.0, 5.4, 9.6],
  'risk-return': [0.0, 0.2, 13.0],
  'yield-return': [13.0, 0.2, 0.0],
  'top-down': [0.0, 13.6, 0.15],
};

function CameraRig({
  preset,
  presetTrigger,
  autoRotate,
}: {
  preset: CameraPreset;
  presetTrigger: number;
  autoRotate: boolean;
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const targetPosRef = useRef<THREE.Vector3 | null>(null);

  useEffect(() => {
    const [x, y, z] = CAMERA_PRESETS[preset];
    targetPosRef.current = new THREE.Vector3(x, y, z);
  }, [preset, presetTrigger]);

  useFrame((_, delta) => {
    if (targetPosRef.current) {
      camera.position.lerp(targetPosRef.current, Math.min(1, delta * 5.5));
      if (camera.position.distanceTo(targetPosRef.current) < 0.06) {
        camera.position.copy(targetPosRef.current);
        targetPosRef.current = null;
      }
      controlsRef.current?.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      minDistance={5.5}
      maxDistance={21}
      autoRotate={autoRotate}
      autoRotateSpeed={0.55}
      onStart={() => {
        targetPosRef.current = null;
      }}
    />
  );
}

function ObservatoryAxes({ zAxisMode, isDark }: { zAxisMode: ZAxisMode; isDark: boolean }) {
  const zDom = getZDomain(zAxisMode);

  const gridLines = useMemo(() => {
    const lines: { start: [number, number, number]; end: [number, number, number] }[] = [];
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const coord = -HALF + (i / steps) * (HALF * 2);
      // Floor plane (y = -HALF)
      lines.push({ start: [coord, -HALF, -HALF], end: [coord, -HALF, HALF] });
      lines.push({ start: [-HALF, -HALF, coord], end: [HALF, -HALF, coord] });
      // Back Risk-Return plane (z = -HALF)
      lines.push({ start: [coord, -HALF, -HALF], end: [coord, HALF, -HALF] });
      lines.push({ start: [-HALF, coord, -HALF], end: [HALF, coord, -HALF] });
      // Left Yield-Return plane (x = -HALF)
      lines.push({ start: [-HALF, coord, -HALF], end: [-HALF, coord, HALF] });
      lines.push({ start: [-HALF, -HALF, coord], end: [-HALF, HALF, coord] });
    }
    return lines;
  }, []);

  const xTicks = [0.02, 0.06, 0.1, 0.14, 0.17];
  const yTicks = [0.05, 0.07, 0.09, 0.11];
  const zTicks = useMemo(() => {
    if (zAxisMode === 'yield') return [0.02, 0.04, 0.06, 0.08];
    if (zAxisMode === 'inflation') return [-0.1, 0.2, 0.5, 0.8];
    return [15, 40, 65, 90];
  }, [zAxisMode]);

  return (
    <group>
      {/* Subtle architectural coordinate planes */}
      {gridLines.map((l, idx) => (
        <Line
          key={idx}
          points={[l.start, l.end]}
          color={isDark ? '#262b36' : '#cbd5e1'}
          lineWidth={0.75}
          transparent
          opacity={isDark ? 0.55 : 0.7}
        />
      ))}

      {/* Primary axis rails */}
      <Line
        points={[
          [-HALF, -HALF, HALF],
          [HALF, -HALF, HALF],
        ]}
        color={isDark ? '#38bdf8' : '#0284c7'}
        lineWidth={1.5}
      />
      <Line
        points={[
          [-HALF, -HALF, -HALF],
          [-HALF, HALF, -HALF],
        ]}
        color={isDark ? '#2dd4bf' : '#0f766e'}
        lineWidth={1.5}
      />
      <Line
        points={[
          [HALF, -HALF, -HALF],
          [HALF, -HALF, HALF],
        ]}
        color={isDark ? '#fbbf24' : '#d97706'}
        lineWidth={1.5}
      />

      {/* X-Axis Ticks & Title */}
      {xTicks.map((v) => (
        <Html
          key={`xt-${v}`}
          position={[mapCoord(v, X_MIN, X_MAX), -HALF - 0.25, HALF + 0.25]}
          center
          zIndexRange={[5, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <span
            className="font-mono-num text-[10px] whitespace-nowrap select-none"
            style={{ color: isDark ? '#9ca3af' : '#4b5563' }}
          >
            {(v * 100).toFixed(0)}%
          </span>
        </Html>
      ))}
      <Html position={[0, -HALF - 0.58, HALF + 0.55]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
        <span
          className="text-[11px] font-semibold whitespace-nowrap select-none"
          style={{ color: isDark ? '#7dd3fc' : '#0369a1' }}
        >
          Volatility (%)
        </span>
      </Html>

      {/* Y-Axis Ticks & Title */}
      {yTicks.map((v) => (
        <Html
          key={`yt-${v}`}
          position={[-HALF - 0.35, mapCoord(v, Y_MIN, Y_MAX), -HALF - 0.1]}
          center
          zIndexRange={[5, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <span
            className="font-mono-num text-[10px] whitespace-nowrap select-none"
            style={{ color: isDark ? '#9ca3af' : '#4b5563' }}
          >
            {(v * 100).toFixed(0)}%
          </span>
        </Html>
      ))}
      <Html position={[-HALF - 0.1, HALF + 0.45, -HALF]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
        <span
          className="text-[11px] font-semibold whitespace-nowrap select-none"
          style={{ color: isDark ? '#5eead4' : '#0f766e' }}
        >
          Expected Return (%)
        </span>
      </Html>

      {/* Z-Axis Ticks & Title */}
      {zTicks.map((v) => (
        <Html
          key={`zt-${v}`}
          position={[HALF + 0.35, -HALF - 0.22, mapCoord(v, zDom.min, zDom.max)]}
          center
          zIndexRange={[5, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <span
            className="font-mono-num text-[10px] whitespace-nowrap select-none"
            style={{ color: isDark ? '#9ca3af' : '#4b5563' }}
          >
            {zDom.format(v)}
          </span>
        </Html>
      ))}
      <Html position={[HALF + 0.85, -HALF - 0.52, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
        <span
          className="text-[11px] font-semibold whitespace-nowrap select-none"
          style={{ color: isDark ? '#fcd34d' : '#b45309' }}
        >
          {zDom.shortLabel}
        </span>
      </Html>
    </group>
  );
}

function InstancedPortfolioCloud({
  cloud,
  zAxisMode,
  dimNonCompliant,
  isDark,
  onHover,
  onSelect,
}: {
  cloud: FrontierPortfolioPoint[];
  zAxisMode: ZAxisMode;
  dimNonCompliant: boolean;
  isDark: boolean;
  onHover: (pt: FrontierPortfolioPoint | null) => void;
  onSelect: (pt: FrontierPortfolioPoint) => void;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    for (let i = 0; i < cloud.length; i++) {
      const pt = cloud[i];
      const [x, y, z] = pointToVec3(pt, zAxisMode);
      dummy.position.set(x, y, z);
      const scale =
        pt.meetsAllMandateGuardrails
          ? 1.15
          : pt.meetsIlliquidityCap
          ? 0.92
          : dimNonCompliant
          ? 0.62
          : 0.85;
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      const col = sharpeToColor(pt.sharpe, pt.meetsIlliquidityCap, dimNonCompliant, isDark);
      mesh.setColorAt(i, col);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [cloud, zAxisMode, dimNonCompliant, isDark, dummy]);

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (e.instanceId !== undefined && cloud[e.instanceId]) {
      onHover(cloud[e.instanceId]);
      document.body.style.cursor = 'pointer';
    }
  };

  const handlePointerOut = () => {
    onHover(null);
    document.body.style.cursor = 'default';
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.instanceId !== undefined && cloud[e.instanceId]) {
      onSelect(cloud[e.instanceId]);
    }
  };

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, cloud.length]}
      onPointerMove={handlePointerMove}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      <icosahedronGeometry args={[0.052, 1]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

function MandateTargetZone({
  mandate,
  zAxisMode,
  isCompliant,
}: {
  mandate: ClientMandate;
  zAxisMode: ZAxisMode;
  isCompliant: boolean;
}) {
  const zDom = getZDomain(zAxisMode);

  const bounds = useMemo(() => {
    const x0 = mapCoord(X_MIN, X_MIN, X_MAX);
    const x1 = mapCoord(mandate.maxVolatility, X_MIN, X_MAX);
    const y0 = mapCoord(mandate.targetReturn, Y_MIN, Y_MAX);
    const y1 = mapCoord(Y_MAX, Y_MIN, Y_MAX);

    let z0: number;
    let z1: number;
    if (zAxisMode === 'yield') {
      z0 = mapCoord(mandate.minCashYield, zDom.min, zDom.max);
      z1 = mapCoord(zDom.max, zDom.min, zDom.max);
    } else if (zAxisMode === 'inflation') {
      z0 = mapCoord(mandate.minInflationBeta, zDom.min, zDom.max);
      z1 = mapCoord(zDom.max, zDom.min, zDom.max);
    } else {
      z0 = mapCoord(0, zDom.min, zDom.max);
      z1 = mapCoord(mandate.maxIlliquidityCap, zDom.min, zDom.max);
    }

    const w = Math.max(0.2, x1 - x0);
    const h = Math.max(0.2, y1 - y0);
    const d = Math.max(0.2, z1 - z0);

    return {
      center: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2] as [number, number, number],
      size: [w, h, d] as [number, number, number],
      topCorner: [x0 + w * 0.5, y1 + 0.14, z1] as [number, number, number],
    };
  }, [mandate, zAxisMode, zDom]);

  const edgesGeom = useMemo(() => {
    const box = new THREE.BoxGeometry(bounds.size[0], bounds.size[1], bounds.size[2]);
    const edges = new THREE.EdgesGeometry(box);
    box.dispose();
    return edges;
  }, [bounds.size]);

  useEffect(() => {
    return () => edgesGeom.dispose();
  }, [edgesGeom]);

  const zoneColor = isCompliant ? '#10b981' : '#f59e0b';

  return (
    <group position={bounds.center}>
      <mesh>
        <boxGeometry args={bounds.size} />
        <meshBasicMaterial
          color={zoneColor}
          transparent
          opacity={isCompliant ? 0.08 : 0.06}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <lineSegments geometry={edgesGeom}>
        <lineBasicMaterial color={zoneColor} transparent opacity={0.55} />
      </lineSegments>
      <Html
        position={[0, bounds.size[1] / 2 + 0.22, bounds.size[2] / 2]}
        center
        zIndexRange={[5, 0]}
        style={{ pointerEvents: 'none' }}
      >
        <div
          className="px-2 py-0.5 rounded text-[10px] font-medium border whitespace-nowrap select-none shadow-sm"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: isCompliant ? 'var(--positive-border)' : 'var(--warning-border)',
            color: isCompliant ? 'var(--positive)' : 'var(--warning)',
          }}
        >
          Target Zone
        </div>
      </Html>
    </group>
  );
}

function LivePortfolioBeacon({
  metrics,
  zAxisMode,
}: {
  metrics: PortfolioMetrics;
  zAxisMode: ZAxisMode;
}) {
  const pos = useMemo(() => pointToVec3(metrics, zAxisMode), [metrics, zAxisMode]);
  const ringRef = useRef<THREE.Mesh>(null);
  const pulseRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (ringRef.current) {
      ringRef.current.rotation.z = t * 1.1;
      ringRef.current.rotation.x = Math.PI / 2 + Math.sin(t * 0.7) * 0.25;
    }
    if (pulseRef.current) {
      const s = 1 + Math.sin(t * 3.2) * 0.14;
      pulseRef.current.scale.setScalar(s);
    }
  });

  const lineHex = metrics.allGuardrailsPassed ? '#0f766e' : '#be123c';
  const hdrColor: [number, number, number] = metrics.allGuardrailsPassed
    ? [0.08, 0.55, 0.5]
    : [0.85, 0.12, 0.25];

  return (
    <group>
      {/* Projection drop-lines to Floor (Risk-Z) and Backplane (Risk-Return) */}
      <Line
        points={[pos, [pos[0], -HALF, pos[2]]]}
        color={lineHex}
        lineWidth={1.2}
        dashed
        dashSize={0.14}
        gapSize={0.1}
        transparent
        opacity={0.7}
      />
      <Line
        points={[pos, [pos[0], pos[1], -HALF]]}
        color={lineHex}
        lineWidth={1}
        dashed
        dashSize={0.14}
        gapSize={0.12}
        transparent
        opacity={0.4}
      />
      {/* Floor shadow reticle */}
      <mesh position={[pos[0], -HALF + 0.01, pos[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.14, 0.22, 24]} />
        <meshBasicMaterial color={lineHex} transparent opacity={0.7} side={THREE.DoubleSide} />
      </mesh>

      {/* Pulsing live portfolio core */}
      <group position={pos}>
        <mesh ref={pulseRef}>
          <sphereGeometry args={[0.17, 24, 24]} />
          <meshBasicMaterial color={hdrColor} toneMapped={false} />
        </mesh>
        <mesh ref={ringRef}>
          <torusGeometry args={[0.31, 0.022, 12, 36]} />
          <meshBasicMaterial color={hdrColor} toneMapped={false} />
        </mesh>
        <Html position={[0, 0.46, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div
            className="px-2 py-0.5 rounded-md text-[11px] font-mono-num font-semibold shadow-md border whitespace-nowrap select-none"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: metrics.allGuardrailsPassed
                ? 'var(--accent-border)'
                : 'var(--danger-border)',
              color: metrics.allGuardrailsPassed ? 'var(--accent-text)' : 'var(--danger)',
            }}
          >
            You · {metrics.sharpe.toFixed(2)}
          </div>
        </Html>
      </group>
    </group>
  );
}

function OptimalMarker({
  point,
  zAxisMode,
  label,
  hdrColor,
  badgeClass,
  onClick,
}: {
  point: FrontierPortfolioPoint;
  zAxisMode: ZAxisMode;
  label: string;
  hdrColor: [number, number, number];
  badgeClass: string;
  onClick: () => void;
}) {
  const pos = useMemo(() => pointToVec3(point, zAxisMode), [point, zAxisMode]);
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (meshRef.current) {
      meshRef.current.rotation.y = clock.getElapsedTime() * 0.9;
    }
  });

  return (
    <group position={pos}>
      <mesh
        ref={meshRef}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'default';
        }}
      >
        <octahedronGeometry args={[0.16, 0]} />
        <meshBasicMaterial color={hdrColor} toneMapped={false} />
      </mesh>
      <Html position={[0, -0.36, 0]} center zIndexRange={[5, 0]}>
        <button
          type="button"
          onClick={onClick}
          className={`px-1.5 py-0.5 rounded text-[9px] font-mono-num font-semibold tracking-wider border whitespace-nowrap cursor-pointer transition-transform hover:scale-105 ${badgeClass}`}
        >
          {label}
        </button>
      </Html>
    </group>
  );
}

function FrontierSpines({
  frontier,
  zAxisMode,
  isDark,
}: {
  frontier: FrontierAnalysisResult;
  zAxisMode: ZAxisMode;
  isDark: boolean;
}) {
  const unconstrainedPts = useMemo(
    () => frontier.unconstrainedSpine.map((p) => pointToVec3(p, zAxisMode)),
    [frontier.unconstrainedSpine, zAxisMode]
  );

  const constrainedPts = useMemo(
    () => frontier.constrainedSpine.map((p) => pointToVec3(p, zAxisMode)),
    [frontier.constrainedSpine, zAxisMode]
  );

  return (
    <group>
      {/* Unconstrained global efficient frontier */}
      <Line
        points={unconstrainedPts}
        color={isDark ? '#38bdf8' : '#0284c7'}
        lineWidth={1.5}
        dashed
        dashSize={0.16}
        gapSize={0.1}
        transparent
        opacity={0.5}
      />

      {/* Active Mandate Illiquidity-Constrained Frontier Spine */}
      <Line
        points={constrainedPts}
        color={isDark ? '#fbbf24' : '#d97706'}
        lineWidth={2.6}
      />
    </group>
  );
}

class CanvasErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--text-secondary)] text-xs p-6 text-center">
          3D view is unavailable in this browser context. All charts and tables below remain active.
        </div>
      );
    }
    return this.props.children;
  }
}

export const Frontier3DScene: React.FC<Frontier3DSceneProps> = ({
  theme,
  frontier,
  liveMetrics,
  mandate,
  zAxisMode,
  onZAxisModeChange,
  onApplyWeights,
}) => {
  const isDark = theme === 'dark';
  const canvasBg = isDark ? '#12151c' : '#f8fafc';
  const [preset, setPreset] = useState<CameraPreset>('observatory');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [autoRotate, setAutoRotate] = useState(false);
  const [dimNonCompliant, setDimNonCompliant] = useState(true);
  const [hovered, setHovered] = useState<FrontierPortfolioPoint | null>(null);

  const triggerPreset = (p: CameraPreset) => {
    setPreset(p);
    setPresetTrigger((n) => n + 1);
  };

  const topHoveredSleeves = useMemo(() => {
    if (!hovered) return [];
    return hovered.weights
      .map((w, idx) => ({ sleeve: ASSET_SLEEVES[idx], w }))
      .sort((a, b) => b.w - a.w)
      .slice(0, 3);
  }, [hovered]);

  const compliantCloudCount = useMemo(
    () => frontier.cloud.filter((p) => p.meetsIlliquidityCap).length,
    [frontier.cloud]
  );

  return (
    <div
      className="relative isolate z-0 w-full h-full min-h-[380px] rounded-xl overflow-hidden border border-[var(--border-hairline)] shadow-sm"
      style={{ backgroundColor: canvasBg }}
    >
      <CanvasErrorBoundary>
        <Canvas
          camera={{ position: CAMERA_PRESETS.observatory, fov: 42, near: 0.1, far: 100 }}
          dpr={[1, 2]}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <color attach="background" args={[canvasBg]} />
          <fog attach="fog" args={[canvasBg, 19, 36]} />

          <ObservatoryAxes zAxisMode={zAxisMode} isDark={isDark} />

          <MandateTargetZone
            mandate={mandate}
            zAxisMode={zAxisMode}
            isCompliant={liveMetrics.allGuardrailsPassed}
          />

          <InstancedPortfolioCloud
            cloud={frontier.cloud}
            zAxisMode={zAxisMode}
            dimNonCompliant={dimNonCompliant}
            isDark={isDark}
            onHover={setHovered}
            onSelect={(pt) => onApplyWeights(pt.weights, 'Simulated Portfolio')}
          />

          <FrontierSpines frontier={frontier} zAxisMode={zAxisMode} isDark={isDark} />

          <LivePortfolioBeacon metrics={liveMetrics} zAxisMode={zAxisMode} />

          <OptimalMarker
            point={frontier.constrainedMaxSharpe}
            zAxisMode={zAxisMode}
            label={`Max Sharpe · ${frontier.constrainedMaxSharpe.sharpe.toFixed(2)}`}
            hdrColor={isDark ? [0.98, 0.75, 0.15] : [0.85, 0.46, 0.02]}
            badgeClass="bg-[var(--warning-soft)] border-[var(--warning-border)] text-[var(--warning)] shadow-sm"
            onClick={() =>
              onApplyWeights(
                frontier.constrainedMaxSharpe.weights,
                'Max Sharpe Portfolio'
              )
            }
          />

          <OptimalMarker
            point={frontier.constrainedMinVar}
            zAxisMode={zAxisMode}
            label={`Min Risk · ${(frontier.constrainedMinVar.volatility * 100).toFixed(1)}%`}
            hdrColor={isDark ? [0.38, 0.65, 0.98] : [0.01, 0.52, 0.78]}
            badgeClass="bg-[var(--info-soft)] border-[var(--info-border)] text-[var(--info)] shadow-sm"
            onClick={() =>
              onApplyWeights(frontier.constrainedMinVar.weights, 'Min Risk Portfolio')
            }
          />

          <CameraRig preset={preset} presetTrigger={presetTrigger} autoRotate={autoRotate} />
        </Canvas>
      </CanvasErrorBoundary>

      {/* Top-Left HUD: Z-Axis Switcher */}
      <div className="absolute top-3 left-3 flex flex-col gap-1.5 pointer-events-auto z-10">
        <div className="flex items-center gap-1 bg-[var(--bg-card)] border border-[var(--border-hairline)] rounded-lg p-1 shadow-sm w-fit">
          <span className="text-[11px] text-[var(--text-muted)] px-1.5 font-medium">
            Z-Axis
          </span>
          {(
            [
              { id: 'yield', label: 'Yield', termId: 'cash-yield' },
              { id: 'inflation', label: 'Inflation β', termId: 'inflation-beta' },
              { id: 'illiquidity', label: 'Illiquidity', termId: 'illiquidity-score' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onZAxisModeChange(item.id)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                zAxisMode === item.id
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
              }`}
            >
              <span>{item.label}</span>
              <TermInfoIcon termId={item.termId} />
            </button>
          ))}
        </div>
        <div className="px-2.5 py-1 rounded-md bg-[var(--bg-card)]/90 border border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] w-fit">
          {compliantCloudCount} of 1,500 within {mandate.maxIlliquidityCap}% cap · Click any point
        </div>
      </div>

      {/* Top-Right HUD: Camera Presets & Filter */}
      <div className="absolute top-3 right-3 flex flex-col items-end gap-1.5 pointer-events-auto z-10">
        <div className="flex items-center gap-1 bg-[var(--bg-card)] border border-[var(--border-hairline)] rounded-lg p-1 shadow-sm">
          {(
            [
              { id: 'observatory', label: '3D' },
              { id: 'risk-return', label: 'Risk/Ret' },
              { id: 'yield-return', label: 'Z/Ret' },
              { id: 'top-down', label: 'Top' },
            ] as const
          ).map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => triggerPreset(cam.id)}
              className={`px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                preset === cam.id
                  ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {cam.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setDimNonCompliant((v) => !v)}
            className="px-2.5 py-1 rounded-md text-[11px] font-medium border shadow-sm cursor-pointer transition-colors"
            style={{
              backgroundColor: dimNonCompliant ? 'var(--accent-soft)' : 'var(--bg-card)',
              borderColor: dimNonCompliant ? 'var(--accent-border)' : 'var(--border-hairline)',
              color: dimNonCompliant ? 'var(--accent-text)' : 'var(--text-secondary)',
            }}
          >
            {dimNonCompliant ? 'Dim >Cap: On' : 'Dim >Cap: Off'}
          </button>
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className="px-2.5 py-1 rounded-md text-[11px] font-medium border shadow-sm cursor-pointer transition-colors"
            style={{
              backgroundColor: autoRotate ? 'var(--warning-soft)' : 'var(--bg-card)',
              borderColor: autoRotate ? 'var(--warning-border)' : 'var(--border-hairline)',
              color: autoRotate ? 'var(--warning)' : 'var(--text-secondary)',
            }}
          >
            {autoRotate ? 'Orbit: On' : 'Orbit: Off'}
          </button>
        </div>
      </div>

      {/* Bottom-Left HUD: Legend */}
      <div className="absolute bottom-3 left-3 flex items-center gap-3 px-3 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)] shadow-sm text-[11px] text-[var(--text-secondary)] pointer-events-auto z-10">
        <div className="flex items-center gap-1.5">
          <span>Sharpe</span>
          <TermInfoIcon termId="sharpe-ratio" />
          <div className="w-14 h-2 rounded-full bg-gradient-to-r from-[#94a3b8] via-[#0f766e] to-[#d97706]" />
        </div>
        <span className="text-[var(--border-strong)]">|</span>
        <div className="flex items-center gap-1.5">
          <span className="w-3.5 h-[2px] bg-[#d97706] inline-block" />
          <span>Frontier</span>
          <TermInfoIcon termId="efficient-frontier" />
        </div>
      </div>

      {/* Bottom-Right HUD: Hovered Portfolio Inspector */}
      {hovered && (
        <div className="absolute bottom-3 right-3 w-64 p-3 rounded-lg bg-[var(--bg-card)] border border-[var(--border-strong)] shadow-lg z-20 pointer-events-none">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              Simulated Portfolio
            </span>
            <span
              className="text-[10px] font-mono-num font-semibold px-1.5 py-0.5 rounded"
              style={{
                backgroundColor: hovered.meetsIlliquidityCap
                  ? 'var(--positive-soft)'
                  : 'var(--danger-soft)',
                color: hovered.meetsIlliquidityCap ? 'var(--positive)' : 'var(--danger)',
              }}
            >
              {hovered.meetsIlliquidityCap ? 'Cap OK' : '>Cap'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs font-mono-num mb-2">
            <div>
              <div className="text-[var(--text-muted)] text-[10px] font-sans">Return</div>
              <div className="text-[var(--text-primary)] font-semibold">
                {(hovered.expectedReturn * 100).toFixed(2)}%
              </div>
            </div>
            <div>
              <div className="text-[var(--text-muted)] text-[10px] font-sans">Vol</div>
              <div className="text-[var(--text-primary)] font-semibold">
                {(hovered.volatility * 100).toFixed(2)}%
              </div>
            </div>
            <div>
              <div className="text-[var(--text-muted)] text-[10px] font-sans">Sharpe</div>
              <div className="text-[var(--accent-text)] font-semibold">
                {hovered.sharpe.toFixed(2)}
              </div>
            </div>
          </div>
          <div className="border-t border-[var(--border-hairline)] pt-1.5 text-[11px] text-[var(--text-secondary)] flex flex-wrap gap-x-2.5 gap-y-0.5">
            {topHoveredSleeves.map((item) => (
              <span key={item.sleeve.id} className="font-mono-num">
                <span style={{ color: item.sleeve.color }}>●</span> {item.sleeve.ticker}{' '}
                {(item.w * 100).toFixed(0)}%
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
