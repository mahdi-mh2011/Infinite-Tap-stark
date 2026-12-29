import React, { useEffect, useRef, useState } from 'react';

import lifter0 from '../assets/sprites/lifter_0.png';
import lifter1 from '../assets/sprites/lifter_1.png';
import lifter2 from '../assets/sprites/lifter_2.png';
import lifter3 from '../assets/sprites/lifter_3.png';

import climber0 from '../assets/sprites/climber_0.png';
import climber1 from '../assets/sprites/climber_1.png';
import climber2 from '../assets/sprites/climber_2.png';
import climber3 from '../assets/sprites/climber_3.png';

import stealth0 from '../assets/sprites/stealth_0.png';
import stealth1 from '../assets/sprites/stealth_1.png';
import stealth2 from '../assets/sprites/stealth_2.png';
import stealth3 from '../assets/sprites/stealth_3.png';

import jumper0 from '../assets/sprites/jumper_0.png';
import jumper1 from '../assets/sprites/jumper_1.png';
import jumper2 from '../assets/sprites/jumper_2.png';
import jumper3 from '../assets/sprites/jumper_3.png';

import thunder0 from '../assets/sprites/thunder_0.png';
import thunder1 from '../assets/sprites/thunder_1.png';
import thunder2 from '../assets/sprites/thunder_2.png';
import thunder3 from '../assets/sprites/thunder_3.png';

export type HeroCameoType = 'climber' | 'stealth' | 'lifter' | 'thunder' | 'jumper';

export interface ActiveHeroCameo {
  id: string;
  type: HeroCameoType;
  side: 'left' | 'right';
  offsetPct: number;
  createdAt: number;
  durationMs: number;
}

export const HERO_CAMEO_TYPES: HeroCameoType[] = [
  'climber',
  'jumper',
  'stealth',
  'thunder',
  'lifter',
];

const HERO_DURATION_MS: Record<HeroCameoType, number> = {
  lifter: 2250,
  climber: 2150,
  stealth: 2150,
  thunder: 2100,
  jumper: 1750,
};

interface SpriteFrameDef {
  src: string;
  scale?: number;
  flipX?: boolean;
}

const SPRITE_FRAMES: Record<HeroCameoType, SpriteFrameDef[]> = {
  // Squat -> Mid-pull -> Shoulder Rack -> Full Overhead Lockout (normalized scale so body stays consistent)
  lifter: [
    { src: lifter0, scale: 1.0 },
    { src: lifter1, scale: 0.98 },
    { src: lifter2, scale: 0.98 },
    { src: lifter3, scale: 1.12 },
  ],
  // Crimson & navy tactical masked acrobat suit climbing a vertical rope
  climber: [
    { src: climber0, scale: 1.04 },
    { src: climber1, scale: 1.04 },
    { src: climber2, scale: 1.04 },
    { src: climber3, scale: 1.04 },
  ],
  // Matte-black & silver stealth masked acrobat suit climbing a vertical rope
  stealth: [
    { src: stealth0, scale: 1.04 },
    { src: stealth1, scale: 1.04 },
    { src: stealth2, scale: 1.04 },
    { src: stealth3, scale: 1.04 },
  ],
  // Standing Ready -> Lightning Charge Overhead -> Mid-Swing -> Ground Slam Kneel
  thunder: [
    { src: thunder0, scale: 1.0 },
    { src: thunder1, scale: 1.08 },
    { src: thunder2, scale: 1.05 },
    { src: thunder3, scale: 1.0 },
  ],
  // Glossy 3D game-style jump: Crouch -> Sprint Takeoff -> Peak Arms-Up Jump -> Landing Crouch
  jumper: [
    { src: jumper0, scale: 1.0 },
    { src: jumper1, scale: 1.03 },
    { src: jumper2, scale: 1.06 },
    { src: jumper3, scale: 1.0 },
  ],
};

const ALL_SPRITE_URLS: string[] = Object.values(SPRITE_FRAMES)
  .flat()
  .map((f) => f.src);

