import React, { useEffect, useRef } from 'react';

interface FireworksOverlayProps {
  active: boolean;
  accentHex: string;
  highTier?: boolean;
}

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  secondaryColor: string;
  isDoubleRing: boolean;
  trail: Array<{ x: number; y: number }>;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  size: number;
  color: string;
  twinkle: boolean;
  gravity: number;
  drag: number;
  trail: Array<{ x: number; y: number }>;
}

interface FlashHalo {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

function buildPalette(accentHex: string, highTier: boolean): string[] {
  const base = [accentHex, '#ffffff', '#fde047', '#38bdf8'];
  if (highTier) {
    return [accentHex, '#fef08a', '#fbbf24', '#fb923c', '#ffffff', '#f472b6'];
  }
  return [...base, '#c084fc', '#34d399'];
}

export const FireworksOverlay: React.FC<FireworksOverlayProps> = ({
  active,
  accentHex,
  highTier = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const palette = buildPalette(accentHex, highTier);
    const rockets: Rocket[] = [];
    const sparks: Spark[] = [];
    const halos: FlashHalo[] = [];

    const pickColor = () => palette[Math.floor(Math.random() * palette.length)];

    const explode = (
      x: number,
      y: number,
      primaryColor: string,
      secondaryColor: string,
      isDoubleRing: boolean
    ) => {
      // Soft glowing radial sky bloom
      halos.push({
        x,
        y,
        radius: 10,
        maxRadius: highTier ? 160 : 120,
        alpha: highTier ? 0.52 : 0.4,
        color: primaryColor,
      });

      const outerCount = highTier ? 54 : 38;
      const baseSpeed = highTier ? 4.4 : 3.7;

      for (let i = 0; i < outerCount; i++) {
        const angle = (Math.PI * 2 * i) / outerCount + (Math.random() - 0.5) * 0.14;
        const speed = (0.55 + Math.random() * 0.72) * baseSpeed;
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1,
          decay: 0.011 + Math.random() * 0.011,
          size: 2.2 + Math.random() * 2.1,
          color: i % 4 === 0 ? '#ffffff' : i % 3 === 0 ? secondaryColor : primaryColor,
          twinkle: Math.random() > 0.35,
          gravity: 0.045 + Math.random() * 0.02,
          drag: 0.968,
          trail: [{ x, y }],
        });
      }

      if (isDoubleRing) {
        const innerCount = 22;
        for (let i = 0; i < innerCount; i++) {
          const angle = (Math.PI * 2 * i) / innerCount;
          const speed = baseSpeed * 0.48;
          sparks.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            alpha: 1,
            decay: 0.014 + Math.random() * 0.008,
            size: 1.9 + Math.random() * 1.4,
            color: i % 2 === 0 ? '#ffffff' : '#fef08a',
            twinkle: true,
            gravity: 0.032,
            drag: 0.96,
            trail: [{ x, y }],
          });
        }
      }
    };

    const launchRocket = (xRatio?: number, targetYRatio?: number, forceDouble = false) => {
      const startX =
        xRatio !== undefined
          ? width * xRatio
          : width * (0.14 + Math.random() * 0.72);
      const startY = height * 0.88;
      const targetY =
        targetYRatio !== undefined
          ? height * targetYRatio
          : height * (0.14 + Math.random() * 0.28);
      const color = Math.random() > 0.35 ? accentHex : pickColor();
      const secondaryColor = pickColor();

      rockets.push({
        x: startX,
        y: startY,
        vx: (Math.random() - 0.5) * 1.2,
        vy: -(8.5 + Math.random() * 3.4),
        targetY,
        color,
        secondaryColor,
        isDoubleRing: forceDouble || highTier || Math.random() > 0.55,
        trail: [{ x: startX, y: startY }],
      });
    };

    // Immediate celebratory opening salvo bursts directly at the top & flanks
    explode(width * 0.5, height * 0.22, accentHex, '#ffffff', true);
    explode(width * 0.22, height * 0.3, '#fde047', accentHex, highTier);
    explode(width * 0.78, height * 0.28, '#38bdf8', accentHex, highTier);

    let lastLaunchTime = performance.now();
    let nextLaunchDelay = highTier ? 560 : 780;
    let rafId = 0;

    const render = (now: number) => {
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      // Periodic celebratory launches
      if (now - lastLaunchTime >= nextLaunchDelay) {
        launchRocket();
        if (highTier && Math.random() > 0.5) {
          launchRocket(undefined, undefined, true);
        }
        lastLaunchTime = now;
        nextLaunchDelay = highTier
          ? 680 + Math.random() * 480
          : 920 + Math.random() * 620;
      }

      // Draw ambient radial bloom halos behind bursts
      for (let i = halos.length - 1; i >= 0; i--) {
        const h = halos[i];
        h.radius += (h.maxRadius - h.radius) * 0.14;
        h.alpha -= 0.022;
        if (h.alpha <= 0.01) {
          halos.splice(i, 1);
          continue;
        }
        const grad = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, h.radius);
        grad.addColorStop(0, h.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        ctx.globalAlpha = h.alpha;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Update & draw ascending rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 8) r.trail.shift();

        r.x += r.vx;
        r.y += r.vy;
        r.vy += 0.12;

        // Trail
        if (r.trail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(r.trail[0].x, r.trail[0].y);
          for (let j = 1; j < r.trail.length; j++) {
            ctx.lineTo(r.trail[j].x, r.trail[j].y);
          }
          ctx.strokeStyle = r.color;
          ctx.lineWidth = 2.4;
          ctx.globalAlpha = 0.72;
          ctx.stroke();
        }

        // Rocket head
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(r.x, r.y, 2.8, 0, Math.PI * 2);
        ctx.fill();

        if (r.y <= r.targetY || r.vy >= -0.8) {
          explode(r.x, r.y, r.color, r.secondaryColor, r.isDoubleRing);
          rockets.splice(i, 1);
        }
      }

      // Update & draw glowing firework sparks with trails
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 5) s.trail.shift();

        s.vx *= s.drag;
        s.vy *= s.drag;
        s.vy += s.gravity;
        s.x += s.vx;
        s.y += s.vy;
        s.alpha -= s.decay;

        if (s.alpha <= 0.02) {
          sparks.splice(i, 1);
          continue;
        }

        const flicker = s.twinkle && Math.random() > 0.7 ? 0.45 : 1;
        const finalAlpha = Math.max(0, s.alpha * flicker);

        if (s.trail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(s.trail[0].x, s.trail[0].y);
          for (let j = 1; j < s.trail.length; j++) {
            ctx.lineTo(s.trail[j].x, s.trail[j].y);
          }
          ctx.strokeStyle = s.color;
          ctx.lineWidth = s.size * 0.78;
          ctx.lineCap = 'round';
          ctx.globalAlpha = finalAlpha * 0.55;
          ctx.stroke();
        }

        ctx.globalAlpha = finalAlpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();

        // Soft outer glow halo on brighter sparks
        ctx.globalAlpha = finalAlpha * 0.28;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active, accentHex, highTier]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[15] pointer-events-none"
    />
  );
};
