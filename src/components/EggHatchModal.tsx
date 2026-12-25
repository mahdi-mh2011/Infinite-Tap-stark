import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EggTier, PetDefinition } from '../types';
import { getRarityLabel } from '../data/pets';
import { Pet3DIcon } from './Pet3DIcon';
import { soundManager } from '../utils/audio';
import { Check, ArrowUpRight, FastForward, X } from 'lucide-react';

export const TOTAL_HATCH_TAPS = 3;

interface EggHatchModalProps {
  isOpen: boolean;
  tier: EggTier;
  pet: PetDefinition;
  soundEnabled: boolean;
  hapticEnabled?: boolean;
  onEquipNow: () => void;
  onKeepInBag: () => void;
}

interface EggVisualTheme {
  shellBg: string;
  shellBorder: string;
  shellShadow: string;
  ringBg: string;
  ringShadow: string;
  haloColor: string;
  speckleColor: string;
  shardColors: string[];
  ribbonBg: string;
  ribbonText: string;
  ribbonBorder: string;
  accentColor: string;
}

function getEggTheme(rarityId: string): EggVisualTheme {
  switch (rarityId) {
    case 'rare':
      return {
        shellBg:
          'radial-gradient(circle at 32% 24%, #F5D0FE 0%, #C084FC 32%, #9333EA 68%, #581C87 100%)',
        shellBorder: '#6B21A8',
        shellShadow: '0 22px 36px -12px rgba(126, 34, 206, 0.55), inset 0 -14px 24px rgba(59, 7, 100, 0.55)',
        ringBg: 'conic-gradient(from 0deg, #E9D5FF, #A855F7, #7C3AED, #F0ABFC, #E9D5FF)',
        ringShadow: '0 0 38px rgba(168, 85, 247, 0.75)',
        haloColor: 'rgba(192, 132, 252, 0.42)',
        speckleColor: 'rgba(255, 255, 255, 0.3)',
        shardColors: ['#F3E8FF', '#D8B4FE', '#A855F7', '#7E22CE'],
        ribbonBg: 'bg-gradient-to-r from-purple-600 via-fuchsia-500 to-purple-600',
        ribbonText: 'text-white',
        ribbonBorder: 'border-purple-200',
        accentColor: '#9333EA',
      };
    case 'epic':
      return {
        shellBg:
          'radial-gradient(circle at 30% 24%, #FFEDD5 0%, #FB923C 28%, #C026D3 68%, #581C87 100%)',
        shellBorder: '#7E22CE',
        shellShadow: '0 22px 40px -12px rgba(192, 38, 211, 0.55), inset 0 -14px 26px rgba(88, 28, 135, 0.55)',
        ringBg: 'conic-gradient(from 0deg, #FDBA74, #F97316, #A855F7, #D946EF, #FDBA74)',
        ringShadow: '0 0 42px rgba(249, 115, 22, 0.72), 0 0 24px rgba(168, 85, 247, 0.55)',
        haloColor: 'rgba(251, 146, 60, 0.44)',
        speckleColor: 'rgba(254, 243, 199, 0.36)',
        shardColors: ['#FFEDD5', '#FB923C', '#D946EF', '#9333EA'],
        ribbonBg: 'bg-gradient-to-r from-orange-500 via-fuchsia-600 to-purple-600',
        ribbonText: 'text-white',
        ribbonBorder: 'border-amber-200',
        accentColor: '#EA580C',
      };
    case 'mythic':
      return {
        shellBg:
          'radial-gradient(circle at 32% 24%, #FEFCE8 0%, #FDE047 28%, #F59E0B 64%, #B45309 100%)',
        shellBorder: '#B45309',
        shellShadow: '0 24px 44px -10px rgba(245, 158, 11, 0.7), inset 0 -16px 26px rgba(146, 64, 14, 0.52)',
        ringBg: 'conic-gradient(from 0deg, #FEF08A, #FACC15, #F59E0B, #FFFFFF, #FDE047, #FEF08A)',
        ringShadow: '0 0 48px rgba(250, 204, 21, 0.9), 0 0 20px rgba(255, 255, 255, 0.7)',
        haloColor: 'rgba(250, 204, 21, 0.56)',
        speckleColor: 'rgba(255, 255, 255, 0.42)',
        shardColors: ['#FEF9C3', '#FDE047', '#F59E0B', '#EA580C'],
        ribbonBg: 'bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500',
        ribbonText: 'text-amber-950',
        ribbonBorder: 'border-yellow-100',
        accentColor: '#D97706',
      };
    case 'minecraft':
      return {
        shellBg:
          'radial-gradient(circle at 32% 24%, #ECFDF5 0%, #34D399 34%, #059669 68%, #064E3B 100%)',
        shellBorder: '#047857',
        shellShadow: '0 22px 38px -12px rgba(16, 185, 129, 0.6), inset 0 -14px 24px rgba(6, 78, 59, 0.55)',
        ringBg: 'conic-gradient(from 0deg, #6EE7B7, #10B981, #38BDF8, #A7F3D0, #6EE7B7)',
        ringShadow: '0 0 40px rgba(16, 185, 129, 0.75)',
        haloColor: 'rgba(52, 211, 153, 0.45)',
        speckleColor: 'rgba(255, 255, 255, 0.34)',
        shardColors: ['#D1FAE5', '#34D399', '#10B981', '#38BDF8'],
        ribbonBg: 'bg-gradient-to-r from-emerald-600 via-teal-500 to-cyan-600',
        ribbonText: 'text-white',
        ribbonBorder: 'border-emerald-200',
        accentColor: '#059669',
      };
    case 'christmas':
      return {
        shellBg:
          'radial-gradient(circle at 32% 24%, #FFE4E6 0%, #F87171 32%, #DC2626 68%, #7F1D1D 100%)',
        shellBorder: '#991B1B',
        shellShadow: '0 22px 38px -12px rgba(220, 38, 38, 0.6), inset 0 -14px 24px rgba(127, 29, 29, 0.55)',
        ringBg: 'conic-gradient(from 0deg, #FDE047, #EF4444, #22C55E, #FEF08A, #EF4444, #FDE047)',
        ringShadow: '0 0 42px rgba(250, 204, 21, 0.75), 0 0 22px rgba(239, 68, 68, 0.5)',
        haloColor: 'rgba(250, 204, 21, 0.48)',
        speckleColor: 'rgba(254, 240, 138, 0.42)',
        shardColors: ['#FEE2E2', '#EF4444', '#FDE047', '#22C55E'],
        ribbonBg: 'bg-gradient-to-r from-red-600 via-rose-500 to-emerald-600',
        ribbonText: 'text-white',
        ribbonBorder: 'border-amber-200',
        accentColor: '#DC2626',
      };
    default:
      // Common: joyful sky-blue glossy egg
      return {
        shellBg:
          'radial-gradient(circle at 32% 24%, #F0F9FF 0%, #7DD3FC 34%, #0EA5E9 70%, #0369A1 100%)',
        shellBorder: '#0284C7',
        shellShadow: '0 22px 36px -12px rgba(14, 165, 233, 0.52), inset 0 -14px 24px rgba(3, 105, 161, 0.5)',
        ringBg: 'conic-gradient(from 0deg, #E0F2FE, #38BDF8, #0EA5E9, #BAE6FD, #E0F2FE)',
        ringShadow: '0 0 36px rgba(56, 189, 248, 0.72)',
        haloColor: 'rgba(56, 189, 248, 0.4)',
        speckleColor: 'rgba(255, 255, 255, 0.35)',
        shardColors: ['#E0F2FE', '#7DD3FC', '#38BDF8', '#0284C7'],
        ribbonBg: 'bg-gradient-to-r from-sky-500 via-blue-500 to-sky-600',
        ribbonText: 'text-white',
        ribbonBorder: 'border-sky-200',
        accentColor: '#0284C7',
      };
  }
}