export function createHeroCameo(lastType: HeroCameoType | null): ActiveHeroCameo {
  const candidates = lastType
    ? HERO_CAMEO_TYPES.filter((t) => t !== lastType)
    : HERO_CAMEO_TYPES;
  const type = candidates[Math.floor(Math.random() * candidates.length)];
  const side: 'left' | 'right' = Math.random() < 0.5 ? 'left' : 'right';

  return {
    id: `hero_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type,
    side,
    offsetPct: 0,
    createdAt: Date.now(),
    durationMs: HERO_DURATION_MS[type],
  };
}

interface FxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
}

const BOX_W = 114;
const BOX_H = 136;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function drawLightningBolt(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  alpha: number,
  seed: number
) {
  if (alpha <= 0.04) return;
  const pts: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
  for (let i = 1; i < 6; i++) {
    const f = i / 6;
    pts.push({
      x: lerp(x1, x2, f) + Math.sin(seed * 15.1 + i * 7.3) * 7,
      y: lerp(y1, y2, f),
    });
  }
  pts.push({ x: x2, y: y2 });

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 4;
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.stroke();

  ctx.strokeStyle = '#f0f9ff';
  ctx.lineWidth = 1.5;
  ctx.shadowBlur = 0;
  ctx.beginPath();
  pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.stroke();
  ctx.restore();
}

const RealSpriteActor: React.FC<{ cameo: ActiveHeroCameo }> = ({ cameo }) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const frameRefs = useRef<Array<HTMLImageElement | null>>([]);
  const fxRef = useRef<HTMLCanvasElement | null>(null);
  const frames = SPRITE_FRAMES[cameo.type];
  const isLeft = cameo.side === 'left';

  useEffect(() => {
    const stageEl = stageRef.current;
    const canvas = fxRef.current;
    if (!stageEl || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = BOX_W * dpr;
    canvas.height = BOX_H * dpr;

    const particles: FxParticle[] = [];
    let rafId = 0;
    const startTs = performance.now();
    let lastTs = startTs;
    let lastFrameIdx = -1;
    let fxBurst1 = false;
    let fxBurst2 = false;

    const spawnBurst = (
      x: number,
      y: number,
      count: number,
      color: string,
      spdMin: number,
      spdMax: number,
      gravity: number,
      size: number,
      upBias = -1
    ) => {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        const spd = spdMin + Math.random() * (spdMax - spdMin);
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd + upBias * 18,
          life: 0,
          maxLife: 0.35 + Math.random() * 0.32,
          size: size * (0.7 + Math.random() * 0.6),
          color,
          gravity,
        });
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const elapsed = Math.max(0, now - startTs);
      const p = clamp01(elapsed / cameo.durationMs);
      const t = elapsed / 1000;
      const alpha = p < 0.08 ? p / 0.08 : p > 0.88 ? (1 - p) / 0.12 : 1;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, BOX_W, BOX_H);

      let frameIdx = 0;
      let tx = 0;
      let ty = 0;

      if (cameo.type === 'lifter') {
        // Real Olympic clean & press progression: 0 (squat) -> 1 (pull) -> 2 (rack) -> 3 (overhead lockout) -> hold -> 2 (lower)
        if (p < 0.22) frameIdx = 0;
        else if (p < 0.38) frameIdx = 1;
        else if (p < 0.54) frameIdx = 2;
        else if (p < 0.86) frameIdx = 3;
        else frameIdx = 2;

        if (frameIdx === 3 && !fxBurst1) {
          fxBurst1 = true;
          spawnBurst(BOX_W * 0.22, 34, 8, '#f8fafc', 10, 26, 28, 2.2, -1);
          spawnBurst(BOX_W * 0.78, 34, 8, '#f8fafc', 10, 26, 28, 2.2, -1);
        }
        // Subtle muscular lockout strain tremble while pressing overhead
        if (frameIdx === 3 && p < 0.76) {
          tx = Math.sin(t * 48) * 0.8;
        }
        // Ground contact shadow
        ctx.save();
        ctx.globalAlpha = alpha * 0.3;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.ellipse(BOX_W / 2, BOX_H - 6, 30, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (cameo.type === 'climber' || cameo.type === 'stealth') {
        // Cycles real sequential rope-climbing poses while ascending smoothly along a taut line
        frameIdx = Math.floor(t * 5.8) % 4;
        ty = lerp(28, -36, p) + Math.sin(t * 9.5) * 1.4;

        // Continuous braided white line extending through the corner pocket
        ctx.save();
        ctx.globalAlpha = alpha * 0.92;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.shadowColor = 'rgba(15,23,42,0.32)';
        ctx.shadowBlur = 2.5;
        ctx.beginPath();
        ctx.moveTo(BOX_W / 2, 0);
        ctx.lineTo(BOX_W / 2, BOX_H);
        ctx.stroke();
        ctx.restore();
      } else if (cameo.type === 'thunder') {
        // Real Viking thunder sequence: 0 (ready) -> 1 (charge skyward + lightning) -> 2 (swing) -> 3 (ground slam)
        if (p < 0.2) frameIdx = 0;
        else if (p < 0.48) frameIdx = 1;
        else if (p < 0.66) frameIdx = 2;
        else frameIdx = 3;

        if (frameIdx === 1) {
          drawLightningBolt(ctx, BOX_W * 0.44, 0, BOX_W * 0.42, 34, alpha * 0.95, t * 7);
          if (!fxBurst1) {
            fxBurst1 = true;
            spawnBurst(BOX_W * 0.42, 30, 10, '#38bdf8', 16, 40, 26, 2, -0.5);
          }
        } else if (frameIdx === 3) {
          if (!fxBurst2) {
            fxBurst2 = true;
            spawnBurst(BOX_W * 0.5, BOX_H - 12, 14, '#38bdf8', 22, 54, 58, 2.2, -1.2);
          }
          // Expanding blue shockwave ring on impact
          const sf = clamp01((p - 0.66) / 0.26);
          ctx.save();
          ctx.strokeStyle = `rgba(56,189,248,${(1 - sf) * alpha * 0.9})`;
          ctx.lineWidth = 2.5 * (1 - sf);
          ctx.beginPath();
          ctx.ellipse(BOX_W / 2, BOX_H - 8, 12 + sf * 38, 3 + sf * 6, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.globalAlpha = alpha * 0.3;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.ellipse(BOX_W / 2, BOX_H - 6, 28, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        // Real jump arc: 0 (crouch) -> 1 (takeoff) -> 2 (peak fist-up jump + coin) -> 3 (landing crouch)
        let jumpY = 0;
        if (p < 0.2) {
          frameIdx = 0;
        } else if (p < 0.34) {
          frameIdx = 1;
          jumpY = lerp(0, 14, (p - 0.2) / 0.14);
        } else if (p < 0.72) {
          frameIdx = 2;
          const jf = (p - 0.34) / 0.38;
          jumpY = 14 + 4 * jf * (1 - jf) * 28;
          if (!fxBurst1 && jf > 0.35) {
            fxBurst1 = true;
            spawnBurst(BOX_W * 0.65, 16, 10, '#facc15', 14, 34, 42, 2.2, -0.8);
          }
        } else {
          frameIdx = 3;
          if (!fxBurst2) {
            fxBurst2 = true;
            spawnBurst(BOX_W / 2, BOX_H - 10, 7, '#e2e8f0', 10, 22, 18, 2, -0.5);
          }
        }
        ty = -jumpY;

        // Ground shadow shrinks naturally with jump height
        const sh = clamp01(1 - jumpY / 64);
        ctx.save();
        ctx.globalAlpha = alpha * 0.34 * sh;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.ellipse(BOX_W / 2, BOX_H - 6, 20 * sh + 6, 4 * sh + 1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Spinning golden power coin popped at apex
        if (frameIdx === 2) {
          const cf = clamp01((p - 0.34) / 0.38);
          const coinY = 18 - Math.sin(cf * Math.PI) * 12;
          const coinW = Math.max(1.5, Math.abs(Math.cos(cf * Math.PI * 4)) * 7);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#92400e';
          ctx.lineWidth = 1.2;
          ctx.shadowColor = '#fbbf24';
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.ellipse(isLeft ? BOX_W * 0.34 : BOX_W * 0.66, coinY, coinW, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Draw active FX particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        pt.vy += pt.gravity * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        const pa = 1 - pt.life / pt.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha * pa;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (0.5 + 0.5 * pa), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Toggle pre-mounted real frame images instantaneously (zero flicker, zero network wait!)
      if (frameIdx !== lastFrameIdx) {
        lastFrameIdx = frameIdx;
        frameRefs.current.forEach((el, idx) => {
          if (!el) return;
          el.style.visibility = idx === frameIdx ? 'visible' : 'hidden';
        });
      }

      stageEl.style.opacity = String(alpha);
      stageEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;

      if (p < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [cameo, isLeft]);

  return (
    <div
      className="absolute bottom-1 pointer-events-none select-none"
      style={{
        width: `${BOX_W}px`,
        height: `${BOX_H}px`,
        [cameo.side]: '4px',
      }}
    >
      <canvas
        ref={fxRef}
        style={{ width: `${BOX_W}px`, height: `${BOX_H}px` }}
        className="absolute inset-0 pointer-events-none"
      />
      <div
        ref={stageRef}
        style={{ opacity: 0 }}
        className="relative w-full h-full flex items-end justify-center pb-1.5 will-change-transform"
      >
        {frames.map((frame, idx) => {
          const finalFlip = isLeft ? !frame.flipX : Boolean(frame.flipX);
          const sc = frame.scale ?? 1;
          return (
            <img
              key={idx}
              ref={(el) => {
                frameRefs.current[idx] = el;
              }}
              src={frame.src}
              alt=""
              draggable={false}
              style={{
                visibility: idx === 0 ? 'visible' : 'hidden',
                transformOrigin: 'center bottom',
                transform: `scaleX(${finalFlip ? -sc : sc}) scaleY(${sc})`,
              }}
              className="absolute bottom-1.5 w-[104px] h-[104px] object-contain object-bottom drop-shadow-[0_4px_8px_rgba(15,23,42,0.28)]"
            />
          );
        })}
      </div>
    </div>
  );
};

interface TapHeroCameosProps {
  cameos: ActiveHeroCameo[];
  disabled?: boolean;
}

export const TapHeroCameos: React.FC<TapHeroCameosProps> = ({
  cameos,
  disabled = false,
}) => {
  const [prefersReduced, setPrefersReduced] = useState(false);

  useEffect(() => {
    // Preload all 20 sequential hero animation frames immediately so every swap is instant
    ALL_SPRITE_URLS.forEach((src) => {
      const img = new Image();
      img.src = src;
    });

    try {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      setPrefersReduced(mq.matches);
      const listener = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
      mq.addEventListener('change', listener);
      return () => mq.removeEventListener('change', listener);
    } catch {
      return undefined;
    }
  }, []);

  if (disabled || prefersReduced || cameos.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 z-20 pointer-events-none overflow-hidden select-none rounded-3xl"
    >
      {cameos.map((cameo) => (
        <RealSpriteActor key={cameo.id} cameo={cameo} />
      ))}
    </div>
  );
};
