import React, { useEffect, useRef, useState } from 'react';
import { PetInstance, FloatingTextItem } from '../types';
import { PET_DEFINITIONS, getRarityLabel } from '../data/pets';
import { Pet3DIcon } from './Pet3DIcon';
import { Zap, Shield, Flame, Trophy, Lock, Coins, ArrowLeft } from 'lucide-react';
import { LevelInfo, PET_SLOT_UNLOCK_LEVELS } from '../utils/level';
import { AUTO_TAP_CLICKS_PER_SECOND } from '../utils/subscription';
import { formatCountdownMMSS } from '../utils/wheel';
import { getChristmasCountdown } from '../utils/events';
import { ActiveHeroCameo, TapHeroCameos } from './TapHeroCameos';

interface HomeTabProps {
  totalTapPower: number;
  baseTapPower?: number;
  equippedPets: PetInstance[];
  comboMultiplier: number;
  levelInfo: LevelInfo;
  autoTapEnabled?: boolean;
  autoTapRunning?: boolean;
  autoTapRemainingLabel?: string | null;
  wheelBoostMultiplier?: number;
  wheelBoostRemainingMs?: number;
  christmasActive?: boolean;
  tapButtonSizeClass?: string;
  outerRingSizeClass?: string;
  innerRingSizeClass?: string;
  onToggleAutoTap?: () => void;
  onNavigateToExchange?: () => void;
  onNavigateToShop?: () => void;
  onTap: (coords: { x: number; y: number }) => void;
  floatingTexts: FloatingTextItem[];
  heroCameos?: ActiveHeroCameo[];
  disableHeroCameos?: boolean;
}

