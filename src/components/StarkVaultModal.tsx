import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EggTier, PetDefinition } from '../types';
import { Pet3DIcon } from './Pet3DIcon';
import { FireworksOverlay } from './FireworksOverlay';
import { soundManager } from '../utils/audio';
import { Check, FastForward, PackageCheck, X } from 'lucide-react';

type VaultRarityKey = 'common' | 'rare' | 'epic' | 'mythic';
type VaultPhase = 'ready' | 'charging' | 'blackout' | 'reveal';

interface StarkVaultModalProps {
  isOpen: boolean;
  tier: EggTier;
  pet: PetDefinition;
  soundEnabled: boolean;
  hapticEnabled?: boolean;
  onEquipNow: () => void;
  onKeepInBag: () => void;
  onRevealComplete?: () => void;
}

interface RarityTheme {
  key: VaultRarityKey;
  labelEn: 'COMMON' | 'RARE' | 'EPIC' | 'MYTHIC';
  labelAr: string;
  hex: string;
  glow: string;
  soft: string;
  darkTint: string;
  textGradient: string;
  btnGradient: string;
  btnText: string;
  isHighTier: boolean;
}

const RARITY_THEMES: Record<VaultRarityKey, RarityTheme> = {
  common: {
    key: 'common',
    labelEn: 'COMMON',
    labelAr: 'عادي',
    hex: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.72)',
    soft: 'rgba(56, 189, 248, 0.22)',
    darkTint: 'rgba(14, 165, 233, 0.16)',
    textGradient: 'linear-gradient(180deg, #FFFFFF 0%, #BAE6FD 55%, #38BDF8 100%)',
    btnGradient: 'linear-gradient(180deg, #7dd3fc 0%, #0ea5e9 100%)',
    btnText: '#082f49',
    isHighTier: false,
  },
  rare: {
    key: 'rare',
    labelEn: 'RARE',
    labelAr: 'نادر',
    hex: '#a855f7',
    glow: 'rgba(168, 85, 247, 0.78)',
    soft: 'rgba(168, 85, 247, 0.24)',
    darkTint: 'rgba(147, 51, 234, 0.18)',
    textGradient: 'linear-gradient(180deg, #FFFFFF 0%, #E9D5FF 55%, #A855F7 100%)',
    btnGradient: 'linear-gradient(180deg, #c084fc 0%, #9333ea 100%)',
    btnText: '#FFFFFF',
    isHighTier: false,
  },
  epic: {
    key: 'epic',
    labelEn: 'EPIC',
    labelAr: 'ملحمي',
    hex: '#f97316',
    glow: 'rgba(249, 115, 22, 0.85)',
    soft: 'rgba(249, 115, 22, 0.28)',
    darkTint: 'rgba(234, 88, 12, 0.2)',
    textGradient: 'linear-gradient(180deg, #FFF7ED 0%, #FDBA74 52%, #F97316 100%)',
    btnGradient: 'linear-gradient(180deg, #fb923c 0%, #ea580c 100%)',
    btnText: '#FFFFFF',
    isHighTier: true,
  },
  mythic: {
    key: 'mythic',
    labelEn: 'MYTHIC',
    labelAr: 'أسطوري',
    hex: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.92)',
    soft: 'rgba(251, 191, 36, 0.32)',
    darkTint: 'rgba(245, 158, 11, 0.24)',
    textGradient: 'linear-gradient(180deg, #FEFCE8 0%, #FDE047 48%, #F59E0B 100%)',
    btnGradient: 'linear-gradient(180deg, #fef08a 0%, #f59e0b 100%)',
    btnText: '#1c1917',
    isHighTier: true,
  },
};

function resolveVaultRarity(pet: PetDefinition): VaultRarityKey {
  if (
    pet.rarity === 'mythic' ||
    pet.rarity === 'minecraft' ||
    pet.rarity === 'minecraft_pro' ||
    pet.rarity === 'anime'
  ) {
    return 'mythic';
  }
  if (pet.rarity === 'epic') return 'epic';
  if (pet.rarity === 'rare') return 'rare';
  if (pet.rarity === 'christmas') {
    return pet.tapMultiplier >= 35 ? 'mythic' : 'epic';
  }
  return 'common';
}