const CONFETTI_COLORS = [
  '#FACC15',
  '#38BDF8',
  '#F472B6',
  '#34D399',
  '#A855F7',
  '#FB923C',
  '#FFFFFF',
];

const EGG_TOP_CLIP =
  'polygon(0% 0%, 100% 0%, 100% 51%, 88% 45%, 74% 55%, 59% 44%, 44% 56%, 28% 45%, 13% 54%, 0% 48%)';
const EGG_BOTTOM_CLIP =
  'polygon(0% 48%, 13% 54%, 28% 45%, 44% 56%, 59% 44%, 74% 55%, 88% 45%, 100% 51%, 100% 100%, 0% 100%)';

interface ParticleSpark {
  id: number;
  kx: number;
  ky: number;
  size: number;
  color: string;
}

interface ShardItem {
  id: number;
  dx: number;
  dy: number;
  peakY: number;
  rot: number;
  size: number;
  color: string;
}

export const EggHatchModal: React.FC<EggHatchModalProps> = ({
  isOpen,
  tier,
  pet,
  soundEnabled,
  hapticEnabled = true,
  onEquipNow,
  onKeepInBag,
}) => {
  const [tapCount, setTapCount] = useState(0); // 0, 1, 2, 3
  const [isSplitting, setIsSplitting] = useState(false);
  const [isRevealed, setIsRevealed] = useState(false);
  const [showFlash, setShowFlash] = useState(false);
  const [wobbleSeq, setWobbleSeq] = useState(0);
  const [stageShakeSeq, setStageShakeSeq] = useState(0);
  const [sparks, setSparks] = useState<ParticleSpark[]>([]);
  const [shards, setShards] = useState<ShardItem[]>([]);

  const lastTapRef = useRef(0);
  const particleIdRef = useRef(0);
  const revealTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const eggTheme = getEggTheme(tier.id);
  const petTheme = getEggTheme(pet.rarity);
  const petRarity = getRarityLabel(pet.rarity);

  // Precompute deterministic colorful confetti & twinkling star trajectories on mount
  const confettiItems = useMemo(() => {
    return Array.from({ length: 24 }, (_, idx) => {
      const angle = (Math.PI * 2 * idx) / 24 + (idx % 2 === 0 ? 0.14 : -0.1);
      const radius = 88 + (idx % 5) * 24;
      const cx = Math.round(Math.cos(angle) * radius);
      const cy = Math.round(Math.sin(angle) * radius * 0.8 + 85);
      const peak = Math.round(-72 - (idx % 4) * 32);
      const rot = (idx % 2 === 0 ? 1 : -1) * (280 + (idx % 5) * 110);
      return {
        id: idx,
        cx,
        cy,
        peak,
        rot,
        dur: 0.92 + (idx % 4) * 0.14,
        delay: (idx % 6) * 0.02,
        w: idx % 3 === 0 ? 12 : 8,
        h: idx % 3 === 0 ? 6 : 12,
        round: idx % 4 === 0,
        color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
      };
    });
  }, []);

  const starItems = useMemo(() => {
    return Array.from({ length: 10 }, (_, idx) => {
      const angle = (Math.PI * 2 * idx) / 10 - Math.PI / 2;
      const dist = 84 + (idx % 3) * 28;
      return {
        id: idx,
        sx: Math.round(Math.cos(angle) * dist),
        sy: Math.round(Math.sin(angle) * dist * 0.9),
        size: idx % 2 === 0 ? 18 : 13,
        dur: 0.78 + (idx % 3) * 0.14,
        delay: (idx % 4) * 0.03,
        color: idx % 2 === 0 ? '#FEF08A' : '#FFFFFF',
      };
    });
  }, []);

  useEffect(() => {
    return () => {
      if (revealTimerRef.current) window.clearTimeout(revealTimerRef.current);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  // Reset state whenever a fresh hatching modal opens
  useEffect(() => {
    if (!isOpen) return;
    setTapCount(0);
    setIsSplitting(false);
    setIsRevealed(false);
    setShowFlash(false);
    setWobbleSeq(0);
    setStageShakeSeq(0);
    setSparks([]);
    setShards([]);
  }, [isOpen, tier.id, pet.id]);

  if (!isOpen) return null;

  const spawnTapSparks = (count: number) => {
    const items: ParticleSpark[] = [];
    for (let i = 0; i < count; i++) {
      particleIdRef.current += 1;
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = 42 + Math.random() * 44;
      items.push({
        id: particleIdRef.current,
        kx: Math.round(Math.cos(angle) * dist),
        ky: Math.round(Math.sin(angle) * dist),
        size: 5 + Math.random() * 5,
        color: i % 2 === 0 ? '#FFFFFF' : '#FDE047',
      });
    }
    setSparks((prev) => [...prev.slice(-14), ...items]);
    const ids = new Set(items.map((x) => x.id));
    window.setTimeout(() => {
      setSparks((prev) => prev.filter((x) => !ids.has(x.id)));
    }, 460);
  };

  const spawnShellShards = (count: number, power: number) => {
    const items: ShardItem[] = [];
    for (let i = 0; i < count; i++) {
      particleIdRef.current += 1;
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = (0.65 + Math.random() * 0.65) * power;
      items.push({
        id: particleIdRef.current,
        dx: Math.round(Math.cos(angle) * speed),
        dy: Math.round(68 + Math.random() * 72),
        peakY: Math.round(-(28 + Math.random() * 48)),
        rot: (i % 2 === 0 ? 1 : -1) * Math.round(180 + Math.random() * 260),
        size: 9 + Math.round(Math.random() * 8),
        color: eggTheme.shardColors[i % eggTheme.shardColors.length],
      });
    }
    setShards((prev) => [...prev.slice(-18), ...items]);
    const ids = new Set(items.map((x) => x.id));
    window.setTimeout(() => {
      setShards((prev) => prev.filter((x) => !ids.has(x.id)));
    }, 900);
  };

  const triggerFinalShatter = () => {
    if (isSplitting || isRevealed) return;
    setTapCount(TOTAL_HATCH_TAPS);
    setIsSplitting(true);
    setShowFlash(true);
    setStageShakeSeq((n) => n + 1);

    soundManager.playShatter(soundEnabled, hapticEnabled);
    soundManager.playHatch(soundEnabled);
    spawnShellShards(12, 118);

    // 120ms golden-white flash overlay
    flashTimerRef.current = window.setTimeout(() => {
      setShowFlash(false);
    }, 150);

    // Smoothly pop reveal the pet card right as shell halves fly out
    revealTimerRef.current = window.setTimeout(() => {
      setIsRevealed(true);
    }, 280);
  };

  const handleEggTap = () => {
    if (isSplitting || isRevealed) return;
    const now = performance.now();
    if (now - lastTapRef.current < 85) return;
    lastTapRef.current = now;

    const next = tapCount + 1;
    if (next >= TOTAL_HATCH_TAPS) {
      triggerFinalShatter();
      return;
    }

    setTapCount(next);
    setWobbleSeq((n) => n + 1);
    setStageShakeSeq((n) => n + 1);

    if (next === 1) {
      // Phase 1: Soft first crack + spark burst + crack sound
      soundManager.playCrack(soundEnabled, 1, hapticEnabled);
      spawnTapSparks(8);
    } else if (next === 2) {
      // Phase 2: Deep glowing cracks + shard particles + louder anticipation sound
      soundManager.playCrack(soundEnabled, 2, hapticEnabled);
      spawnTapSparks(10);
      spawnShellShards(8, 86);
    }
  };

  const handleSkip = () => {
    if (isRevealed) return;
    if (revealTimerRef.current) window.clearTimeout(revealTimerRef.current);
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    soundManager.playHatch(soundEnabled);
    setTapCount(TOTAL_HATCH_TAPS);
    setIsSplitting(true);
    setIsRevealed(true);
    setShowFlash(false);
  };

  const cueText =
    tapCount === 0
      ? 'اضغط على البيضة لكسر القشرة!'
      : tapCount === 1
        ? 'ظهرت شقوق خفيفة! اضغط مرة أخرى!'
        : tapCount === 2
          ? 'النور يتسرّب من الداخل! ضغطة أخيرة!'
          : 'مبروك! فقست البيضة!';

  const progressPct = Math.min(100, (tapCount / TOTAL_HATCH_TAPS) * 100);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-hidden select-none"
      style={{
        background:
          'linear-gradient(180deg, rgba(14,165,233,0.48) 0%, rgba(186,230,253,0.58) 46%, rgba(254,243,199,0.68) 100%)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label={isRevealed ? 'تم تفقيس البيضة' : `تفقيس ${tier.nameAr}`}
    >
      {/* Brief 120ms bright golden-white flash overlay on shatter */}
      {showFlash && (
        <div
          className="fixed inset-0 z-[70] pointer-events-none animate-ps99-flash"
          style={{
            background:
              'radial-gradient(circle at 50% 48%, #FFFFFF 0%, #FEF9C3 42%, rgba(250,204,21,0.75) 100%)',
          }}
        />
      )}

      {/* Soft Full-Screen Rotating Golden Light Halo */}
      <div
        className="pointer-events-none absolute w-[540px] h-[540px] rounded-full animate-ps99-halo opacity-65"
        style={{
          background: `repeating-conic-gradient(from 0deg, ${eggTheme.haloColor} 0deg 14deg, transparent 14deg 30deg)`,
          maskImage: 'radial-gradient(circle, black 0%, black 34%, transparent 70%)',
          WebkitMaskImage: 'radial-gradient(circle, black 0%, black 34%, transparent 70%)',
        }}
      />

      {/* Main Daylight Stage Container */}
      <div
        key={stageShakeSeq}
        className={`relative z-10 w-full max-w-[384px] rounded-[32px] bg-[#FFFDF5]/95 border-4 border-amber-300 shadow-[0_24px_60px_-14px_rgba(3,105,161,0.38)] px-5 pt-5 pb-6 text-center overflow-visible ${
          stageShakeSeq > 0
            ? tapCount >= 2
              ? 'animate-ps99-shake-2'
              : 'animate-ps99-shake-1'
            : ''
        }`}
      >
        {/* Top Bar: Subtle Skip toggle (phases 0-2) or Close button (revealed) */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="text-right min-w-0">
            <h2 className="text-base font-black text-slate-900 leading-tight truncate">
              {isRevealed ? 'مبروك! حيوان جديد 🎉' : tier.nameAr}
            </h2>
            <p className="text-[11px] font-bold text-sky-800/85 tabular-nums">
              {isRevealed
                ? `تمت الإضافة لحقيبتك بنجاح`
                : `تم الدفع $${tier.priceCash.toLocaleString()} · محفوظ تلقائياً`}
            </p>
          </div>

          {!isRevealed ? (
            <button
              type="button"
              onClick={handleSkip}
              className="min-h-[38px] px-3 py-1.5 rounded-full bg-sky-100 hover:bg-sky-200 active:scale-95 text-sky-900 text-xs font-black flex items-center gap-1 transition cursor-pointer shrink-0 whitespace-nowrap"
            >
              <span>تخطي</span>
              <FastForward className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onKeepInBag}
              aria-label="إغلاق"
              className="w-10 h-10 rounded-full bg-amber-100 hover:bg-amber-200 active:scale-95 text-amber-950 flex items-center justify-center transition cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Crisp Progress Bar (0/3 -> 3/3) */}
        <div className="mb-3 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-black text-amber-950 px-0.5">
            <span className="truncate">{cueText}</span>
            <span className="font-mono tabular-nums shrink-0 mr-2 text-sky-800">
              {tapCount}/{TOTAL_HATCH_TAPS}
            </span>
          </div>
          <div className="w-full h-3 rounded-full bg-sky-100 p-0.5 border border-sky-200 overflow-hidden shadow-inner">
            <div
              className="h-full rounded-full transition-all duration-300 ease-out"
              style={{
                width: `${progressPct}%`,
                background:
                  tapCount >= TOTAL_HATCH_TAPS
                    ? 'linear-gradient(90deg, #10B981, #34D399)'
                    : 'linear-gradient(90deg, #38BDF8, #FACC15, #F59E0B)',
              }}
            />
          </div>
        </div>

        {/* Center Interactive Stage */}
        <div className="relative h-[248px] w-full flex items-center justify-center overflow-visible">
          {/* Rarity Glow Ring behind Egg / Pet */}
          <div
            className="absolute w-[198px] h-[198px] rounded-full p-[6px] pointer-events-none animate-ps99-halo opacity-85"
            style={{
              background: eggTheme.ringBg,
              boxShadow: eggTheme.ringShadow,
              maskImage: 'radial-gradient(circle, transparent 62%, black 63%, black 100%)',
              WebkitMaskImage: 'radial-gradient(circle, transparent 62%, black 63%, black 100%)',
            }}
          />

          {/* Soft Warm Spotlight Disc */}
          <div
            className={`absolute w-[170px] h-[170px] rounded-full pointer-events-none transition-transform duration-300 ${
              tapCount >= 2 || isSplitting ? 'animate-ps99-light-leak scale-110' : 'opacity-75'
            }`}
            style={{
              background: `radial-gradient(circle, rgba(255,255,255,0.95) 0%, ${eggTheme.haloColor} 65%, transparent 100%)`,
            }}
          />

          {/* Confetti Burst (24 colorful CSS pieces on shatter) */}
          {isSplitting &&
            confettiItems.map((c) => (
              <span
                key={`conf_${c.id}`}
                className="pointer-events-none absolute left-1/2 top-1/2 z-40 animate-ps99-confetti"
                style={
                  {
                    width: `${c.w}px`,
                    height: `${c.h}px`,
                    borderRadius: c.round ? '9999px' : '3px',
                    backgroundColor: c.color,
                    '--cx': `${c.cx}px`,
                    '--cy': `${c.cy}px`,
                    '--peak': `${c.peak}px`,
                    '--rot': `${c.rot}deg`,
                    '--dur': `${c.dur}s`,
                    '--delay': `${c.delay}s`,
                  } as React.CSSProperties
                }
              />
            ))}

          {/* Twinkling Star Particles (10 stars on shatter) */}
          {isSplitting &&
            starItems.map((s) => (
              <span
                key={`star_${s.id}`}
                className="pointer-events-none absolute left-1/2 top-1/2 z-40 animate-ps99-star leading-none font-black"
                style={
                  {
                    fontSize: `${s.size}px`,
                    color: s.color,
                    textShadow: '0 0 10px rgba(250,204,21,0.95)',
                    '--sx': `${s.sx}px`,
                    '--sy': `${s.sy}px`,
                    '--dur': `${s.dur}s`,
                    '--delay': `${s.delay}s`,
                  } as React.CSSProperties
                }
              >
                ✦
              </span>
            ))}

          {/* Tap Sparks (Phase 1 & 2) */}
          {sparks.map((sp) => (
            <span
              key={`spk_${sp.id}`}
              className="pointer-events-none absolute left-1/2 top-1/2 z-40 rounded-full animate-ps99-spark"
              style={
                {
                  width: `${sp.size}px`,
                  height: `${sp.size}px`,
                  backgroundColor: sp.color,
                  boxShadow: '0 0 10px rgba(255,255,255,0.95)',
                  '--kx': `${sp.kx}px`,
                  '--ky': `${sp.ky}px`,
                } as React.CSSProperties
              }
            />
          ))}

          {/* Flying Eggshell Shards (Phase 2 & 3) */}
          {shards.map((sh) => (
            <span
              key={`sh_${sh.id}`}
              className="pointer-events-none absolute left-1/2 top-1/2 z-40 animate-shard-fly"
              style={
                {
                  width: `${sh.size}px`,
                  height: `${Math.round(sh.size * 0.8)}px`,
                  backgroundColor: sh.color,
                  border: `1.5px solid ${eggTheme.shellBorder}`,
                  clipPath: 'polygon(12% 0%, 96% 18%, 78% 100%, 0% 82%)',
                  '--dx': `${sh.dx}px`,
                  '--dy': `${sh.dy}px`,
                  '--peakY': `${sh.peakY}px`,
                  '--rot': `${sh.rot}deg`,
                  '--dur': '0.76s',
                } as React.CSSProperties
              }
            />
          ))}

          {/* Soft Ground Contact Shadow */}
          {!isRevealed && (
            <div
              className={`absolute bottom-[18px] left-1/2 w-[118px] h-[22px] rounded-full bg-sky-950/30 blur-[6px] pointer-events-none ${
                tapCount === 0 && !isSplitting ? 'animate-ps99-shadow-breath' : 'opacity-25 -translate-x-1/2'
              }`}
            />
          )}

          {/* Interactive 3D Glossy CSS Egg (Phases 0, 1, 2) */}
          {!isSplitting && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                handleEggTap();
              }}
              onClick={(e) => {
                if (e.detail === 0) handleEggTap();
              }}
              onContextMenu={(e) => e.preventDefault()}
              aria-label="اضغط على البيضة لكسر القشرة"
              className="tap-zone relative z-20 w-[196px] h-[220px] flex items-center justify-center cursor-pointer outline-none bg-transparent border-0"
            >
              <div
                key={`egg_${wobbleSeq}`}
                className={`relative w-[150px] h-[186px] ${
                  wobbleSeq === 0
                    ? 'animate-ps99-breath'
                    : tapCount === 1
                      ? 'animate-ps99-wobble-1'
                      : 'animate-ps99-wobble-2'
                }`}
                style={{ transformOrigin: '50% 86%' }}
              >
                <div
                  className={`relative w-full h-full ${
                    tapCount >= 2 ? 'animate-ps99-tremble' : ''
                  }`}
                >
                  {/* Glossy 3D Egg Shell Body */}
                  <div
                    className="relative w-full h-full overflow-hidden border-[3px]"
                    style={{
                      borderRadius: '50% 50% 46% 46% / 62% 62% 38% 38%',
                      background: eggTheme.shellBg,
                      borderColor: eggTheme.shellBorder,
                      boxShadow: eggTheme.shellShadow,
                    }}
                  >
                    {/* Subtle Glossy Shell Speckles */}
                    <span
                      className="absolute top-[22%] left-[62%] w-3.5 h-2.5 rounded-full rotate-12 pointer-events-none"
                      style={{ backgroundColor: eggTheme.speckleColor }}
                    />
                    <span
                      className="absolute top-[52%] left-[20%] w-4 h-3 rounded-full -rotate-12 pointer-events-none"
                      style={{ backgroundColor: eggTheme.speckleColor }}
                    />
                    <span
                      className="absolute top-[66%] left-[66%] w-3 h-3 rounded-full pointer-events-none"
                      style={{ backgroundColor: eggTheme.speckleColor }}
                    />
                    <span
                      className="absolute top-[38%] left-[72%] w-2.5 h-2 rounded-full pointer-events-none"
                      style={{ backgroundColor: eggTheme.speckleColor }}
                    />

                    {/* Primary Specular Gloss Shine Crescent */}
                    <div
                      className="absolute top-[11%] left-[17%] w-[34px] h-[68px] rounded-full rotate-[24deg] pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.18) 100%)',
                      }}
                    />
                    <div
                      className="absolute top-[42%] left-[15%] w-[11px] h-[16px] rounded-full rotate-[20deg] pointer-events-none bg-white/65"
                    />

                    {/* Soft Bottom Rim Bounce Reflection */}
                    <div
                      className="absolute bottom-[8%] right-[14%] w-[46px] h-[16px] rounded-full -rotate-[18deg] pointer-events-none bg-white/25 blur-[2px]"
                    />

                    {/* Phase 2: Bright White-Gold Light Rays Leaking Out */}
                    {tapCount >= 2 && (
                      <div
                        className="absolute inset-0 pointer-events-none animate-ps99-light-leak"
                        style={{
                          background:
                            'radial-gradient(circle at 50% 48%, rgba(255,255,255,0.85) 0%, rgba(254,240,138,0.55) 26%, transparent 64%)',
                        }}
                      />
                    )}

                    {/* Phase 1 & 2: Clean Hairline -> Deep Glowing Cracks SVG Overlay */}
                    {tapCount >= 1 && (
                      <svg
                        viewBox="0 0 150 186"
                        className="absolute inset-0 w-full h-full pointer-events-none"
                        fill="none"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        {tapCount === 1 ? (
                          /* Phase 1: Soft hairline crack across upper shell */
                          <>
                            <path
                              d="M52 58 L69 71 L62 88 L79 101"
                              stroke="rgba(255,255,255,0.85)"
                              strokeWidth="4.2"
                            />
                            <path
                              d="M52 58 L69 71 L62 88 L79 101"
                              stroke="rgba(15,23,42,0.55)"
                              strokeWidth="2"
                            />
                            <path
                              d="M69 71 L91 65 L99 78"
                              stroke="rgba(255,255,255,0.75)"
                              strokeWidth="3.2"
                            />
                            <path
                              d="M69 71 L91 65 L99 78"
                              stroke="rgba(15,23,42,0.45)"
                              strokeWidth="1.6"
                            />
                          </>
                        ) : (
                          /* Phase 2: Deep wide glowing white-gold fracture across entire egg */
                          <>
                            {/* Glow halo */}
                            <path
                              d="M2 88 L26 98 L49 80 L69 104 L91 79 L114 101 L132 84 L148 94"
                              stroke="rgba(254,240,138,0.9)"
                              strokeWidth="13"
                            />
                            <path
                              d="M69 104 L62 88 L69 71 L52 58 M91 79 L98 55 L114 44 M69 104 L58 134 L76 150 M114 101 L122 128"
                              stroke="rgba(254,240,138,0.78)"
                              strokeWidth="8.5"
                            />
                            {/* Pure incandescent white-gold core */}
                            <path
                              d="M2 88 L26 98 L49 80 L69 104 L91 79 L114 101 L132 84 L148 94"
                              stroke="#FFFFFF"
                              strokeWidth="5.2"
                            />
                            <path
                              d="M69 104 L62 88 L69 71 L52 58 M91 79 L98 55 L114 44 M69 104 L58 134 L76 150 M114 101 L122 128"
                              stroke="#FFFBEB"
                              strokeWidth="3.2"
                            />
                          </>
                        )}
                      </svg>
                    )}
                  </div>
                </div>
              </div>
            </button>
          )}

          {/* Phase 3: Clean Split Top & Bottom Eggshell Halves */}
          {isSplitting && !isRevealed && (
            <div className="relative z-20 w-[150px] h-[186px] pointer-events-none">
              {/* Top Half flies upward & rotates out fading away */}
              <div
                className="absolute inset-0 border-[3px] animate-ps99-split-top"
                style={{
                  borderRadius: '50% 50% 46% 46% / 62% 62% 38% 38%',
                  background: eggTheme.shellBg,
                  borderColor: eggTheme.shellBorder,
                  clipPath: EGG_TOP_CLIP,
                }}
              >
                <div
                  className="absolute top-[11%] left-[17%] w-[34px] h-[68px] rounded-full rotate-[24deg]"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.18) 100%)',
                  }}
                />
              </div>

              {/* Bottom Half drops downward & fades out with gravity */}
              <div
                className="absolute inset-0 border-[3px] animate-ps99-split-bottom"
                style={{
                  borderRadius: '50% 50% 46% 46% / 62% 62% 38% 38%',
                  background: eggTheme.shellBg,
                  borderColor: eggTheme.shellBorder,
                  clipPath: EGG_BOTTOM_CLIP,
                }}
              />
            </div>
          )}

          {/* Phase 3 Revealed Pet popping smoothly from center */}
          {isSplitting && (
            <div
              className={`absolute inset-0 z-30 flex items-center justify-center pointer-events-none ${
                isRevealed ? 'animate-ps99-pet-pop' : 'opacity-0 scale-50'
              }`}
            >
              <div className={isRevealed ? 'animate-ps99-pet-bounce' : ''}>
                <div
                  className="w-[156px] h-[156px] rounded-[36px] bg-white border-4 border-amber-300 flex items-center justify-center p-4"
                  style={{
                    boxShadow: `0 20px 40px -10px rgba(245,158,11,0.45), ${eggTheme.ringShadow}`,
                  }}
                >
                  <Pet3DIcon
                    fluent3dUrl={pet.fluent3dUrl}
                    emoji={pet.emoji}
                    className="w-28 h-28"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Info & Actions */}
        {!isRevealed ? (
          <div className="mt-2 min-h-[106px] flex flex-col items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleEggTap}
              disabled={isSplitting}
              className="min-h-[48px] w-full rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 hover:brightness-105 active:translate-y-0.5 active:scale-[0.98] text-slate-950 font-black text-sm border-b-4 border-amber-700 shadow-md transition cursor-pointer disabled:opacity-60"
            >
              {isSplitting
                ? 'جاري فتح البيضة...'
                : tapCount === 0
                  ? 'اضغط هنا لكسر القشرة'
                  : tapCount === 1
                    ? 'اضغط مرة ثانية!'
                    : 'الضغطة الأخيرة!'}
            </button>
            <div className="text-[11px] font-bold text-slate-600">
              {TOTAL_HATCH_TAPS - tapCount > 0
                ? `متبقي ${TOTAL_HATCH_TAPS - tapCount} نقرات للتفقيس`
                : 'مفاجأة قادمة...'}
            </div>
          </div>
        ) : (
          <div className="mt-1 space-y-3 animate-ps99-card-enter">
            {/* Rarity Ribbon Badge + Name + Exact Stats */}
            <div className="space-y-1.5">
              <div className="flex justify-center">
                <span
                  className={`inline-flex items-center px-4 py-1 rounded-full text-xs font-black border-2 shadow-sm ${petTheme.ribbonBg} ${petTheme.ribbonText} ${petTheme.ribbonBorder}`}
                >
                  {petRarity.label}
                </span>
              </div>
              <h3 className="text-xl font-black text-slate-900 leading-tight">{pet.nameAr}</h3>
              <div className="text-sm font-black text-sky-900 font-mono tabular-nums flex items-center justify-center gap-2" dir="ltr">
                <span>×{pet.tapMultiplier} TAP</span>
                <span aria-hidden="true" className="text-amber-500">•</span>
                <span>+{pet.cpsBonus}/ث</span>
              </div>
            </div>

            {/* Two Clear Chunky Rounded Action Buttons */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={onKeepInBag}
                className="min-h-[50px] px-3 py-2.5 rounded-2xl bg-sky-100 hover:bg-sky-200 active:translate-y-0.5 active:scale-[0.98] text-sky-950 font-black text-xs border-b-4 border-sky-300 transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <ArrowUpRight className="w-4 h-4 shrink-0" />
                <span>حفظ بالحقيبة</span>
              </button>

              <button
                type="button"
                onClick={onEquipNow}
                className="min-h-[50px] px-3 py-2.5 rounded-2xl bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-600 hover:brightness-105 active:translate-y-0.5 active:scale-[0.98] text-white font-black text-xs border-b-4 border-emerald-800 shadow-md transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>تجهيز الآن</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
