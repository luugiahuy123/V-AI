import React, { useEffect, useRef } from 'react';

interface AIOrbProps {
  /** Logical canvas size in CSS pixels */
  size?: number;
  className?: string;
  /** Subtle pointer parallax tilt */
  interactive?: boolean;
  /** Optional smooth luminous boost (0..1) when hovering related UI nodes */
  energyBoost?: number;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface Edge {
  a: number;
  b: number;
  phase: number;
  speed: number;
  hasPulse: boolean;
}

interface OrbitRingConfig {
  radiusScale: number;
  tiltX: number;
  tiltZ: number;
  speed: number;
  alpha: number;
  dashed: boolean;
  strokeWidth: number;
  color: string;
  beads: number[];
  hasRibbonArc?: boolean;
  ribbonColor?: string;
}

function generateFibonacciSphere(count: number): Vec3[] {
  const points: Vec3[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / Math.max(1, count - 1)) * 2;
    const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    points.push({
      x: Math.cos(theta) * radiusAtY,
      y,
      z: Math.sin(theta) * radiusAtY,
    });
  }
  return points;
}

function rotatePoint(p: Vec3, rotY: number, rotX: number, rotZ = 0): Vec3 {
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const x1 = p.x * cosY + p.z * sinY;
  const z1 = -p.x * sinY + p.z * cosY;

  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const y2 = p.y * cosX - z1 * sinX;
  const z2 = p.y * sinX + z1 * cosX;

  if (rotZ === 0) return { x: x1, y: y2, z: z2 };

  const cosZ = Math.cos(rotZ);
  const sinZ = Math.sin(rotZ);
  return {
    x: x1 * cosZ - y2 * sinZ,
    y: x1 * sinZ + y2 * cosZ,
    z: z2,
  };
}

function computeEdges(points: Vec3[], maxDist: number, pulseStride: number): Edge[] {
  const edges: Edge[] = [];
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const dx = points[i].x - points[j].x;
      const dy = points[i].y - points[j].y;
      const dz = points[i].z - points[j].z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist < maxDist) {
        const seed = (i * 31 + j * 17) % 100;
        edges.push({
          a: i,
          b: j,
          phase: seed / 100,
          speed: 0.14 + (seed % 9) * 0.017,
          hasPulse: seed % pulseStride === 0,
        });
      }
    }
  }
  return edges;
}

/**
 * Multi-layered optical 3D Neural Intelligence Sphere rendered on a high-DPI HTML5 canvas.
 */
