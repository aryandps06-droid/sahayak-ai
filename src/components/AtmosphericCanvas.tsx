import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';

interface AtmosphericCanvasProps {
  hoverActive: boolean;
  overlayOpen: boolean;
}

interface NodePoint {
  x: number;
  y: number;
  z: number; // Depth [0.1..1.0], smaller = closer
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  pulseSpeed: number;
  hue: 'cream' | 'mint' | 'emerald';
  disperseAngle: number;
}

interface Mote {
  x: number;
  y: number;
  size: number;
  speedY: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  alpha: number;
}

interface TrailPulse {
  ribbonIndex: number;
  progress: number;
  speed: number;
  size: number;
}

/**
 * Full-viewport atmospheric canvas representing human connection and assistance.
 * Features deep forest-green depth, gentle wheel/touch wander drift,
 * pointer repulsion & proximity glow, flowing light trails, and CTA hover dispersion.
 */
export function AtmosphericCanvas({
  hoverActive,
  overlayOpen,
}: AtmosphericCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hoverRef = useRef(hoverActive);
  const overlayRef = useRef(overlayOpen);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    hoverRef.current = hoverActive;
  }, [hoverActive]);

  useEffect(() => {
    overlayRef.current = overlayOpen;
  }, [overlayOpen]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let animationFrameId = 0;
    let wanderVelocity = 0;
    let hoverBlend = 0;
    let lastTouchY: number | null = null;

    const pointer = {
      x: width * 0.5,
      y: height * 0.5,
      targetX: width * 0.5,
      targetY: height * 0.5,
      active: false,
    };

    const createSceneEntities = () => {
      const isMobile = width <= 820;
      const nodeCount = isMobile ? 26 : 52;
      const moteCount = isMobile ? 28 : 64;

      const nodes: NodePoint[] = Array.from({ length: nodeCount }, (_, i) => {
        const hueRoll = i % 5;
        const hue: NodePoint['hue'] =
          hueRoll === 0 ? 'cream' : hueRoll <= 2 ? 'mint' : 'emerald';
        const nx = (Math.random() - 0.5) * 1.9;
        const ny = (Math.random() - 0.5) * 1.9;
        return {
          x: nx,
          y: ny,
          z: 0.14 + Math.random() * 0.86,
          vx: (Math.random() - 0.5) * 0.00045,
          vy: (Math.random() - 0.5) * 0.00038,
          radius: 1.5 + Math.random() * 2.2,
          phase: Math.random() * Math.PI * 2,
          pulseSpeed: 0.45 + Math.random() * 0.65,
          hue,
          disperseAngle: Math.atan2(ny, nx),
        };
      });

      const motes: Mote[] = Array.from({ length: moteCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        size: 0.7 + Math.random() * 1.8,
        speedY: 0.14 + Math.random() * 0.28,
        swayAmp: 8 + Math.random() * 18,
        swayFreq: 0.25 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.12 + Math.random() * 0.34,
      }));

      const pulses: TrailPulse[] = Array.from(
        { length: isMobile ? 4 : 7 },
        (_, idx) => ({
          ribbonIndex: idx % 4,
          progress: Math.random(),
          speed: 0.028 + Math.random() * 0.024,
          size: 2.2 + Math.random() * 1.8,
        }),
      );

      return { nodes, motes, pulses };
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    let scene = createSceneEntities();

    const handleResize = () => {
      const prevMobile = width <= 820;
      resize();
      const nextMobile = width <= 820;
      if (prevMobile !== nextMobile) {
        scene = createSceneEntities();
      }
      if (prefersReducedMotion) {
        drawFrame(0);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      pointer.targetX = e.clientX;
      pointer.targetY = e.clientY;
      pointer.active = true;
    };

    const handlePointerLeave = () => {
      pointer.targetX = width * 0.5;
      pointer.targetY = height * 0.5;
      pointer.active = false;
    };

    const handleWheel = (e: WheelEvent) => {
      if (overlayRef.current || prefersReducedMotion) return;
      wanderVelocity = Math.max(
        -0.012,
        Math.min(0.016, wanderVelocity + e.deltaY * 0.000018),
      );
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (overlayRef.current || prefersReducedMotion) return;
      lastTouchY = e.touches[0]?.clientY ?? null;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (overlayRef.current || prefersReducedMotion || lastTouchY === null) return;
      const currentY = e.touches[0]?.clientY ?? lastTouchY;
      const dy = lastTouchY - currentY;
      lastTouchY = currentY;
      wanderVelocity = Math.max(
        -0.012,
        Math.min(0.018, wanderVelocity + dy * 0.00008),
      );
    };

    const handleTouchEnd = () => {
      lastTouchY = null;
    };

    const ribbons = [
      { yFactor: 0.34, amp: 42, freq: 1.6, speed: 0.18, alpha: 0.09, width: 1.4 },
      { yFactor: 0.54, amp: 56, freq: 1.25, speed: -0.14, alpha: 0.13, width: 1.8 },
      { yFactor: 0.68, amp: 36, freq: 2.0, speed: 0.11, alpha: 0.1, width: 1.2 },
      { yFactor: 0.8, amp: 30, freq: 1.5, speed: -0.09, alpha: 0.08, width: 1.1 },
    ];

    const evalRibbonY = (
      r: (typeof ribbons)[number],
      tNorm: number,
      timeSec: number,
      parallaxY: number,
    ) => {
      const base = height * r.yFactor + parallaxY;
      const wave1 = Math.sin(tNorm * Math.PI * r.freq + timeSec * r.speed) * r.amp;
      const wave2 =
        Math.cos(tNorm * Math.PI * (r.freq * 0.65) - timeSec * r.speed * 0.7) *
        (r.amp * 0.45);
      return base + wave1 + wave2;
    };

    const drawFrame = (timeMs: number) => {
      const timeSec = timeMs * 0.001;

      // Ease hover transition blend (mirrors startHoverTransition / stopHoverTransition)
      const targetHover = hoverRef.current ? 1 : 0;
      hoverBlend += (targetHover - hoverBlend) * 0.05;

      // Idle forward drift + wheel/touch wander momentum
      wanderVelocity *= 0.94;
      const baseDrift = prefersReducedMotion ? 0 : 0.00055 * (1 - hoverBlend * 0.85);
      const forwardStep = baseDrift + wanderVelocity * (1 - hoverBlend * 0.75);

      // Smooth pointer interpolation
      pointer.x += (pointer.targetX - pointer.x) * 0.045;
      pointer.y += (pointer.targetY - pointer.y) * 0.045;

      const normPx = (pointer.x / Math.max(width, 1) - 0.5) * 2;
      const normPy = (pointer.y / Math.max(height, 1) - 0.5) * 2;

      ctx.clearRect(0, 0, width, height);

      // 1. Atmospheric radial light blooms
      const bloom1X = width * (0.28 + Math.sin(timeSec * 0.09) * 0.04) - normPx * 18;
      const bloom1Y = height * (0.36 + Math.cos(timeSec * 0.07) * 0.04) - normPy * 14;
      const grad1 = ctx.createRadialGradient(
        bloom1X,
        bloom1Y,
        0,
        bloom1X,
        bloom1Y,
        Math.max(width, height) * 0.54,
      );
      grad1.addColorStop(0, 'rgba(20, 92, 70, 0.44)');
      grad1.addColorStop(0.5, 'rgba(16, 74, 56, 0.18)');
      grad1.addColorStop(1, 'rgba(6, 24, 18, 0)');
      ctx.fillStyle = grad1;
      ctx.fillRect(0, 0, width, height);

      const bloom2X = width * (0.74 + Math.cos(timeSec * 0.08) * 0.05) + normPx * 22;
      const bloom2Y = height * (0.64 + Math.sin(timeSec * 0.06) * 0.05) + normPy * 16;
      const grad2 = ctx.createRadialGradient(
        bloom2X,
        bloom2Y,
        0,
        bloom2X,
        bloom2Y,
        Math.max(width, height) * 0.5,
      );
      grad2.addColorStop(0, `rgba(229, 242, 235, ${0.09 + hoverBlend * 0.05})`);
      grad2.addColorStop(0.35, 'rgba(20, 92, 70, 0.25)');
      grad2.addColorStop(1, 'rgba(6, 24, 18, 0)');
      ctx.fillStyle = grad2;
      ctx.fillRect(0, 0, width, height);

      // 2. Soft flowing light trails
      const steps = width <= 820 ? 32 : 56;
      ribbons.forEach((ribbon, rIdx) => {
        ctx.save();
        ctx.beginPath();
        const parallaxY = normPy * (8 + rIdx * 4);

        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const x = t * width;
          const y = evalRibbonY(ribbon, t, timeSec, parallaxY);
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        const ribbonFade = 1 - hoverBlend * 0.35;
        const lineGrad = ctx.createLinearGradient(0, 0, width, 0);
        lineGrad.addColorStop(0, 'rgba(229, 242, 235, 0)');
        lineGrad.addColorStop(
          0.2,
          `rgba(20, 92, 70, ${ribbon.alpha * 1.8 * ribbonFade})`,
        );
        lineGrad.addColorStop(0.5, `rgba(229, 242, 235, ${ribbon.alpha * ribbonFade})`);
        lineGrad.addColorStop(
          0.8,
          `rgba(245, 239, 226, ${ribbon.alpha * 0.85 * ribbonFade})`,
        );
        lineGrad.addColorStop(1, 'rgba(229, 242, 235, 0)');

        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = ribbon.width;
        ctx.stroke();

        if (rIdx === 1) {
          ctx.lineWidth = 14;
          ctx.strokeStyle = `rgba(20, 92, 70, ${0.05 * ribbonFade})`;
          ctx.stroke();
        }
        ctx.restore();
      });

      // Flowing light pulses traveling along trails
      scene.pulses.forEach((pulse) => {
        if (!prefersReducedMotion) {
          pulse.progress =
            (pulse.progress + pulse.speed * 0.016 * (1 - hoverBlend * 0.55)) % 1;
        }
        const ribbon = ribbons[pulse.ribbonIndex];
        const px = pulse.progress * width;
        const parallaxY = normPy * (8 + pulse.ribbonIndex * 4);
        const py = evalRibbonY(ribbon, pulse.progress, timeSec, parallaxY);
        const edgeFade = Math.sin(pulse.progress * Math.PI);

        const glow = ctx.createRadialGradient(px, py, 0, px, py, pulse.size * 9);
        glow.addColorStop(0, `rgba(245, 239, 226, ${0.55 * edgeFade})`);
        glow.addColorStop(0.35, `rgba(229, 242, 235, ${0.2 * edgeFade})`);
        glow.addColorStop(1, 'rgba(20, 92, 70, 0)');

        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, pulse.size * 9, 0, Math.PI * 2);
        ctx.fill();
      });

      // 3. Perspective depth-projected interconnected human-connection nodes
      const connectionDist = width <= 820 ? 115 : 170;
      const positions: Array<{
        x: number;
        y: number;
        scale: number;
        cursorGlow: number;
        node: NodePoint;
      }> = [];

      const halfW = width * 0.5;
      const halfH = height * 0.5;

      scene.nodes.forEach((node) => {
        if (!prefersReducedMotion) {
          node.x += node.vx + Math.sin(timeSec * 0.35 + node.phase) * 0.00018;
          node.y += node.vy + Math.cos(timeSec * 0.3 + node.phase) * 0.00015;
          node.z -= forwardStep;

          if (node.z < 0.1) {
            node.z = 1.0;
            node.x = (Math.random() - 0.5) * 1.9;
            node.y = (Math.random() - 0.5) * 1.9;
            node.disperseAngle = Math.atan2(node.y, node.x);
          } else if (node.z > 1.02) {
            node.z = 0.12;
          }

          if (node.x < -1.15) node.x = 1.15;
          if (node.x > 1.15) node.x = -1.15;
          if (node.y < -1.15) node.y = 1.15;
          if (node.y > 1.15) node.y = -1.15;
        }

        // Depth projection & hover dispersal outward
        const depthScale = 0.55 + (1 - node.z) * 0.95;
        const disperseShift = hoverBlend * 0.18 * (1.2 - node.z);
        const worldX = node.x + Math.cos(node.disperseAngle) * disperseShift;
        const worldY = node.y + Math.sin(node.disperseAngle) * disperseShift;

        let drawX = halfW + (worldX * halfW) / (0.65 + node.z * 0.55) - normPx * 18 * depthScale;
        let drawY = halfH + (worldY * halfH) / (0.65 + node.z * 0.55) - normPy * 14 * depthScale;

        // Subtle cursor repulsion & proximity glow (like Fernhollow's interactive field)
        let cursorGlow = 0;
        if (pointer.active && !prefersReducedMotion) {
          const dx = drawX - pointer.x;
          const dy = drawY - pointer.y;
          const dist = Math.hypot(dx, dy);
          const influence = 180;
          if (dist > 1 && dist < influence) {
            const factor = Math.pow(1 - dist / influence, 2);
            drawX += (dx / dist) * factor * 24;
            drawY += (dy / dist) * factor * 24;
            cursorGlow = factor;
          }
        }

        positions.push({ x: drawX, y: drawY, scale: depthScale, cursorGlow, node });
      });

      // Curved filaments between nearby nodes
      for (let i = 0; i < positions.length; i++) {
        const a = positions[i];
        for (let j = i + 1; j < positions.length; j++) {
          const b = positions[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);

          if (dist < connectionDist) {
            const strength = 1 - dist / connectionDist;
            const nearCursor = Math.max(a.cursorGlow, b.cursorGlow) * 0.16;
            const alpha = Math.min(
              0.28,
              (strength * 0.13 + nearCursor) * (1 - hoverBlend * 0.5),
            );

            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            const ctrlX = (a.x + b.x) * 0.5 + dy * 0.08;
            const ctrlY = (a.y + b.y) * 0.5 - dx * 0.08;
            ctx.quadraticCurveTo(ctrlX, ctrlY, b.x, b.y);
            ctx.strokeStyle = `rgba(229, 242, 235, ${alpha})`;
            ctx.lineWidth = 0.75 * strength + 0.25;
            ctx.stroke();
          }
        }
      }

      // Draw luminous nodes
      positions.forEach(({ x, y, scale, cursorGlow, node }) => {
        if (x < -80 || x > width + 80 || y < -80 || y > height + 80) return;

        const breathe = prefersReducedMotion
          ? 0.85
          : 0.65 + 0.35 * Math.sin(timeSec * node.pulseSpeed + node.phase);
        const depthAlpha = Math.max(0.2, Math.min(1, 1.05 - node.z * 0.7));
        const r = node.radius * scale;
        const haloRadius = r * (5.2 + breathe * 2.4 + cursorGlow * 4.5 + hoverBlend * 2.5);

        const coreBoost = Math.min(1, breathe * depthAlpha + cursorGlow * 0.45);
        const colorCore =
          node.hue === 'cream'
            ? `rgba(245, 239, 226, ${0.58 * coreBoost})`
            : node.hue === 'mint'
              ? `rgba(229, 242, 235, ${0.52 * coreBoost})`
              : `rgba(88, 179, 146, ${0.55 * coreBoost})`;

        const halo = ctx.createRadialGradient(x, y, 0, x, y, haloRadius);
        halo.addColorStop(0, colorCore);
        halo.addColorStop(0.35, `rgba(20, 92, 70, ${0.24 * coreBoost})`);
        halo.addColorStop(1, 'rgba(20, 92, 70, 0)');

        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(x, y, haloRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle =
          node.hue === 'cream'
            ? `rgba(245, 239, 226, ${0.74 * coreBoost})`
            : `rgba(229, 242, 235, ${0.66 * coreBoost})`;
        ctx.beginPath();
        ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
        ctx.fill();
      });

      // 4. Subtle rising glowing motes
      scene.motes.forEach((mote) => {
        if (!prefersReducedMotion) {
          mote.y -= mote.speedY * (1 + hoverBlend * 0.55);
          if (mote.y < -16) {
            mote.y = height + 16;
            mote.x = Math.random() * width;
          }
        }
        const swayX = prefersReducedMotion
          ? 0
          : Math.sin(timeSec * mote.swayFreq + mote.phase) * mote.swayAmp;
        const twinkle = prefersReducedMotion
          ? 0.8
          : 0.45 + 0.55 * Math.sin(timeSec * 0.9 + mote.phase);

        const mx = mote.x + swayX - normPx * 8;
        const my = mote.y - normPy * 6;

        ctx.fillStyle = `rgba(245, 239, 226, ${mote.alpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(mx, my, mote.size, 0, Math.PI * 2);
        ctx.fill();
      });
    };

    const loop = (timeMs: number) => {
      if (!document.hidden) {
        drawFrame(timeMs);
      }
      animationFrameId = window.requestAnimationFrame(loop);
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave);
    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });

    if (prefersReducedMotion) {
      drawFrame(0);
    } else {
      animationFrameId = window.requestAnimationFrame(loop);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      if (animationFrameId) {
        window.cancelAnimationFrame(animationFrameId);
      }
    };
  }, [prefersReducedMotion]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#061812]"
    >
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(115% 95% at 50% 42%, #114A38 0%, #0A2C21 48%, #061812 100%)',
        }}
      />

      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Center legibility scrim & subtle speed-reactive vignette */}
      <div
        className="absolute inset-0 transition-opacity duration-700"
        style={{
          background:
            'radial-gradient(62% 48% at 50% 50%, rgba(6, 24, 18, 0.36) 0%, rgba(6, 24, 18, 0.14) 60%, rgba(4, 15, 11, 0.62) 100%)',
        }}
      />
    </div>
  );
}