export const HomeTab: React.FC<HomeTabProps> = ({
  totalTapPower,
  baseTapPower = 2,
  equippedPets,
  comboMultiplier,
  levelInfo,
  autoTapEnabled = false,
  autoTapRunning = false,
  autoTapRemainingLabel = null,
  wheelBoostMultiplier = 1,
  wheelBoostRemainingMs = 0,
  christmasActive = false,
  tapButtonSizeClass = 'w-[min(48vw,192px)] h-[min(48vw,192px)]',
  outerRingSizeClass = 'w-[min(60vw,236px)] h-[min(60vw,236px)]',
  innerRingSizeClass = 'w-[min(54vw,212px)] h-[min(54vw,212px)]',
  onToggleAutoTap,
  onNavigateToExchange,
  onNavigateToShop,
  onTap,
  floatingTexts,
  heroCameos = [],
  disableHeroCameos = false,
}) => {
  const [isPressed, setIsPressed] = useState(false);
  const [xmasCountdown, setXmasCountdown] = useState(() => getChristmasCountdown());
  const lastPointerDownRef = useRef<number>(0);
  const pressTimeoutRef = useRef<number | null>(null);
  const buttonPointerIdsRef = useRef<Set<number>>(new Set());
  const lastAcceptedTapRef = useRef<{
    at: number;
    x: number;
    y: number;
  }>({ at: 0, x: 0, y: 0 });

  useEffect(() => {
    if (!christmasActive) return;
    setXmasCountdown(getChristmasCountdown());
    const id = window.setInterval(() => setXmasCountdown(getChristmasCountdown()), 1000);
    return () => window.clearInterval(id);
  }, [christmasActive]);

  const isManualTapLocked = autoTapEnabled && autoTapRunning;

  useEffect(() => {
    const clearButtonPointer = (pointerId: number) => {
      if (!buttonPointerIdsRef.current.has(pointerId)) return;
      buttonPointerIdsRef.current.delete(pointerId);
      if (buttonPointerIdsRef.current.size === 0) {
        setIsPressed(false);
      }
    };

    const onWindowPointerEnd = (ev: PointerEvent) => {
      clearButtonPointer(ev.pointerId);
    };

    const onWindowBlur = () => {
      buttonPointerIdsRef.current.clear();
      setIsPressed(false);
    };

    window.addEventListener('pointerup', onWindowPointerEnd, { passive: true });
    window.addEventListener('pointercancel', onWindowPointerEnd, { passive: true });
    window.addEventListener('blur', onWindowBlur);

    return () => {
      window.removeEventListener('pointerup', onWindowPointerEnd);
      window.removeEventListener('pointercancel', onWindowPointerEnd);
      window.removeEventListener('blur', onWindowBlur);
      if (pressTimeoutRef.current) window.clearTimeout(pressTimeoutRef.current);
    };
  }, []);

  const commitButtonTap = (x: number, y: number, holdUntilRelease = false) => {
    if (isManualTapLocked) return;
    const now = Date.now();
    lastAcceptedTapRef.current = { at: now, x, y };

    setIsPressed(true);
    if (pressTimeoutRef.current) {
      window.clearTimeout(pressTimeoutRef.current);
      pressTimeoutRef.current = null;
    }
    if (!holdUntilRelease) {
      pressTimeoutRef.current = window.setTimeout(() => setIsPressed(false), 90);
    }

    onTap({ x, y });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (isManualTapLocked) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const now = Date.now();
    const rect = e.currentTarget.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;

    if (e.pointerType === 'touch') {
      const wasIdle = buttonPointerIdsRef.current.size === 0;
      buttonPointerIdsRef.current.add(e.pointerId);

      // Even if 2+ fingers press at once, keep acting strictly as 1 finger (ignore extra fingers)
      if (!wasIdle) {
        e.preventDefault();
        return;
      }

      lastPointerDownRef.current = now;
      setIsPressed(true);
      if (pressTimeoutRef.current) {
        window.clearTimeout(pressTimeoutRef.current);
        pressTimeoutRef.current = null;
      }

      const prevTap = lastAcceptedTapRef.current;
      if (prevTap.at > 0) {
        const dt = now - prevTap.at;
        const dist = Math.hypot(localX - prevTap.x, localY - prevTap.y);
        // Alternating multi-finger taps across different spots are throttled to single-finger speed
        const minInterval = dist > 28 ? 200 : 130;
        if (dt < minInterval) {
          return;
        }
      }

      commitButtonTap(localX, localY, true);
      return;
    }

    // Desktop mouse / pen single-input path
    if (now - lastAcceptedTapRef.current.at < 130) return;
    lastPointerDownRef.current = now;
    commitButtonTap(localX, localY, false);
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== 'touch') return;
    buttonPointerIdsRef.current.delete(e.pointerId);
    if (buttonPointerIdsRef.current.size === 0) {
      setIsPressed(false);
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    // Ignore synthetic keyboard clicks (Enter/Space hold exploit) and double-fires after pointerdown
    if (e.detail === 0) {
      e.preventDefault();
      return;
    }
    if (isManualTapLocked) return;
    if (buttonPointerIdsRef.current.size > 0) return;
    if (Date.now() - lastPointerDownRef.current < 450) return;
    if (Date.now() - lastAcceptedTapRef.current.at < 130) return;
    const rect = e.currentTarget.getBoundingClientRect();
    commitButtonTap(rect.width / 2, rect.height / 2, false);
  };

  return (
    <div
      className={`min-h-full shrink-0 w-full p-3 sm:p-4 lg:p-6 flex flex-col justify-center rounded-3xl border shadow-sm select-none touch-pan-y ${
        christmasActive
          ? 'bg-gradient-to-b from-slate-50 via-rose-50/40 to-emerald-50/40 border-rose-200/80'
          : 'bg-white border-slate-200/90'
      }`}
    >
      {christmasActive && xmasCountdown.active && (
        <div className="w-full mb-3 bg-gradient-to-r from-red-700 via-rose-700 to-emerald-800 border border-amber-300/90 rounded-2xl px-3 py-2 flex items-center justify-between gap-2 text-white shadow-md">
          <div className="flex items-center gap-1.5 min-w-0 text-xs font-black">
            <span className="shrink-0">🎄</span>
            <span className="truncate">حدث الكرسمس · ينتهي 1/1</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className="px-2 py-0.5 rounded-xl bg-black/25 border border-amber-300/50 text-[10.5px] font-mono font-black text-amber-200 tabular-nums"
              dir="ltr"
            >
              {xmasCountdown.shortLabel}
            </span>
            {onNavigateToShop && (
              <button
                type="button"
                onClick={onNavigateToShop}
                className="px-2.5 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 text-[10.5px] font-black transition cursor-pointer shadow-xs"
              >
                الصندوق
              </button>
            )}
          </div>
        </div>
      )}

      {/* Responsive 2-Column Desktop / Stacked Mobile Layout */}
      <div className="w-full flex-1 flex flex-col justify-between gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_336px] lg:items-center lg:gap-8">
        {/* PRIMARY PLAY ZONE: Illuminated Studio Tap Arena */}
        <section
          className={`relative overflow-hidden order-2 lg:order-1 flex-1 flex flex-col items-center justify-center py-4 lg:py-6 rounded-3xl border ${
            christmasActive
              ? 'bg-gradient-to-b from-slate-900/5 via-white to-rose-50/50 border-rose-200/60'
              : 'bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.12)_0%,rgba(248,250,252,0.95)_58%,rgba(241,245,249,0.9)_100%)] border-slate-200/70'
          }`}
        >
          <TapHeroCameos cameos={heroCameos} disabled={disableHeroCameos} />
          {/* Active Boost & Auto-Tap Controls cleanly above button */}
          <div className="relative z-10 min-h-[34px] mb-2 flex items-center justify-center gap-2 flex-wrap">
            {comboMultiplier > 1.0 && !isManualTapLocked && (
              <div className="flex items-center gap-1 bg-gradient-to-r from-amber-500 to-orange-500 border-2 border-amber-200 px-3.5 py-1 rounded-full text-white text-xs font-black shadow-md">
                <Flame className="w-3.5 h-3.5 fill-white text-yellow-200" />
                <span>كومبو ×{comboMultiplier}</span>
              </div>
            )}

            {wheelBoostMultiplier > 1 && wheelBoostRemainingMs > 0 && (
              <div className="h-8 px-3 rounded-full bg-indigo-600 border border-indigo-400 text-white shadow-sm flex items-center gap-1.5 text-xs font-black">
                <Zap className="w-3.5 h-3.5 fill-amber-300 text-amber-300 shrink-0" />
                <span>×{wheelBoostMultiplier}</span>
                <span className="font-mono tabular-nums text-amber-200">
                  {formatCountdownMMSS(wheelBoostRemainingMs)}
                </span>
              </div>
            )}

            {autoTapEnabled && onToggleAutoTap && (
              <button
                type="button"
                onClick={onToggleAutoTap}
                aria-label={autoTapRunning ? 'إيقاف التكبيس التلقائي' : 'تشغيل التكبيس التلقائي'}
                className={`h-8 px-3 rounded-full border shadow-sm flex items-center gap-2 text-xs font-black cursor-pointer active:scale-95 transition ${
                  autoTapRunning
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                    : 'bg-white/90 border-slate-300 text-slate-700'
                }`}
              >
                <Zap
                  className={`w-3.5 h-3.5 shrink-0 ${
                    autoTapRunning ? 'text-emerald-600 fill-emerald-500' : 'text-slate-400'
                  }`}
                />
                <span>تلقائي</span>
                <span
                  className={`w-8 h-4 rounded-full p-0.5 flex items-center transition-colors ${
                    autoTapRunning ? 'bg-emerald-500 justify-start' : 'bg-slate-300 justify-end'
                  }`}
                >
                  <span className="w-3 h-3 rounded-full bg-white shadow-sm block" />
                </span>
              </button>
            )}

            {autoTapEnabled && autoTapRemainingLabel && (
              <span className="h-8 px-2.5 rounded-full bg-white/90 border border-emerald-300 text-emerald-800 text-[11px] font-black font-mono flex items-center shadow-sm">
                {autoTapRemainingLabel}
              </span>
            )}
          </div>

          <div className="relative z-10 flex items-center justify-center my-1">
            <div
              className={`absolute ${outerRingSizeClass} rounded-full border pointer-events-none ${
                isManualTapLocked
                  ? 'border-emerald-400/55 animate-pulse'
                  : christmasActive
                    ? 'border-emerald-500/30'
                    : 'border-slate-300/70'
              }`}
            />
            <div
              className={`absolute ${innerRingSizeClass} rounded-full border pointer-events-none ${
                isManualTapLocked
                  ? 'border-teal-400/45'
                  : christmasActive
                    ? 'border-amber-400/35'
                    : 'border-amber-400/40'
              }`}
            />

            <button
              type="button"
              disabled={isManualTapLocked}
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUpOrCancel}
              onPointerCancel={handlePointerUpOrCancel}
              onClick={handleClick}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space') {
                  e.preventDefault();
                }
              }}
              onKeyUp={(e) => {
                if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space') {
                  e.preventDefault();
                }
              }}
              onContextMenu={(e) => e.preventDefault()}
              aria-label={isManualTapLocked ? 'التكبيس التلقائي يعمل - الضغط اليدوي مقفل' : 'اضغط للربح'}
              style={{ WebkitTapHighlightColor: 'transparent', touchAction: 'none' }}
              className={`tap-zone relative ${tapButtonSizeClass} rounded-full border-[5px] border-white flex items-center justify-center focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-900/30 transition-transform duration-75 ${
                isManualTapLocked
                  ? 'bg-gradient-to-br from-emerald-500 via-teal-600 to-emerald-700 cursor-not-allowed translate-y-0 scale-100 shadow-[0_7px_0_#064e3b,0_18px_36px_rgba(16,185,129,0.34)]'
                  : christmasActive
                    ? isPressed
                      ? 'bg-gradient-to-br from-rose-500 via-red-600 to-red-800 cursor-pointer translate-y-2 scale-94 shadow-[0_2px_0_#7f1d1d,0_8px_18px_rgba(220,38,38,0.4)]'
                      : 'bg-gradient-to-br from-rose-500 via-red-600 to-red-800 cursor-pointer lg:hover:brightness-105 translate-y-0 scale-100 shadow-[0_10px_0_#7f1d1d,0_22px_40px_rgba(220,38,38,0.34)]'
                    : isPressed
                      ? 'bg-gradient-to-br from-amber-300 via-amber-500 to-amber-600 cursor-pointer translate-y-2 scale-94 shadow-[0_2px_0_#92400e,0_8px_18px_rgba(217,119,6,0.42)]'
                      : 'bg-gradient-to-br from-amber-300 via-amber-500 to-amber-600 cursor-pointer lg:hover:brightness-105 translate-y-0 scale-100 shadow-[0_10px_0_#92400e,0_24px_44px_rgba(217,119,6,0.32)]'
              }`}
            >
              {/* Inner Glossy Highlight */}
              <div
                className={`absolute inset-2.5 rounded-full bg-gradient-to-tr pointer-events-none ${
                  christmasActive
                    ? 'from-amber-300/25 via-rose-300/15 to-white/45'
                    : 'from-yellow-200/35 via-amber-400/15 to-white/45'
                }`}
              />

              <div className="flex flex-col items-center justify-center z-10 pointer-events-none px-3 text-center">
                {isManualTapLocked ? (
                  <>
                    <div className="w-12 h-12 rounded-2xl bg-white/25 border-2 border-white/60 flex items-center justify-center mb-1.5 shadow-inner">
                      <Zap className="w-7 h-7 text-yellow-200 fill-yellow-200 animate-pulse" />
                    </div>
                    <span className="text-sm font-black text-white leading-tight drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]">
                      التكبيس التلقائي يعمل
                    </span>
                    <span className="mt-1 px-2.5 py-0.5 rounded-full bg-white/25 border border-white/40 text-xs font-black text-yellow-100 font-mono">
                      {AUTO_TAP_CLICKS_PER_SECOND} ضغطات/ث
                    </span>
                    <span className="text-[11px] font-bold text-emerald-100 mt-1 flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      <span>الضغط اليدوي متوقف</span>
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-5xl sm:text-6xl lg:text-7xl select-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.28)]">
                      {christmasActive ? '🎅🎄' : '🪙🎁'}
                    </span>
                    <span className="text-base font-black text-white mt-2 tracking-wide drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]">
                      اضغط هنا!
                    </span>
                  </>
                )}
              </div>

              {/* Floating +X numbers */}
              {floatingTexts.map((item) => (
                <div
                  key={item.id}
                  className="absolute font-black text-xl pointer-events-none drop-shadow-[0_2px_3px_rgba(255,255,255,0.95)] -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${item.x}px`,
                    top: `${item.y}px`,
                    animation: 'floatUp 0.7s ease-out forwards',
                    color: item.color,
                  }}
                >
                  {item.text}
                </div>
              ))}
            </button>
          </div>
        </section>

        {/* COMMAND PANEL: Stats, Level, Quick Exchange & Active Pets */}
        <aside className="order-1 lg:order-2 flex flex-col gap-2.5 lg:gap-3 w-full">
          {/* Stats Summary */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-slate-50 border border-slate-200/90 rounded-2xl px-3.5 py-2.5 flex items-center justify-between">
              <div className="min-w-0">
                <span className="text-[10.5px] text-slate-500 font-bold block leading-tight">
                  قوة النقرة
                </span>
                <span className="text-[17px] font-black text-slate-900 font-mono tabular-nums leading-tight mt-0.5 block">
                  +{Math.round(totalTapPower * baseTapPower * comboMultiplier * 10) / 10}
                </span>
              </div>
              <div className="w-9 h-9 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center shrink-0 shadow-xs">
                <Zap className="w-4 h-4 fill-amber-400" />
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200/90 rounded-2xl px-3.5 py-2.5 flex items-center justify-between">
              <div className="min-w-0">
                <span className="text-[10.5px] text-slate-500 font-bold block leading-tight">
                  المضاعف
                </span>
                <span className="text-[17px] font-black text-slate-900 font-mono tabular-nums leading-tight mt-0.5 block">
                  ×{Math.round(totalTapPower * 100) / 100}
                </span>
              </div>
              <div className="w-9 h-9 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center shrink-0 shadow-xs">
                <Shield className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Level Progress Bar */}
          <div className="w-full bg-slate-50 border border-slate-200/90 rounded-2xl px-3.5 py-2.5">
            <div className="flex items-center justify-between text-xs font-black text-slate-900 mb-2 gap-2">
              <span className="flex items-center gap-1.5 min-w-0">
                <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="font-mono">Lv.{levelInfo.level}</span>
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white border border-slate-200 text-slate-700 leading-none truncate"
                >
                  {levelInfo.league.badge} {levelInfo.league.name}
                </span>
              </span>
              <span className="font-mono text-[11px] font-black text-slate-600 tabular-nums shrink-0">
                {levelInfo.progressPercent}%
              </span>
            </div>
            <div className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-l from-slate-900 via-slate-800 to-amber-500 rounded-full transition-all duration-200"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>
          </div>

          {/* Clean Points-to-Cash Shortcut Button */}
          {onNavigateToExchange && (
            <button
              type="button"
              onClick={onNavigateToExchange}
              className="w-full min-h-[48px] bg-slate-900 hover:bg-slate-800 active:scale-[0.985] text-white rounded-2xl px-3.5 py-2.5 flex items-center justify-between shadow-sm cursor-pointer transition group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
                  <Coins className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-right min-w-0">
                  <span className="text-[12.5px] font-bold leading-tight block truncate">
                    تحويل النقاط إلى كاش
                  </span>
                  <span className="text-[10.5px] font-medium text-slate-400 font-mono block mt-0.5">
                    100 نقطة = $1
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1 text-[11px] font-black bg-emerald-500 text-slate-950 px-2.5 py-1.5 rounded-xl group-hover:bg-emerald-400 transition shrink-0">
                <span>تحويل</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </div>
            </button>
          )}

          {/* Equipped Pets 4-Slot Dock (Desktop 2x2 Grid) */}
          <div className="w-full hidden lg:block">
            <div className="flex items-center justify-between mb-1.5 px-1">
              <span className="text-[11.5px] font-bold text-slate-700 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-slate-500" />
                Pets النشطة ({equippedPets.length}/{levelInfo.unlockedPetSlots})
              </span>
              <span className="text-[10.5px] text-slate-400 font-semibold">
                {levelInfo.unlockedPetSlots < PET_SLOT_UNLOCK_LEVELS.length
                  ? `التالي: Lv.${PET_SLOT_UNLOCK_LEVELS[levelInfo.unlockedPetSlots]}`
                  : 'مكتمل (4/4)'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {PET_SLOT_UNLOCK_LEVELS.map((reqLevel, idx) => {
                const isLocked = idx >= levelInfo.unlockedPetSlots;
                const instance = !isLocked ? equippedPets[idx] : undefined;
                const petDef = instance ? PET_DEFINITIONS.find(p => p.id === instance.petId) : null;

                if (isLocked) {
                  return (
                    <div
                      key={idx}
                      className="h-[74px] rounded-2xl border border-slate-200/80 bg-slate-100/70 flex flex-col items-center justify-center text-slate-400 text-[10.5px] font-bold gap-1"
                    >
                      <Lock className="w-3.5 h-3.5 text-slate-400" />
                      <span>Lv.{reqLevel}</span>
                    </div>
                  );
                }

                if (!instance || !petDef) {
                  return (
                    <div
                      key={idx}
                      className="h-[74px] rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 flex flex-col items-center justify-center text-slate-400 text-[11px] font-semibold"
                    >
                      <span>خانة فارغة</span>
                    </div>
                  );
                }

                const rarityInfo = getRarityLabel(petDef.rarity);
                return (
                  <div
                    key={instance.instanceId}
                    className={`relative h-[74px] rounded-2xl border ${rarityInfo.bg} p-2 flex items-center gap-2 shadow-xs`}
                  >
                    <Pet3DIcon fluent3dUrl={petDef.fluent3dUrl} emoji={petDef.emoji} className="w-10 h-10 shrink-0" />
                    <div className="min-w-0 flex-1 text-right">
                      <span className="text-[11.5px] font-black text-slate-900 truncate block leading-tight">
                        {petDef.nameAr}
                      </span>
                      <span className="inline-block mt-1 bg-slate-900 text-amber-300 px-1.5 py-0.5 rounded-md text-[9.5px] font-black font-mono leading-none">
                        {instance.isGolden ? '⭐×3' : `×${petDef.tapMultiplier}`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Mobile / Tablet Bottom Active Pets Row (4 columns) */}
        <div className="order-3 lg:hidden w-full">
          <div className="flex items-center justify-between mb-1.5 px-1">
            <span className="text-[11.5px] font-bold text-slate-700 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-slate-500" />
              Pets النشطة ({equippedPets.length}/{levelInfo.unlockedPetSlots})
            </span>
            <span className="text-[10.5px] text-slate-400 font-semibold">
              {levelInfo.unlockedPetSlots < PET_SLOT_UNLOCK_LEVELS.length
                ? `التالية: Lv.${PET_SLOT_UNLOCK_LEVELS[levelInfo.unlockedPetSlots]}`
                : 'كل الخانات (4/4)'}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {PET_SLOT_UNLOCK_LEVELS.map((reqLevel, idx) => {
              const isLocked = idx >= levelInfo.unlockedPetSlots;
              const instance = !isLocked ? equippedPets[idx] : undefined;
              const petDef = instance ? PET_DEFINITIONS.find(p => p.id === instance.petId) : null;

              if (isLocked) {
                return (
                  <div
                    key={idx}
                    className="h-[78px] rounded-2xl border border-slate-200/80 bg-slate-100/70 flex flex-col items-center justify-center text-slate-400 text-[10px] font-bold gap-1"
                  >
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                    <span>Lv.{reqLevel}</span>
                  </div>
                );
              }

              if (!instance || !petDef) {
                return (
                  <div
                    key={idx}
                    className="h-[78px] rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 flex flex-col items-center justify-center text-slate-400 text-[10.5px] font-semibold"
                  >
                    <span>فارغة</span>
                  </div>
                );
              }

              const rarityInfo = getRarityLabel(petDef.rarity);
              return (
                <div
                  key={instance.instanceId}
                  className={`relative h-[78px] rounded-2xl border ${rarityInfo.bg} p-1.5 flex flex-col items-center justify-between shadow-xs`}
                >
                  <div className="absolute top-1 right-1 bg-slate-900 text-amber-300 px-1 py-0.5 rounded-md text-[8.5px] font-black font-mono leading-none">
                    {instance.isGolden ? '⭐×3' : `×${petDef.tapMultiplier}`}
                  </div>
                  <Pet3DIcon fluent3dUrl={petDef.fluent3dUrl} emoji={petDef.emoji} className="w-9 h-9 mt-2" />
                  <span className="text-[10px] font-black text-slate-900 truncate max-w-full text-center leading-tight">
                    {petDef.nameAr}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