export const AIOrb: React.FC<AIOrbProps> = ({
  size = 400,
  className = '',
  interactive = true,
  energyBoost = 0,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ targetX: 0, targetY: 0, currentX: 0, currentY: 0 });
  const boostRef = useRef({ target: energyBoost, current: energyBoost });

  useEffect(() => {
    boostRef.current.target = energyBoost;
  }, [energyBoost]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReduced = reducedMotionQuery.matches;

    const isCompact = size < 150;
    const isMedium = size >= 150 && size < 260;

    const outerPoints = generateFibonacciSphere(isCompact ? 34 : isMedium ? 52 : 82);
    const outerEdges = computeEdges(
      outerPoints,
      isCompact ? 0.74 : isMedium ? 0.62 : 0.54,
      isCompact ? 14 : 9
    );

    const innerPoints = generateFibonacciSphere(isCompact ? 18 : isMedium ? 28 : 42).map((p) => ({
      x: p.x * 0.62,
      y: p.y * 0.62,
      z: p.z * 0.62,
    }));
    const innerEdges = computeEdges(innerPoints, isCompact ? 0.54 : 0.44, 13);

    const rings: OrbitRingConfig[] = [
      {
        radiusScale: 1.24,
        tiltX: 1.18,
        tiltZ: -0.32,
        speed: 0.16,
        alpha: 0.36,
        dashed: false,
        strokeWidth: isCompact ? 0.9 : 1.15,
        color: '#0E6481',
        beads: [0.35, 3.5],
        hasRibbonArc: true,
        ribbonColor: '34, 184, 207',
      },
      {
        radiusScale: 1.44,
        tiltX: 1.32,
        tiltZ: 0.44,
        speed: -0.1,
        alpha: 0.24,
        dashed: true,
        strokeWidth: isCompact ? 0.7 : 0.95,
        color: '#179BB5',
        beads: [1.8],
        hasRibbonArc: !isCompact,
        ribbonColor: '14, 100, 129',
      },
      {
        radiusScale: 1.62,
        tiltX: 0.96,
        tiltZ: 0.15,
        speed: 0.065,
        alpha: 0.16,
        dashed: false,
        strokeWidth: 0.8,
        color: '#102A3A',
        beads: [4.65],
      },
    ];

    const dustCount = isCompact ? 10 : isMedium ? 16 : 30;
    const ambientDust = Array.from({ length: dustCount }, (_, idx) => {
      const angle = (idx / dustCount) * Math.PI * 2;
      const distFactor = 1.18 + ((idx * 37) % 11) * 0.056;
      const yOffset = Math.sin(idx * 2.3) * 0.56;
      return {
        angle,
        distFactor,
        yOffset,
        speed: (idx % 2 === 0 ? 1 : -1) * (0.036 + ((idx * 13) % 7) * 0.008),
        radius: isCompact ? 0.9 : idx % 4 === 0 ? 1.85 : 1.1,
        cyan: idx % 2 === 0,
      };
    });

    const cx = size / 2;
    const cy = size * (isCompact ? 0.5 : 0.475);
    const sphereRadius = size * (isCompact ? 0.285 : 0.268);
    const focalLength = size * 1.48;

    const project = (p: Vec3) => {
      const zWorld = p.z * sphereRadius;
      const scale = focalLength / (focalLength - zWorld);
      return {
        x: cx + p.x * sphereRadius * scale,
        y: cy + p.y * sphereRadius * scale,
        z: p.z,
        scale,
      };
    };

    const transformRingPoint = (ring: OrbitRingConfig, angle: number) => {
      const cosZ = Math.cos(ring.tiltZ);
      const sinZ = Math.sin(ring.tiltZ);
      const cosX = Math.cos(ring.tiltX);
      const sinX = Math.sin(ring.tiltX);

      const lx = Math.cos(angle) * ring.radiusScale;
      const ly = Math.sin(angle) * ring.radiusScale;
      const y1 = ly * cosX;
      const z1 = ly * sinX;
      const x2 = lx * cosZ - y1 * sinZ;
      const y2 = lx * sinZ + y1 * cosZ;
      return { x: x2, y: y2, z: z1 };
    };

    const drawOrbitHalf = (ring: OrbitRingConfig, t: number, boost: number, half: 'back' | 'front') => {
      const segments = isCompact ? 64 : 108;
      const rotOffset = t * ring.speed;

      ctx.save();
      ctx.beginPath();
      ctx.setLineDash(ring.dashed ? [3, 6] : []);

      let started = false;
      for (let i = 0; i <= segments; i++) {
        const angle = (i / segments) * Math.PI * 2 + rotOffset;
        const p3 = transformRingPoint(ring, angle);
        const isBack = p3.z < 0;
        const draw = half === 'back' ? isBack : !isBack;
        const p2 = project(p3);
        if (draw) {
          if (!started) {
            ctx.moveTo(p2.x, p2.y);
            started = true;
          } else {
            ctx.lineTo(p2.x, p2.y);
          }
        } else {
          started = false;
        }
      }

      ctx.strokeStyle = ring.color;
      ctx.globalAlpha = (half === 'back' ? ring.alpha * 0.42 : ring.alpha) * (1 + boost * 0.35);
      ctx.lineWidth = ring.strokeWidth;
      ctx.stroke();

      // Tapered luminous comet ribbon gliding along the orbital track
      if (ring.hasRibbonArc && ring.ribbonColor) {
        ctx.setLineDash([]);
        const trailSteps = 28;
        const trailSpan = 0.85;
        const headAngle = rotOffset * 1.45 + 0.9;
        for (let s = 0; s < trailSteps; s++) {
          const frac0 = s / trailSteps;
          const frac1 = (s + 1) / trailSteps;
          const a0 = headAngle - (1 - frac0) * trailSpan;
          const a1 = headAngle - (1 - frac1) * trailSpan;
          const p0 = transformRingPoint(ring, a0);
          const p1 = transformRingPoint(ring, a1);
          const isBack = (p0.z + p1.z) * 0.5 < 0;
          if ((half === 'back') !== isBack) continue;

          const s0 = project(p0);
          const s1 = project(p1);
          const depthAtten = half === 'back' ? 0.3 : 1;
          const alpha = Math.pow(frac1, 1.8) * (0.48 + boost * 0.28) * depthAtten;

          ctx.strokeStyle = `rgba(${ring.ribbonColor}, ${alpha})`;
          ctx.lineWidth = ring.strokeWidth + frac1 * (isCompact ? 1.1 : 1.7);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(s0.x, s0.y);
          ctx.lineTo(s1.x, s1.y);
          ctx.stroke();
        }
      }

      // Gliding light beads
      ctx.setLineDash([]);
      ring.beads.forEach((beadOffset) => {
        const angle = beadOffset + rotOffset;
        const p3 = transformRingPoint(ring, angle);
        const isBack = p3.z < 0;
        if ((half === 'back') !== isBack) return;

        const p2 = project(p3);
        const depthAlpha = half === 'back' ? 0.32 : 0.96;
        const haloR = (isCompact ? 6 : 11) + boost * 4;

        const glow = ctx.createRadialGradient(p2.x, p2.y, 0, p2.x, p2.y, haloR);
        glow.addColorStop(0, `rgba(126, 231, 245, ${depthAlpha * (0.68 + boost * 0.24)})`);
        glow.addColorStop(0.5, `rgba(34, 184, 207, ${depthAlpha * 0.2})`);
        glow.addColorStop(1, 'rgba(34, 184, 207, 0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p2.x, p2.y, haloR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = half === 'back' ? '#0E6481' : '#FFFFFF';
        ctx.globalAlpha = depthAlpha;
        ctx.beginPath();
        ctx.arc(p2.x, p2.y, half === 'back' ? 1.6 : isCompact ? 1.9 : 2.6, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();
    };

    const drawFrame = (t: number) => {
      ctx.clearRect(0, 0, size, size);

      pointerRef.current.currentX += (pointerRef.current.targetX - pointerRef.current.currentX) * 0.055;
      pointerRef.current.currentY += (pointerRef.current.targetY - pointerRef.current.currentY) * 0.055;
      boostRef.current.current += (boostRef.current.target - boostRef.current.current) * 0.06;

      const boost = boostRef.current.current;
      const rotY = t * 0.13 + pointerRef.current.currentX * 0.3;
      const rotX = 0.26 + Math.sin(t * 0.21) * 0.07 + pointerRef.current.currentY * 0.18;

      // 1. Soft atmospheric ambient aura
      const aura = ctx.createRadialGradient(
        cx,
        cy,
        sphereRadius * 0.18,
        cx,
        cy,
        sphereRadius * 1.92
      );
      aura.addColorStop(0, `rgba(34, 184, 207, ${0.22 + boost * 0.12})`);
      aura.addColorStop(0.42, `rgba(14, 100, 129, ${0.1 + boost * 0.05})`);
      aura.addColorStop(1, 'rgba(241, 247, 250, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, sphereRadius * 1.92, 0, Math.PI * 2);
      ctx.fill();

      // Grounded shadow + soft refracted cyan caustic pool on floor plane
      if (!isCompact) {
        const floorY = cy + sphereRadius * 1.44;
        const shadowGrad = ctx.createRadialGradient(cx, floorY, 2, cx, floorY, sphereRadius * 1.18);
        shadowGrad.addColorStop(0, 'rgba(10, 34, 48, 0.14)');
        shadowGrad.addColorStop(0.48, 'rgba(14, 100, 129, 0.05)');
        shadowGrad.addColorStop(1, 'rgba(16, 42, 58, 0)');

        ctx.save();
        ctx.translate(cx, floorY);
        ctx.scale(1, 0.19);
        ctx.translate(-cx, -floorY);
        ctx.fillStyle = shadowGrad;
        ctx.beginPath();
        ctx.arc(cx, floorY, sphereRadius * 1.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Subtle refracted caustic core inside shadow
        const caustic = ctx.createRadialGradient(cx, floorY, 1, cx, floorY, sphereRadius * 0.56);
        caustic.addColorStop(0, `rgba(34, 184, 207, ${0.24 + boost * 0.14})`);
        caustic.addColorStop(1, 'rgba(34, 184, 207, 0)');
        ctx.save();
        ctx.translate(cx, floorY);
        ctx.scale(1, 0.16);
        ctx.translate(-cx, -floorY);
        ctx.fillStyle = caustic;
        ctx.beginPath();
        ctx.arc(cx, floorY, sphereRadius * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2. Back halves of tilted orbital rings
      rings.forEach((ring) => drawOrbitHalf(ring, t, boost, 'back'));

      // Pre-project outer shell
      const outerProjected = outerPoints.map((p) => {
        const r = rotatePoint(p, rotY, rotX);
        return { ...project(r), rawZ: r.z };
      });

      // 3. Far-side outer lattice edges
      ctx.save();
      ctx.lineWidth = isCompact ? 0.55 : 0.72;
      for (let i = 0; i < outerEdges.length; i++) {
        const e = outerEdges[i];
        const a = outerProjected[e.a];
        const b = outerProjected[e.b];
        const avgZ = (a.rawZ + b.rawZ) * 0.5;
        if (avgZ >= 0) continue;
        const opacity = Math.max(0.03, (avgZ + 1) * 0.15);
        ctx.strokeStyle = `rgba(16, 42, 58, ${opacity})`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();

      // 4. Deep Abyssal Volumetric Sphere Base
      const sphereR = sphereRadius * 0.89;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, sphereR, 0, Math.PI * 2);
      ctx.clip();

      const bodyGrad = ctx.createRadialGradient(
        cx - sphereR * 0.36,
        cy - sphereR * 0.38,
        sphereR * 0.04,
        cx + sphereR * 0.12,
        cy + sphereR * 0.14,
        sphereR * 1.18
      );
      bodyGrad.addColorStop(0, '#E9FCFF');
      bodyGrad.addColorStop(0.2, '#5DD3E6');
      bodyGrad.addColorStop(0.46, '#0E6D8C');
      bodyGrad.addColorStop(0.76, '#0C3B51');
      bodyGrad.addColorStop(1, '#091F2C');
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(cx - sphereR, cy - sphereR, sphereR * 2, sphereR * 2);

      // Soft lower-right subsurface teal bounce illumination
      const bounceGrad = ctx.createRadialGradient(
        cx + sphereR * 0.48,
        cy + sphereR * 0.54,
        2,
        cx + sphereR * 0.42,
        cy + sphereR * 0.48,
        sphereR * 0.82
      );
      bounceGrad.addColorStop(0, `rgba(34, 184, 207, ${0.42 + boost * 0.18})`);
      bounceGrad.addColorStop(0.55, 'rgba(14, 100, 129, 0.16)');
      bounceGrad.addColorStop(1, 'rgba(10, 34, 48, 0)');
      ctx.fillStyle = bounceGrad;
      ctx.fillRect(cx - sphereR, cy - sphereR, sphereR * 2, sphereR * 2);

      // 5. Counter-rotating inner intelligence lattice
      const innerRotY = -t * 0.22 - pointerRef.current.currentX * 0.14;
      const innerRotX = -0.35 + Math.cos(t * 0.19) * 0.1;
      const innerProj = innerPoints.map((p) => {
        const r = rotatePoint(p, innerRotY, innerRotX);
        return { ...project(r), rawZ: r.z };
      });

      ctx.lineWidth = isCompact ? 0.5 : 0.7;
      for (let i = 0; i < innerEdges.length; i++) {
        const e = innerEdges[i];
        const a = innerProj[e.a];
        const b = innerProj[e.b];
        const avgZ = (a.rawZ + b.rawZ) * 0.5;
        const alpha = 0.08 + (avgZ + 0.65) * (0.26 + boost * 0.14);
        ctx.strokeStyle = `rgba(182, 245, 255, ${Math.min(0.45, Math.max(0.05, alpha))})`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      innerProj.forEach((n) => {
        const depth = (n.rawZ + 0.65) / 1.3;
        if (depth < 0.1) return;
        ctx.fillStyle = `rgba(225, 251, 255, ${Math.min(0.9, depth * 0.72)})`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, (isCompact ? 0.85 : 1.15) + depth * 0.7, 0, Math.PI * 2);
        ctx.fill();
      });

      // Breathing central intelligence heart glow
      const pulse = 0.94 + Math.sin(t * 1.45) * 0.06;
      const coreGlow = ctx.createRadialGradient(
        cx - sphereR * 0.08,
        cy - sphereR * 0.1,
        1,
        cx,
        cy,
        sphereR * 0.56 * pulse
      );
      coreGlow.addColorStop(0, `rgba(255, 255, 255, ${0.78 + boost * 0.16})`);
      coreGlow.addColorStop(0.32, `rgba(126, 231, 245, ${0.42 + boost * 0.16})`);
      coreGlow.addColorStop(0.7, 'rgba(34, 184, 207, 0.08)');
      coreGlow.addColorStop(1, 'rgba(34, 184, 207, 0)');
      ctx.fillStyle = coreGlow;
      ctx.fillRect(cx - sphereR, cy - sphereR, sphereR * 2, sphereR * 2);

      // Subtle architectural meridian arcs inside the glass shell
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.ellipse(cx, cy, sphereR * 0.99, sphereR * 0.28, -0.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, cy, sphereR * 0.99, sphereR * 0.28, 0.52, 0, Math.PI * 2);
      ctx.stroke();

      // Upper-left crisp studio glass dome specular reflection
      ctx.save();
      ctx.translate(cx - sphereR * 0.34, cy - sphereR * 0.4);
      ctx.rotate(-0.62);
      const specGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, sphereR * 0.44);
      specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.62)');
      specGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.18)');
      specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = specGrad;
      ctx.scale(1.15, 0.64);
      ctx.beginPath();
      ctx.arc(0, 0, sphereR * 0.44, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Fresnel grazing rim glow around the glass perimeter
      const fresnel = ctx.createRadialGradient(cx, cy, sphereR * 0.68, cx, cy, sphereR * 1.01);
      fresnel.addColorStop(0, 'rgba(126, 231, 245, 0)');
      fresnel.addColorStop(0.82, `rgba(126, 231, 245, ${0.18 + boost * 0.14})`);
      fresnel.addColorStop(0.96, `rgba(225, 252, 255, ${0.46 + boost * 0.2})`);
      fresnel.addColorStop(1, 'rgba(255, 255, 255, 0.68)');
      ctx.fillStyle = fresnel;
      ctx.fillRect(cx - sphereR, cy - sphereR, sphereR * 2, sphereR * 2);

      ctx.restore();

      // Subtle outer hairline glass border
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(cx, cy, sphereR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 6. Front-side outer neural mesh + traveling luminous data pulses
      ctx.save();
      for (let i = 0; i < outerEdges.length; i++) {
        const e = outerEdges[i];
        const a = outerProjected[e.a];
        const b = outerProjected[e.b];
        const avgZ = (a.rawZ + b.rawZ) * 0.5;
        if (avgZ < -0.04) continue;

        const opacity = Math.min(0.52, 0.08 + avgZ * (0.36 + boost * 0.14));
        ctx.strokeStyle =
          avgZ > 0.45
            ? `rgba(182, 246, 255, ${opacity})`
            : `rgba(126, 231, 245, ${opacity * 0.72})`;
        ctx.lineWidth = avgZ > 0.48 ? 0.9 : 0.65;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        if (e.hasPulse && avgZ > 0.12) {
          const prog = (t * e.speed * (1 + boost * 0.35) + e.phase) % 1;
          const px = a.x + (b.x - a.x) * prog;
          const py = a.y + (b.y - a.y) * prog;
          const fade = Math.sin(prog * Math.PI);

          ctx.fillStyle = `rgba(255, 255, 255, ${fade * 0.95})`;
          ctx.beginPath();
          ctx.arc(px, py, isCompact ? 1.2 : 1.75, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // 7. Depth-sorted outer nodes
      const sortedNodes = [...outerProjected].sort((a, b) => a.rawZ - b.rawZ);
      sortedNodes.forEach((n) => {
        if (n.rawZ < -0.18) return;
        const depth = (n.rawZ + 1) * 0.5;
        const r = (isCompact ? 0.9 : 1.15) + depth * (isCompact ? 0.85 : 1.35);
        const alpha = 0.25 + depth * 0.75;

        if (n.rawZ > 0.55) {
          const glow = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, r * 3.4);
          glow.addColorStop(0, `rgba(165, 243, 252, ${alpha * (0.52 + boost * 0.22)})`);
          glow.addColorStop(1, 'rgba(34, 184, 207, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(n.x, n.y, r * 3.4, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle =
          n.rawZ > 0.45
            ? `rgba(255, 255, 255, ${alpha})`
            : `rgba(165, 243, 252, ${alpha * 0.85})`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
        ctx.fill();
      });

      // 8. Front halves of tilted orbital rings
      rings.forEach((ring) => drawOrbitHalf(ring, t, boost, 'front'));

      // 9. Ambient suspended particles
      ctx.save();
      ambientDust.forEach((pt) => {
        const angle = pt.angle + t * pt.speed;
        const p3 = {
          x: Math.cos(angle) * pt.distFactor,
          y: pt.yOffset + Math.sin(t * 0.55 + pt.angle) * 0.045,
          z: Math.sin(angle) * pt.distFactor,
        };
        const p2 = project(p3);
        const alpha = Math.max(0.1, Math.min(0.55, (p3.z + 1.4) * 0.2)) * (1 + boost * 0.28);
        ctx.fillStyle = pt.cyan
          ? `rgba(34, 184, 207, ${alpha})`
          : `rgba(14, 100, 129, ${alpha * 0.85})`;
        ctx.beginPath();
        ctx.arc(p2.x, p2.y, pt.radius, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    };

    let rafId = 0;
    const startTime = performance.now();

    const animate = (now: number) => {
      const elapsed = (now - startTime) * 0.001;
      drawFrame(elapsed);
      if (!prefersReduced) {
        rafId = requestAnimationFrame(animate);
      }
    };

    drawFrame(1.65);
    if (!prefersReduced) {
      rafId = requestAnimationFrame(animate);
    }

    const handleMotionChange = (e: MediaQueryListEvent) => {
      prefersReduced = e.matches;
      if (prefersReduced && rafId) {
        cancelAnimationFrame(rafId);
        drawFrame(1.65);
      } else if (!prefersReduced) {
        rafId = requestAnimationFrame(animate);
      }
    };
    reducedMotionQuery.addEventListener('change', handleMotionChange);

    const handlePointerMove = (e: PointerEvent) => {
      if (!interactive || prefersReduced) return;
      const rect = canvas.getBoundingClientRect();
      const relX = (e.clientX - (rect.left + rect.width / 2)) / (window.innerWidth * 0.45);
      const relY = (e.clientY - (rect.top + rect.height / 2)) / (window.innerHeight * 0.45);
      pointerRef.current.targetX = Math.max(-1, Math.min(1, relX));
      pointerRef.current.targetY = Math.max(-1, Math.min(1, relY));
    };

    const handlePointerLeave = () => {
      pointerRef.current.targetX = 0;
      pointerRef.current.targetY = 0;
    };

    if (interactive) {
      window.addEventListener('pointermove', handlePointerMove, { passive: true });
      window.addEventListener('pointerleave', handlePointerLeave);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      reducedMotionQuery.removeEventListener('change', handleMotionChange);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [size, interactive]);

  return (
    <div
      className={`relative flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
};