const NEUTRAL_CYAN = '#22d3ee';
const NEUTRAL_GOLD = '#f59e0b';

export const StarkVaultModal: React.FC<StarkVaultModalProps> = ({
  isOpen,
  tier,
  pet,
  soundEnabled,
  hapticEnabled = true,
  onEquipNow,
  onKeepInBag,
  onRevealComplete,
}) => {
  const [phase, setPhase] = useState<VaultPhase>('ready');
  const [showActions, setShowActions] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);

  const startedRef = useRef(false);
  const revealReportedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const rarityKey = resolveVaultRarity(pet);
  const theme = RARITY_THEMES[rarityKey];

  // Keep stage neutral electric-cyan/gold until reveal so rarity stays a genuine surprise
  const activeAccent = phase === 'reveal' ? theme.hex : phase === 'charging' ? '#fbbf24' : NEUTRAL_CYAN;
  const activeGlow =
    phase === 'reveal'
      ? theme.glow
      : phase === 'charging'
        ? 'rgba(251, 191, 36, 0.85)'
        : 'rgba(34, 211, 238, 0.65)';
  const activeSoft =
    phase === 'reveal'
      ? theme.soft
      : phase === 'charging'
        ? 'rgba(251, 191, 36, 0.24)'
        : 'rgba(34, 211, 238, 0.16)';

  // 30 deterministic glowing embers spraying upward/outward on reveal
  const embers = useMemo(() => {
    return Array.from({ length: 30 }, (_, idx) => {
      const spreadAngle = -Math.PI + ((idx + 0.5) / 30) * Math.PI + (idx % 2 === 0 ? 0.08 : -0.08);
      const distance = 96 + (idx % 6) * 28;
      const ex = Math.round(Math.cos(spreadAngle) * distance);
      const ey = Math.round(Math.sin(spreadAngle) * distance * 1.18 - 22);
      const size = idx % 4 === 0 ? 6 : idx % 3 === 0 ? 4.5 : 3.5;
      return {
        id: idx,
        ex,
        ey,
        size,
        dur: 0.92 + (idx % 5) * 0.18,
        delay: (idx % 6) * 0.045,
        whiteCore: idx % 3 === 0,
      };
    });
  }, []);

  const mistPuffs = useMemo(
    () => [
      { id: 0, left: '42%', width: 130, height: 64, dur: 2.3, delay: 0 },
      { id: 1, left: '54%', width: 150, height: 72, dur: 2.7, delay: 0.55 },
      { id: 2, left: '48%', width: 115, height: 58, dur: 2.1, delay: 1.1 },
    ],
    []
  );

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    clearTimers();
    startedRef.current = false;
    revealReportedRef.current = false;
    setPhase('ready');
    setShowActions(false);
    setShakeKey(0);
  }, [isOpen, tier.id, pet.id]);

  if (!isOpen) return null;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  };

  const notifyReveal = () => {
    if (!revealReportedRef.current) {
      revealReportedRef.current = true;
      onRevealComplete?.();
    }
  };

  const triggerRevealBurst = () => {
    setPhase('reveal');
    setShakeKey((k) => k + 1);
    soundManager.playVaultFanfare(soundEnabled, rarityKey);
    soundManager.playFireworkSalvo(soundEnabled, theme.isHighTier ? 4 : 2);
    if (hapticEnabled && typeof window !== 'undefined') {
      try {
        if (navigator.vibrate) {
          navigator.vibrate(theme.isHighTier ? [40, 20, 60] : [28, 18, 28]);
        }
      } catch {}
    }
    notifyReveal();
    schedule(() => setShowActions(true), 260);
  };

  const handleOpenVault = () => {
    if (startedRef.current || phase !== 'ready') return;
    startedRef.current = true;
    setPhase('charging');

    // Step 2: 0.8s rapid vibration + rising sawtooth riser
    soundManager.playVaultCharge(soundEnabled, hapticEnabled, 0.8);

    schedule(() => {
      if (theme.isHighTier) {
        // Dramatic 400ms blackout + deep bass drop ONLY for Epic & Mythic pulls
        setPhase('blackout');
        soundManager.playVaultBassDrop(soundEnabled, hapticEnabled);
        schedule(() => {
          triggerRevealBurst();
        }, 400);
      } else {
        triggerRevealBurst();
      }
    }, 800);
  };

  const handleSkip = () => {
    clearTimers();
    startedRef.current = true;
    if (phase === 'reveal') {
      setShowActions(true);
      notifyReveal();
      return;
    }
    soundManager.playVaultFanfare(soundEnabled, rarityKey);
    soundManager.playFireworkSalvo(soundEnabled, theme.isHighTier ? 3 : 2);
    setPhase('reveal');
    setShowActions(true);
    notifyReveal();
  };

  const isReveal = phase === 'reveal';
  const isCharging = phase === 'charging';
  const isBlackout = phase === 'blackout';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-between overflow-y-auto overflow-x-hidden select-none"
      style={
        {
          '--vault-accent': activeAccent,
          '--vault-glow': activeGlow,
          '--vault-soft': activeSoft,
          backgroundColor: '#131314',
          backgroundImage: isReveal
            ? `radial-gradient(ellipse at 50% 42%, ${theme.darkTint} 0%, #17171a 46%, #0b0b0d 100%)`
            : 'radial-gradient(ellipse at 50% 44%, #26282e 0%, #131314 56%, #09090b 100%)',
          transition: 'background-image 360ms ease-out',
        } as React.CSSProperties
      }
      role="dialog"
      aria-modal="true"
      aria-label={isReveal ? `فتح خزنة STARK: ${pet.nameAr}` : 'خزنة STARK'}
    >
      {/* Dramatic 400ms Blackout Overlay (Epic & Mythic ONLY) */}
      {isBlackout && (
        <div
          className="fixed inset-0 z-[70] pointer-events-none bg-black animate-vault-blackout"
          style={{ opacity: 0.96 }}
        />
      )}

      {/* Subtle Brushed Architectural Floor Grid Lines */}
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.12]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          maskImage: 'radial-gradient(ellipse at 50% 58%, black 0%, transparent 72%)',
          WebkitMaskImage: 'radial-gradient(ellipse at 50% 58%, black 0%, transparent 72%)',
        }}
      />

      {/* Towering Vertical Rarity-Colored Laser Light Pillars (flanking the stage) */}
      {isReveal && (
        <>
          <div
            className="pointer-events-none fixed bottom-0 left-[6%] sm:left-[14%] w-12 sm:w-20 h-[92vh] animate-vault-pillar z-10"
            style={{
              background: `linear-gradient(180deg, transparent 0%, ${theme.soft} 32%, ${theme.hex} 88%, #FFFFFF 100%)`,
              boxShadow: `0 0 65px 18px ${theme.glow}`,
              filter: 'blur(3px)',
            }}
          />
          <div
            className="pointer-events-none fixed bottom-0 left-[calc(6%+18px)] sm:left-[calc(14%+34px)] w-1.5 h-[96vh] animate-vault-pillar z-10 opacity-90"
            style={{
              background: `linear-gradient(180deg, transparent 0%, ${theme.hex} 35%, #FFFFFF 100%)`,
              boxShadow: `0 0 18px 4px ${theme.hex}`,
            }}
          />
          <div
            className="pointer-events-none fixed bottom-0 right-[6%] sm:right-[14%] w-12 sm:w-20 h-[92vh] animate-vault-pillar z-10"
            style={{
              background: `linear-gradient(180deg, transparent 0%, ${theme.soft} 32%, ${theme.hex} 88%, #FFFFFF 100%)`,
              boxShadow: `0 0 65px 18px ${theme.glow}`,
              filter: 'blur(3px)',
            }}
          />
          <div
            className="pointer-events-none fixed bottom-0 right-[calc(6%+18px)] sm:right-[calc(14%+34px)] w-1.5 h-[96vh] animate-vault-pillar z-10 opacity-90"
            style={{
              background: `linear-gradient(180deg, transparent 0%, ${theme.hex} 35%, #FFFFFF 100%)`,
              boxShadow: `0 0 18px 4px ${theme.hex}`,
            }}
          />
        </>
      )}

      {/* Celebratory Glowing Fireworks Overlay */}
      <FireworksOverlay
        active={isReveal}
        accentHex={theme.hex}
        highTier={theme.isHighTier}
      />

      {/* Ambient Firework Sky Glow behind the Vault */}
      {isReveal && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[12] motion-safe:animate-pulse"
          style={{
            background: `radial-gradient(circle at 22% 26%, ${theme.soft} 0%, transparent 40%), radial-gradient(circle at 78% 24%, rgba(253,224,71,0.18) 0%, transparent 42%), radial-gradient(circle at 50% 18%, ${theme.soft} 0%, transparent 46%)`,
            animationDuration: '2.4s',
          }}
        />
      )}

      {/* Main Centered Stage Wrapper with micro-shake on burst */}
      <div
        key={shakeKey}
        className={`relative z-20 w-full max-w-[440px] min-h-full flex flex-col justify-between px-5 pt-5 pb-7 ${
          shakeKey > 0 && isReveal ? 'animate-vault-shake' : ''
        }`}
      >
        {/* Top Bar: Brushed-metal STARK Wordmark + thin electric-cyan underline & Skip/Close */}
        <header className="relative flex items-center justify-center pt-1 pb-2 min-h-[48px]">
          <div className="flex flex-col items-center">
            <span
              className="text-2xl sm:text-[28px] font-black tracking-[0.28em] leading-none"
              style={{
                background:
                  'linear-gradient(180deg, #F8FAFC 0%, #CBD5E1 46%, #64748B 54%, #E2E8F0 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                filter: 'drop-shadow(0 2px 10px rgba(255,255,255,0.12))',
              }}
              dir="ltr"
            >
              STARK
            </span>
            <span
              className="mt-1.5 h-[2px] w-28 rounded-full"
              style={{
                background: `linear-gradient(90deg, transparent 0%, ${NEUTRAL_CYAN} 50%, transparent 100%)`,
                boxShadow: `0 0 12px ${NEUTRAL_CYAN}`,
              }}
            />
          </div>

          {!isReveal ? (
            <button
              type="button"
              onClick={handleSkip}
              className="absolute left-0 top-1 min-h-[40px] px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 border border-white/15 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <span>تخطي</span>
              <FastForward className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onKeepInBag}
              aria-label="إغلاق"
              className="absolute left-0 top-1 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 border border-white/15 text-slate-100 flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </header>

        {/* Centerpiece: Holographic Halo + Pet + Mechanical STARK Vault Pedestal */}
        <main className="relative flex-1 flex flex-col items-center justify-center my-2 min-h-[340px]">
          {/* Floor Spotlight Pool */}
          <div
            className="pointer-events-none absolute bottom-[22px] left-1/2 -translate-x-1/2 w-[300px] h-[72px] rounded-full blur-2xl transition-colors duration-300"
            style={{
              background: activeSoft,
            }}
          />

          {/* Step 3: Rotating Holographic Rarity Ring Halo + Pet Reveal above the Vault */}
          <div className="relative h-[220px] w-full flex flex-col items-center justify-end pointer-events-none mb-1">
            {isReveal && (
              <>
                {/* Glowing Embers spraying outward (30 particles) */}
                {embers.map((em) => (
                  <span
                    key={`emb_${em.id}`}
                    className="pointer-events-none absolute left-1/2 bottom-[28px] rounded-full z-30 animate-vault-ember"
                    style={
                      {
                        width: `${em.size}px`,
                        height: `${em.size}px`,
                        backgroundColor: em.whiteCore ? '#FFFFFF' : theme.hex,
                        boxShadow: `0 0 10px 2px ${theme.hex}`,
                        '--ex': `${em.ex}px`,
                        '--ey': `${em.ey}px`,
                        '--edur': `${em.dur}s`,
                        '--edelay': `${em.delay}s`,
                      } as React.CSSProperties
                    }
                  />
                ))}

                {/* Holographic Rarity Label Badge perched cleanly on top of the Ring */}
                <div className="absolute top-[2px] z-30 animate-vault-ring-enter">
                  <div
                    className="px-4 py-1 rounded-full text-[11px] font-black tracking-[0.26em] uppercase border"
                    style={{
                      color: theme.hex,
                      backgroundColor: 'rgba(19, 19, 20, 0.9)',
                      borderColor: theme.hex,
                      boxShadow: `0 0 22px ${theme.soft}`,
                    }}
                    dir="ltr"
                  >
                    {theme.labelEn}
                  </div>
                </div>

                {/* Rotating Holographic Rarity Ring Halo */}
                <div className="relative flex items-center justify-center w-[196px] h-[196px] animate-vault-ring-enter">
                  <div
                    className="absolute inset-0 rounded-full animate-vault-ring-spin"
                    style={{
                      background: `conic-gradient(from 0deg, ${theme.hex} 0deg 55deg, transparent 55deg 120deg, ${theme.hex} 120deg 185deg, transparent 185deg 250deg, #FFFFFF 250deg 272deg, transparent 272deg 360deg)`,
                      maskImage:
                        'radial-gradient(circle, transparent 62%, black 63%, black 68%, transparent 70%)',
                      WebkitMaskImage:
                        'radial-gradient(circle, transparent 62%, black 63%, black 68%, transparent 70%)',
                      filter: `drop-shadow(0 0 12px ${theme.glow})`,
                    }}
                  />
                  <div
                    className="absolute inset-[18px] rounded-full border"
                    style={{
                      borderColor: `${theme.hex}55`,
                      background: `radial-gradient(circle, ${theme.soft} 0%, rgba(19,19,20,0.2) 68%, transparent 100%)`,
                      boxShadow: `inset 0 0 28px ${theme.soft}, 0 0 42px ${theme.soft}`,
                    }}
                  />

                  {/* Revealed Pet popping smoothly upward into center of Halo */}
                  <div className="relative z-20 animate-vault-pet-pop">
                    <div className="animate-vault-pet-hover flex items-center justify-center">
                      <Pet3DIcon
                        fluent3dUrl={pet.fluent3dUrl}
                        emoji={pet.emoji}
                        className="w-[108px] h-[108px] drop-shadow-[0_14px_26px_rgba(0,0,0,0.65)]"
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Rising Luminous Mist emerging from open vault core */}
            {isReveal &&
              mistPuffs.map((m) => (
                <div
                  key={`mist_${m.id}`}
                  className="pointer-events-none absolute bottom-[-16px] rounded-full blur-2xl animate-vault-mist z-10"
                  style={
                    {
                      left: m.left,
                      width: `${m.width}px`,
                      height: `${m.height}px`,
                      background: `radial-gradient(circle, ${theme.hex}88 0%, transparent 72%)`,
                      '--mdur': `${m.dur}s`,
                      '--mdelay': `${m.delay}s`,
                    } as React.CSSProperties
                  }
                />
              ))}
          </div>

          {/* Interactive Mechanical Black-and-Gold STARK Vault Reactor Pedestal */}
          <button
            type="button"
            onPointerDown={(e) => {
              if (phase === 'ready') {
                e.preventDefault();
                handleOpenVault();
              }
            }}
            onClick={(e) => {
              if (phase === 'ready' && e.detail === 0) handleOpenVault();
            }}
            disabled={phase !== 'ready'}
            aria-label={
              phase === 'ready' ? 'اضغط على خزنة STARK للفتح' : 'خزنة STARK'
            }
            className={`relative flex flex-col items-center justify-center bg-transparent border-0 outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-3xl transition-transform ${
              phase === 'ready' ? 'cursor-pointer active:scale-[0.97]' : 'cursor-default'
            } ${isCharging ? 'animate-vault-vibrate' : ''} ${
              isReveal ? 'scale-[0.82] -mt-4 opacity-95' : ''
            }`}
          >
            {/* Vault Reactor Lid (lifts upward & fades away on reveal) */}
            <div
              className={`relative z-20 w-[186px] h-[30px] rounded-t-[18px] border-t-2 border-x-2 flex items-center justify-center ${
                isReveal ? 'animate-vault-lid-lift pointer-events-none' : ''
              }`}
              style={{
                background:
                  'linear-gradient(180deg, #3f3f46 0%, #222327 48%, #0f1012 100%)',
                borderColor: isCharging ? '#fbbf24' : '#b48a34',
                boxShadow: isCharging
                  ? '0 -6px 24px rgba(251, 191, 36, 0.5)'
                  : '0 -2px 14px rgba(0, 0, 0, 0.65)',
              }}
            >
              {/* Gold mechanical locking bar */}
              <div
                className="w-16 h-[5px] rounded-full"
                style={{
                  background: `linear-gradient(90deg, #92400e, #fcd34d, ${NEUTRAL_GOLD}, #92400e)`,
                  boxShadow: '0 0 8px rgba(251, 191, 36, 0.45)',
                }}
              />
            </div>

            {/* Energy Seam Aperture glowing between Lid & Core Chassis */}
            <div
              className="relative z-10 w-[178px] h-[6px] transition-all duration-300"
              style={{
                backgroundColor: activeAccent,
                boxShadow: `0 0 ${isCharging || isReveal ? '28px 6px' : '14px 2px'} ${activeGlow}`,
                opacity: isReveal ? 1 : isCharging ? 0.95 : 0.72,
              }}
            />

            {/* Main Vault Reactor Body (sleek black-and-gold octagonal/beveled chassis) */}
            <div
              className="relative z-20 w-[212px] h-[116px] rounded-b-[24px] rounded-t-[6px] border-2 flex flex-col items-center justify-center overflow-hidden"
              style={{
                background:
                  'linear-gradient(145deg, #27272b 0%, #141417 44%, #09090b 100%)',
                borderColor: isReveal ? theme.hex : '#b48a34',
                boxShadow: `0 22px 44px -10px rgba(0,0,0,0.9), inset 0 1px 0 rgba(255,255,255,0.16), 0 0 34px ${activeSoft}`,
              }}
            >
              {/* Brushed side armor plates */}
              <div className="pointer-events-none absolute left-2 top-3 bottom-3 w-3 rounded-sm bg-gradient-to-b from-amber-500/40 via-amber-300/20 to-amber-700/40 border border-amber-400/25" />
              <div className="pointer-events-none absolute right-2 top-3 bottom-3 w-3 rounded-sm bg-gradient-to-b from-amber-500/40 via-amber-300/20 to-amber-700/40 border border-amber-400/25" />

              {/* Inner Gold Reactor Bezel & Glowing "∞" Core */}
              <div
                className="relative w-[78px] h-[78px] rounded-full p-[3px] flex items-center justify-center"
                style={{
                  background:
                    'conic-gradient(from 0deg, #92400e, #fbbf24, #27272a, #fde68a, #92400e)',
                  boxShadow: `0 0 24px ${activeSoft}`,
                }}
              >
                <div
                  className="w-full h-full rounded-full flex items-center justify-center border border-white/10"
                  style={{
                    background: `radial-gradient(circle, ${activeSoft} 0%, #09090b 74%)`,
                  }}
                >
                  <span
                    className={`font-black text-[42px] leading-none pb-1 select-none ${
                      isCharging
                        ? 'animate-vault-core-charge'
                        : phase === 'ready'
                          ? 'animate-vault-core-idle'
                          : ''
                    }`}
                    style={{
                      color: isReveal ? theme.hex : '#F8FAFC',
                      textShadow: `0 0 14px ${activeAccent}, 0 0 28px ${activeGlow}`,
                    }}
                  >
                    ∞
                  </span>
                </div>
              </div>
            </div>

            {/* Wide Pedestal Base Plinth */}
            <div
              className="w-[244px] h-[18px] -mt-[2px] rounded-b-[14px] rounded-t-[4px] border-x border-b"
              style={{
                background: 'linear-gradient(180deg, #2b2b30 0%, #0c0c0e 100%)',
                borderColor: '#785a22',
                boxShadow: `0 12px 30px rgba(0,0,0,0.95), 0 4px 18px ${activeSoft}`,
              }}
            />
          </button>
        </main>

        {/* Bottom Area: Arabic Cue / Charging State OR Clean Result + Stat Pills + Action Buttons */}
        <footer className="min-h-[154px] flex flex-col justify-end pt-2">
          {!isReveal ? (
            <div className="flex flex-col items-center gap-3 text-center">
              <p className="text-base sm:text-lg font-black text-slate-100 tracking-wide">
                {phase === 'charging' || phase === 'blackout'
                  ? 'جاري فتح خزنة STARK...'
                  : 'اضغط على خزنة STARK للفتح!'}
              </p>

              <button
                type="button"
                onClick={handleOpenVault}
                disabled={phase !== 'ready'}
                className="min-h-[52px] w-full rounded-2xl font-black text-sm text-slate-950 transition cursor-pointer active:scale-[0.98] disabled:opacity-65 disabled:cursor-default whitespace-nowrap shadow-[0_10px_28px_rgba(251,191,36,0.28)]"
                style={{
                  background: 'linear-gradient(180deg, #fde047 0%, #f59e0b 100%)',
                }}
              >
                {phase === 'ready' ? 'افتح الخزنة' : 'جاري التحميل...'}
              </button>

              <p className="text-xs font-bold text-slate-400 tabular-nums">
                {tier.nameAr} · تم الدفع ${tier.priceCash.toLocaleString()}
              </p>
            </div>
          ) : (
            <div
              className={`flex flex-col items-center text-center gap-3 ${
                showActions ? 'animate-vault-result-enter opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              {/* Pet Name in Bold Gold/White Typography */}
              <div className="space-y-1">
                <p
                  className="text-[11px] font-black tracking-[0.2em]"
                  style={{ color: theme.hex }}
                >
                  {theme.labelAr} · {theme.labelEn}
                </p>
                <h2
                  className="text-2xl sm:text-[28px] font-black leading-tight"
                  style={{
                    background: theme.textGradient,
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    filter: `drop-shadow(0 2px 14px ${theme.soft})`,
                  }}
                >
                  {pet.nameAr}
                </h2>
              </div>

              {/* Two Sleek Stat Pills (×X TAP and +Y/ث) */}
              <div className="flex items-center justify-center gap-2.5 flex-wrap" dir="ltr">
                <div
                  className="px-4 py-1.5 rounded-full text-xs sm:text-sm font-black font-mono tabular-nums text-white border"
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.08)',
                    borderColor: `${theme.hex}77`,
                    boxShadow: `0 0 16px ${theme.soft}`,
                  }}
                >
                  ×{pet.tapMultiplier} TAP
                </div>
                <div
                  className="px-4 py-1.5 rounded-full text-xs sm:text-sm font-black font-mono tabular-nums text-white border"
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.08)',
                    borderColor: 'rgba(255, 255, 255, 0.2)',
                  }}
                >
                  +{pet.cpsBonus}/ث
                </div>
              </div>

              {/* Two Chunky Rounded Action Buttons Directly Below */}
              <div className="grid grid-cols-2 gap-3 w-full pt-1">
                <button
                  type="button"
                  onClick={onKeepInBag}
                  className="min-h-[52px] px-3 py-2.5 rounded-2xl bg-white/10 hover:bg-white/16 active:scale-[0.98] border border-white/20 text-slate-100 text-xs sm:text-sm font-black transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <PackageCheck className="w-4 h-4 shrink-0" />
                  <span>حفظ بالحقيبة</span>
                </button>

                <button
                  type="button"
                  onClick={onEquipNow}
                  className="min-h-[52px] px-3 py-2.5 rounded-2xl text-xs sm:text-sm font-black transition cursor-pointer active:scale-[0.98] flex items-center justify-center gap-1.5 whitespace-nowrap shadow-lg"
                  style={{
                    background: theme.btnGradient,
                    color: theme.btnText,
                    boxShadow: `0 10px 26px ${theme.soft}`,
                  }}
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>تجهيز الآن</span>
                </button>
              </div>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
};
