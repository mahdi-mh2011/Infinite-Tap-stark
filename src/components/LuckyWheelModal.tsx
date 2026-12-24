import React, { useEffect, useRef, useState } from 'react';
import { X, Clock, Coins, DollarSign, Zap, RotateCw } from 'lucide-react';
import {
  WHEEL_SLICES,
  WheelSlice,
  formatCountdownMMSS,
  pickWeightedSliceIndex,
} from '../utils/wheel';
import { soundManager } from '../utils/audio';

interface LuckyWheelModalProps {
  isOpen: boolean;
  onClose: () => void;
  cooldownRemainingMs: number;
  activeBoostMultiplier: number;
  boostRemainingMs: number;
  soundEnabled: boolean;
  isUnlimitedSpin?: boolean;
  onSpinStart?: () => void;
  onSpinReward: (slice: WheelSlice) => void;
}

const SLICE_COUNT = WHEEL_SLICES.length;
const SLICE_ANGLE = 360 / SLICE_COUNT; // 45 deg
const FIXED_DT = 1 / 60;
const BULB_COUNT = 16;

function polarToCartesian(
  cx: number,
  cy: number,
  r: number,
  angleDegClockwiseFromTop: number
) {
  const rad = ((angleDegClockwiseFromTop - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildWedgePath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number
): string {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
}

// Simulate total distance traveled under realistic bearing drag + slow creep before stop
function simulateTotalDistance(v0: number): number {
  let v = v0;
  let dist = 0;
  let steps = 0;
  while (v > 0 && steps < 1200) {
    dist += v * FIXED_DT;
    v = v * 0.987 - 0.65;
    steps += 1;
  }
  return dist;
}

function solveInitialVelocity(targetDistance: number): number {
  let low = 200;
  let high = 9000;
  for (let i = 0; i < 30; i += 1) {
    const mid = (low + high) / 2;
    if (simulateTotalDistance(mid) < targetDistance) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return (low + high) / 2;
}

export const LuckyWheelModal: React.FC<LuckyWheelModalProps> = ({
  isOpen,
  onClose,
  cooldownRemainingMs,
  activeBoostMultiplier,
  boostRemainingMs,
  soundEnabled,
  isUnlimitedSpin = false,
  onSpinStart,
  onSpinReward,
}) => {
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const [landedSlice, setLandedSlice] = useState<WheelSlice | null>(null);
  const [bulbPhase, setBulbPhase] = useState<number>(0);

  const wheelSvgRef = useRef<SVGSVGElement | null>(null);
  const flapperRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const angleRef = useRef<number>(0);
  const flapperAngleRef = useRef<number>(0);
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  const onSpinRewardRef = useRef(onSpinReward);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    onSpinRewardRef.current = onSpinReward;
  }, [onSpinReward]);

  useEffect(() => {
    if (!isOpen) return;
    const interval = window.setInterval(
      () => setBulbPhase((p) => (p + 1) % 2),
      isSpinning ? 160 : 650
    );
    return () => window.clearInterval(interval);
  }, [isOpen, isSpinning]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  // Keep SVG transform synced whenever modal opens
  useEffect(() => {
    if (isOpen && wheelSvgRef.current) {
      wheelSvgRef.current.style.transform = `rotate(${angleRef.current}deg)`;
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const canSpin = cooldownRemainingMs <= 0 && !isSpinning;

  const handleSpin = () => {
    if (!canSpin) return;
    soundManager.playClick(soundEnabled);

    const chosenIndex = pickWeightedSliceIndex();
    const chosenSlice = WHEEL_SLICES[chosenIndex];

    // Safe random landing point well inside the chosen 45° wedge
    const safeWedgeOffset = (Math.random() - 0.5) * 26;
    const desiredLocalAtTop =
      (chosenIndex * SLICE_ANGLE + SLICE_ANGLE / 2 + safeWedgeOffset + 360) % 360;
    const targetMod = (360 - desiredLocalAtTop + 360) % 360;

    const currentAngle = angleRef.current;
    const currentMod = ((currentAngle % 360) + 360) % 360;
    const fullSpins = 6 + Math.floor(Math.random() * 2); // 6-7 realistic full rotations
    const targetDelta = (360 - currentMod) + fullSpins * 360 + targetMod;

    const initialVelocity = solveInitialVelocity(targetDelta);
    let velocity = initialVelocity;
    let angle = currentAngle;
    let lastPegSlot = Math.floor(angle / SLICE_ANGLE);

    setLandedSlice(null);
    setIsSpinning(true);

    // Start 10-minute cooldown immediately on spin trigger so refreshing can't re-spin
    onSpinStart?.();

    let lastTimestamp = performance.now();
    let accumulator = 0;

    const animateFrame = (now: number) => {
      const frameDeltaSec = Math.min((now - lastTimestamp) / 1000, 0.05);
      lastTimestamp = now;
      accumulator += frameDeltaSec;

      while (accumulator >= FIXED_DT && velocity > 0) {
        angle += velocity * FIXED_DT;
        velocity = velocity * 0.987 - 0.65;

        // Detect crossing a rim peg under top flapper
        const currentPegSlot = Math.floor(angle / SLICE_ANGLE);
        if (currentPegSlot !== lastPegSlot) {
          lastPegSlot = currentPegSlot;
          const speedRatio = Math.min(1, Math.max(0.16, velocity / initialVelocity));
          flapperAngleRef.current = -(18 + speedRatio * 22);
          soundManager.playWheelTick(soundEnabledRef.current, speedRatio);
        }

        // Spring flapper smoothly back to vertical 0°
        flapperAngleRef.current *= 0.76;
        accumulator -= FIXED_DT;
      }

      angleRef.current = angle;
      if (wheelSvgRef.current) {
        wheelSvgRef.current.style.transform = `rotate(${angle}deg)`;
      }
      if (flapperRef.current) {
        flapperRef.current.style.transform = `rotate(${flapperAngleRef.current}deg)`;
      }

      if (velocity > 0 || Math.abs(flapperAngleRef.current) > 0.6) {
        if (velocity <= 0) {
          flapperAngleRef.current *= 0.78;
        }
        rafRef.current = requestAnimationFrame(animateFrame);
      } else {
        flapperAngleRef.current = 0;
        if (flapperRef.current) {
          flapperRef.current.style.transform = 'rotate(0deg)';
        }
        rafRef.current = null;
        setIsSpinning(false);
        setLandedSlice(chosenSlice);
        onSpinRewardRef.current(chosenSlice);
        soundManager.playHatch(soundEnabledRef.current);
      }
    };

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = requestAnimationFrame(animateFrame);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3"
      dir="rtl"
      onClick={() => {
        if (!isSpinning) onClose();
      }}
    >
      <div
        className="w-full max-w-[398px] max-h-[92dvh] overflow-y-auto bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border-2 border-amber-400 rounded-3xl p-4 shadow-2xl space-y-3 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean Header */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-300 border border-yellow-100 flex items-center justify-center text-slate-950 shadow-sm shrink-0">
              <RotateCw className={`w-4.5 h-4.5 ${isSpinning ? 'animate-spin' : ''}`} />
            </div>
            <div>
              <h2 className="text-sm font-black text-amber-300">عجلة الحظ</h2>
              <p className="text-[10.5px] font-bold text-slate-300">
                {isUnlimitedSpin
                  ? 'تدوير لا نهائي مفعّل بدون انتظار لهذا الحساب'
                  : 'دَوِّرها كل 10 دقائق واربح نقاطاً، كاش، ومضاعفة قوة!'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSpinning}
            onClick={onClose}
            aria-label="إغلاق"
            className="w-9 h-9 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center text-slate-200 cursor-pointer disabled:opacity-40 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active Boost Banner if running and wheel is not mid-spin */}
        {!isSpinning && activeBoostMultiplier > 1 && boostRemainingMs > 0 && (
          <div className="bg-indigo-600/90 border border-indigo-400 text-white rounded-2xl px-3 py-2 flex items-center justify-between text-xs font-black shadow-sm">
            <span className="flex items-center gap-1.5">
              <Zap className="w-4 h-4 fill-amber-300 text-amber-300 shrink-0" />
              <span>مضاعفة النقر ×{activeBoostMultiplier} شغالة الآن</span>
            </span>
            <span className="font-mono tabular-nums bg-black/25 px-2 py-0.5 rounded-lg text-amber-200">
              {formatCountdownMMSS(boostRemainingMs)}
            </span>
          </div>
        )}

        {/* Premium Arcade Prize Wheel */}
        <div className="relative flex flex-col items-center justify-center py-1">
          {/* Machined Bracket + Spring Flapper Pointer */}
          <div className="z-30 -mb-5 flex flex-col items-center pointer-events-none" aria-hidden="true">
            <div className="w-8 h-3 rounded-t-lg bg-slate-800 border-2 border-amber-400 shadow-md" />
            <div
              ref={flapperRef}
              style={{ transformOrigin: '50% 4px' }}
              className="-mt-1 flex flex-col items-center drop-shadow-[0_4px_6px_rgba(0,0,0,0.65)]"
            >
              <svg width="28" height="30" viewBox="0 0 28 30">
                <path
                  d="M14 29 L3 7 A11 11 0 0 1 25 7 Z"
                  fill="#E11D48"
                  stroke="#FDE68A"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <circle cx="14" cy="7.5" r="3.2" fill="#0F172A" stroke="#FBBF24" strokeWidth="1.5" />
              </svg>
            </div>
          </div>

          {/* Outer Bezel with Alternating Illuminated Carnival Bulbs */}
          <div className="relative w-[288px] h-[288px] rounded-full bg-gradient-to-br from-slate-800 via-slate-950 to-slate-900 border-[3px] border-amber-400 shadow-[0_0_32px_rgba(245,158,11,0.22),inset_0_2px_8px_rgba(255,255,255,0.12)] flex items-center justify-center p-4">
            {/* 16 Bezel Bulbs */}
            <svg viewBox="0 0 288 288" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
              {Array.from({ length: BULB_COUNT }).map((_, idx) => {
                const pos = polarToCartesian(144, 144, 134.5, idx * (360 / BULB_COUNT));
                const isLit = idx % 2 === bulbPhase;
                return (
                  <circle
                    key={idx}
                    cx={pos.x}
                    cy={pos.y}
                    r={isLit ? 3.5 : 2.8}
                    fill={isLit ? '#FEF08A' : '#78350F'}
                    stroke="#F59E0B"
                    strokeWidth="0.9"
                  />
                );
              })}
            </svg>

            {/* Spinning Wheel Disc */}
            <div className="relative w-full h-full rounded-full border-[3px] border-amber-300 shadow-[inset_0_0_16px_rgba(0,0,0,0.55)] overflow-hidden">
              <svg
                ref={wheelSvgRef}
                viewBox="0 0 260 260"
                className="w-full h-full will-change-transform"
              >
                <defs>
                  <radialGradient id="wheelGlossOverlay" cx="50%" cy="35%" r="65%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
                    <stop offset="65%" stopColor="#FFFFFF" stopOpacity="0.02" />
                    <stop offset="100%" stopColor="#000000" stopOpacity="0.28" />
                  </radialGradient>
                  <linearGradient id="goldHubGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FDE68A" />
                    <stop offset="50%" stopColor="#F59E0B" />
                    <stop offset="100%" stopColor="#B45309" />
                  </linearGradient>
                </defs>

                {WHEEL_SLICES.map((slice, idx) => {
                  const startDeg = idx * SLICE_ANGLE;
                  const endDeg = (idx + 1) * SLICE_ANGLE;
                  const midDeg = startDeg + SLICE_ANGLE / 2;
                  const labelPos = polarToCartesian(130, 130, 84, midDeg);
                  const pegPos = polarToCartesian(130, 130, 121.5, startDeg);

                  return (
                    <g key={slice.id}>
                      <path
                        d={buildWedgePath(130, 130, 129, startDeg, endDeg)}
                        fill={slice.color}
                        stroke="#FDE68A"
                        strokeWidth="1.6"
                      />
                      <text
                        x={labelPos.x}
                        y={labelPos.y}
                        fill={slice.textColor}
                        fontSize="10.5"
                        fontWeight="900"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        transform={`rotate(${midDeg - 90}, ${labelPos.x}, ${labelPos.y})`}
                        style={{ textShadow: '0 1px 2px rgba(0,0,0,0.22)' }}
                      >
                        {slice.labelShort}
                      </text>
                      {/* Chrome rim peg */}
                      <circle
                        cx={pegPos.x}
                        cy={pegPos.y}
                        r="3.8"
                        fill="#FFFBEB"
                        stroke="#78350F"
                        strokeWidth="1.5"
                      />
                    </g>
                  );
                })}

                {/* Inner ring bevel */}
                <circle
                  cx="130"
                  cy="130"
                  r="128"
                  fill="url(#wheelGlossOverlay)"
                  pointerEvents="none"
                />
                <circle
                  cx="130"
                  cy="130"
                  r="29"
                  fill="#0F172A"
                  stroke="url(#goldHubGrad)"
                  strokeWidth="4.5"
                />
                <circle
                  cx="130"
                  cy="130"
                  r="20"
                  fill="url(#goldHubGrad)"
                />
                <circle cx="130" cy="130" r="14" fill="#0F172A" />
                <text
                  x="130"
                  y="131.5"
                  fill="#FDE68A"
                  fontSize="15"
                  fontWeight="900"
                  textAnchor="middle"
                  dominantBaseline="middle"
                >
                  ★
                </text>
              </svg>
            </div>
          </div>
        </div>

        {/* Reward Result Banner */}
        {landedSlice && !isSpinning && (
          <div className="bg-emerald-600 text-white rounded-2xl p-3 border border-emerald-300 shadow-lg flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              {landedSlice.type === 'points' ? (
                <Coins className="w-5 h-5 text-amber-300" />
              ) : landedSlice.type === 'cash' ? (
                <DollarSign className="w-5 h-5 text-emerald-200" />
              ) : (
                <Zap className="w-5 h-5 text-amber-300 fill-amber-300" />
              )}
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-emerald-100 block">
                مبروك! ربحت من العجلة:
              </span>
              <p className="text-xs font-black">{landedSlice.labelFull}</p>
            </div>
          </div>
        )}

        {/* Primary Spin / Cooldown Action Button */}
        <button
          type="button"
          disabled={!canSpin}
          onClick={handleSpin}
          className={`w-full min-h-[48px] py-3 px-4 rounded-2xl font-black text-sm transition flex items-center justify-center gap-2 shadow-lg ${
            canSpin
              ? 'bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 hover:brightness-105 active:scale-[0.98] text-slate-950 border-2 border-yellow-200 cursor-pointer'
              : 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed'
          }`}
        >
          {isSpinning ? (
            <>
              <RotateCw className="w-4 h-4 animate-spin text-amber-300" />
              <span>العجلة تدور... حظاً موفقاً!</span>
            </>
          ) : canSpin ? (
            <>
              <RotateCw className="w-4 h-4" />
              <span>تدوير العجلة الآن!</span>
            </>
          ) : (
            <>
              <Clock className="w-4 h-4 text-amber-400" />
              <span className="font-mono tabular-nums">
                التدوير القادم بعد {formatCountdownMMSS(cooldownRemainingMs)}
              </span>
            </>
          )}
        </button>

        {/* Compact Prize Summary Row */}
        <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-2.5 text-[10.5px] font-bold text-slate-200 flex items-center justify-around gap-1 text-center">
          <span className="flex items-center gap-1">
            <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>نقاط حتى 2,500</span>
          </span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span className="flex items-center gap-1">
            <DollarSign className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>كاش حتى $350</span>
          </span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span className="flex items-center gap-1">
            <Zap className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span>قوة ×2 إلى ×5</span>
          </span>
        </div>
      </div>
    </div>
  );
};
