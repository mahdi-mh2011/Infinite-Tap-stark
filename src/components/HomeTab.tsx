import React, { useEffect, useRef, useState } from 'react';
import { PetInstance, FloatingTextItem } from '../types';
import { PET_DEFINITIONS, getRarityLabel } from '../data/pets';
import { Pet3DIcon } from './Pet3DIcon';
import { Zap, Shield, Flame, Trophy, Lock, Coins, ArrowLeft } from 'lucide-react';
import { LevelInfo, PET_SLOT_UNLOCK_LEVELS } from '../utils/level';
import { AUTO_TAP_CLICKS_PER_SECOND } from '../utils/subscription';
import { formatCountdownMMSS } from '../utils/wheel';
import { getChristmasCountdown } from '../utils/events';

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
  onToggleAutoTap?: () => void;
  onNavigateToExchange?: () => void;
  onTap: (coords: { x: number; y: number }) => void;
  floatingTexts: FloatingTextItem[];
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
  onToggleAutoTap,
  onNavigateToExchange,
  onTap,
  floatingTexts,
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
    if (isManualTapLocked) return;
    if (buttonPointerIdsRef.current.size > 0) return;
    // Prevent double-fire after pointerdown while still supporting keyboard/assistive clicks
    if (Date.now() - lastPointerDownRef.current < 450) return;
    if (e.detail !== 0) return;
    if (Date.now() - lastAcceptedTapRef.current.at < 130) return;
    const rect = e.currentTarget.getBoundingClientRect();
    commitButtonTap(rect.width / 2, rect.height / 2, false);
  };

  return (
    <div
      className={`min-h-full shrink-0 w-full pb-3 pt-2 px-3 flex flex-col items-center justify-between gap-1.5 rounded-3xl border-2 shadow-lg select-none touch-pan-y ${
        christmasActive
          ? 'bg-gradient-to-b from-sky-100 via-rose-50/85 to-emerald-100/80 border-red-300/80'
          : 'bg-gradient-to-b from-[#E0F2FE] via-[#FEF3C7]/45 to-[#ECFDF5]/65 border-amber-300/60'
      }`}
    >
      {christmasActive && xmasCountdown.active && (
        <div className="w-full mb-1.5 bg-gradient-to-r from-red-700 via-rose-700 to-emerald-800 border border-amber-300/80 rounded-2xl px-2.5 py-1.5 flex items-center justify-between gap-2 text-white shadow-sm">
          <div className="flex items-center gap-1.5 min-w-0 text-[10.5px] font-black">
            <span className="shrink-0">🎄</span>
            <span className="truncate">حدث الكرسمس · ينتهي 1/1</span>
          </div>
          <span className="px-2 py-0.5 rounded-xl bg-black/25 border border-amber-300/50 text-[10px] font-mono font-black text-amber-200 tabular-nums shrink-0" dir="ltr">
            {xmasCountdown.shortLabel}
          </span>
        </div>
      )}

      {/* Compact Stats Summary Bar */}
      <div className="w-full grid grid-cols-2 gap-2">
        <div className="bg-[#FEF3C7] border-2 border-amber-400 rounded-2xl px-2.5 py-2 flex items-center justify-between shadow-sm">
          <div>
            <span className="text-[10px] text-amber-800 font-bold block leading-tight">
              قوة النقرة <span className="font-black text-amber-900">(×{baseTapPower})</span>
            </span>
            <span className="text-sm font-black text-amber-950 font-mono leading-tight">
              +{Math.round(totalTapPower * baseTapPower * comboMultiplier * 10) / 10}
            </span>
          </div>
          <div className="w-7 h-7 rounded-lg bg-amber-400/30 border border-amber-500 flex items-center justify-center text-amber-800 shrink-0">
            <Zap className="w-3.5 h-3.5 fill-amber-500 text-amber-700" />
          </div>
        </div>

        <div className="bg-[#FEF3C7] border-2 border-amber-400 rounded-2xl px-2.5 py-2 flex items-center justify-between shadow-sm">
          <div>
            <span className="text-[10px] text-amber-800 font-bold block leading-tight">مضاعف النقر</span>
            <span className="text-sm font-black text-amber-950 font-mono leading-tight">
              ×{Math.round(totalTapPower * 100) / 100}
            </span>
          </div>
          <div className="w-7 h-7 rounded-lg bg-amber-400/30 border border-amber-500 flex items-center justify-center text-amber-800 shrink-0">
            <Shield className="w-3.5 h-3.5 text-amber-700" />
          </div>
        </div>
      </div>

      {/* Slim Level Progress Bar */}
      <div className="w-full mt-2 bg-white/85 border border-sky-300 rounded-2xl px-2.5 py-1.5 shadow-sm">
        <div className="flex items-center justify-between text-[10px] font-black text-slate-800 mb-1">
          <span className="flex items-center gap-1 text-sky-900">
            <Trophy className="w-3 h-3 text-amber-500" />
            <span>Lv.{levelInfo.level}</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-black border leading-none ${levelInfo.league.color}`}>
              {levelInfo.league.badge} {levelInfo.league.name}
            </span>
          </span>
          <span className="font-mono text-sky-700">
            {levelInfo.pointsIntoLevel.toLocaleString()} / {levelInfo.pointsNeeded.toLocaleString()}
          </span>
        </div>
        <div className="w-full h-2 bg-sky-100 rounded-full overflow-hidden border border-sky-200">
          <div
            className="h-full bg-gradient-to-l from-sky-400 to-amber-400 rounded-full transition-all duration-200"
            style={{ width: `${levelInfo.progressPercent}%` }}
          />
        </div>
      </div>

      {/* Dedicated Convert Points to Cash Shortcut */}
      {onNavigateToExchange && (
        <button
          type="button"
          onClick={onNavigateToExchange}
          className="w-full mt-1.5 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-500 hover:to-teal-500 active:scale-[0.98] text-white rounded-2xl px-3 py-1.5 flex items-center justify-between border-2 border-emerald-400 shadow-sm cursor-pointer transition group"
        >
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-emerald-800/70 border border-emerald-300/60 flex items-center justify-center shrink-0">
              <Coins className="w-3.5 h-3.5 text-amber-300" />
            </div>
            <div className="text-right">
              <span className="text-[10.5px] font-black leading-tight flex items-center gap-1">
                <span>تحويل النقاط إلى فلوس 💵</span>
                <span className="text-[8.5px] bg-amber-400 text-slate-950 px-1 py-0.2 rounded font-black font-mono">100 = $1</span>
              </span>
              <span className="text-[9px] text-emerald-100 font-bold block">
                اضغط هنا لفتح القائمة المخصصة لتحويل النقاط
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1 text-[10px] font-black bg-white text-emerald-900 px-2 py-0.5 rounded-xl shadow-xs group-hover:bg-amber-100 transition shrink-0">
            <span>فتح القائمة</span>
            <ArrowLeft className="w-3 h-3" />
          </div>
        </button>
      )}

      {/* Active Lucky Wheel Boost Badge (shown only while temporary boost is running) */}
      {wheelBoostMultiplier > 1 && wheelBoostRemainingMs > 0 && (
        <div className="w-full mt-1.5 flex items-center justify-center">
          <div className="h-7 px-3 rounded-full bg-indigo-600 border border-indigo-400 text-white shadow-sm flex items-center gap-2 text-[10.5px] font-black">
            <Zap className="w-3 h-3 fill-amber-300 text-amber-300 shrink-0" />
            <span>مضاعفة العجلة ×{wheelBoostMultiplier}</span>
            <span className="font-mono tabular-nums text-amber-200">
              {formatCountdownMMSS(wheelBoostRemainingMs)}
            </span>
          </div>
        </div>
      )}

      {/* Compact Auto-Tap Switch Row (only shown when subscription is active) */}
      {autoTapEnabled && onToggleAutoTap && (
        <div className="w-full mt-1.5 flex items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={onToggleAutoTap}
            aria-label={autoTapRunning ? 'إيقاف التكبيس التلقائي' : 'تشغيل التكبيس التلقائي'}
            className={`h-7 px-3 rounded-full border shadow-sm flex items-center gap-2 text-[10.5px] font-black cursor-pointer active:scale-95 transition ${
              autoTapRunning
                ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                : 'bg-white/90 border-slate-300 text-slate-700'
            }`}
          >
            <Zap
              className={`w-3 h-3 shrink-0 ${
                autoTapRunning ? 'text-emerald-600 fill-emerald-500' : 'text-slate-400'
              }`}
            />
            <span>تكبيس تلقائي</span>
            <span
              className={`w-8 h-4 rounded-full p-0.5 flex items-center transition-colors ${
                autoTapRunning ? 'bg-emerald-500 justify-start' : 'bg-slate-300 justify-end'
              }`}
            >
              <span className="w-3 h-3 rounded-full bg-white shadow-sm block" />
            </span>
          </button>
          {autoTapRemainingLabel && (
            <span className="h-7 px-2.5 rounded-full bg-white/90 border border-emerald-300 text-emerald-800 text-[10px] font-black font-mono flex items-center shadow-sm">
              {autoTapRemainingLabel}
            </span>
          )}
        </div>
      )}

      {/* Center Thumb Zone: Combo + Main Stationary Tap Button */}
      <div className="flex flex-col items-center justify-center my-auto py-2">
        {/* Combo Badge Slot (fixed height prevents layout jump) */}
        <div className="min-h-[26px] mb-2 flex items-center justify-center">
          {comboMultiplier > 1.0 && !isManualTapLocked && (
            <div className="flex items-center gap-1 bg-gradient-to-r from-amber-500 to-orange-500 border-2 border-amber-200 px-3 py-0.5 rounded-full text-white text-[11px] font-black shadow-md">
              <Flame className="w-3.5 h-3.5 fill-white text-yellow-200" />
              <span>كومبو ×{comboMultiplier}</span>
            </div>
          )}
        </div>

        <div className="relative flex items-center justify-center">
          <div
            className={`absolute w-[min(60vw,236px)] h-[min(60vw,236px)] rounded-full border-[3px] pointer-events-none ${
              isManualTapLocked
                ? 'border-emerald-400/50 animate-pulse'
                : christmasActive
                  ? 'border-emerald-500/35'
                  : 'border-amber-400/25'
            }`}
          ></div>
          <div
            className={`absolute w-[min(54vw,212px)] h-[min(54vw,212px)] rounded-full border-[3px] pointer-events-none ${
              isManualTapLocked
                ? 'border-teal-400/45'
                : christmasActive
                  ? 'border-amber-400/40'
                  : 'border-cyan-400/25'
            }`}
          ></div>

          <button
            type="button"
            disabled={isManualTapLocked}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUpOrCancel}
            onPointerCancel={handlePointerUpOrCancel}
            onClick={handleClick}
            onContextMenu={(e) => e.preventDefault()}
            aria-label={isManualTapLocked ? 'التكبيس التلقائي يعمل - الضغط اليدوي مقفل' : 'اضغط للربح'}
            style={{ WebkitTapHighlightColor: 'transparent', touchAction: 'none' }}
            className={`tap-zone relative w-[min(48vw,192px)] h-[min(48vw,192px)] rounded-full border-4 border-white flex items-center justify-center focus:outline-none focus-visible:ring-4 focus-visible:ring-cyan-400 transition-transform duration-75 ${
              isManualTapLocked
                ? 'bg-gradient-to-br from-emerald-400 via-teal-500 to-emerald-600 cursor-not-allowed translate-y-0 scale-100 shadow-[0_6px_0_#065f46,0_12px_22px_rgba(16,185,129,0.4)]'
                : christmasActive
                  ? isPressed
                    ? 'bg-gradient-to-br from-red-500 via-rose-600 to-red-700 cursor-pointer translate-y-2 scale-93 shadow-[0_2px_0_#7f1d1d,0_6px_14px_rgba(220,38,38,0.48)]'
                    : 'bg-gradient-to-br from-red-500 via-rose-600 to-red-700 cursor-pointer translate-y-0 scale-100 shadow-[0_9px_0_#7f1d1d,0_16px_26px_rgba(220,38,38,0.42)]'
                  : isPressed
                    ? 'bg-gradient-to-br from-amber-300 via-amber-500 to-yellow-600 cursor-pointer translate-y-2 scale-93 shadow-[0_2px_0_#b45309,0_6px_14px_rgba(245,158,11,0.5)]'
                    : 'bg-gradient-to-br from-amber-300 via-amber-500 to-yellow-600 cursor-pointer translate-y-0 scale-100 shadow-[0_9px_0_#b45309,0_16px_26px_rgba(245,158,11,0.4)]'
            }`}
          >
            {/* Inner Glossy Highlight */}
            <div
              className={`absolute inset-2.5 rounded-full bg-gradient-to-tr pointer-events-none ${
                christmasActive
                  ? 'from-amber-300/25 via-rose-300/15 to-white/45'
                  : 'from-yellow-200/35 via-amber-400/15 to-white/45'
              }`}
            ></div>

            <div className="flex flex-col items-center justify-center z-10 pointer-events-none px-3 text-center">
              {isManualTapLocked ? (
                <>
                  <div className="w-12 h-12 rounded-2xl bg-white/25 border-2 border-white/60 flex items-center justify-center mb-1.5 shadow-inner">
                    <Zap className="w-7 h-7 text-yellow-200 fill-yellow-200 animate-pulse" />
                  </div>
                  <span className="text-xs font-black text-white leading-tight drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]">
                    التكبيس التلقائي يعمل
                  </span>
                  <span className="mt-1 px-2 py-0.5 rounded-full bg-white/25 border border-white/40 text-[10px] font-black text-yellow-100 font-mono">
                    {AUTO_TAP_CLICKS_PER_SECOND} ضغطات/ث
                  </span>
                  <span className="text-[10px] font-bold text-emerald-100 mt-1 flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>الضغط اليدوي متوقف</span>
                  </span>
                </>
              ) : (
                <>
                  <span className="text-5xl sm:text-6xl select-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.28)]">
                    {christmasActive ? '🎅🎄' : '🪙🎁'}
                  </span>
                  <span className="text-sm font-black text-white mt-1.5 tracking-wide drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]">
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
      </div>

      {/* Compact Equipped Pets 4-Slot Level-Gated Dock */}
      <div className="w-full">
        <div className="flex items-center justify-between mb-1.5 px-1">
          <span className="text-[11px] font-extrabold text-amber-900 flex items-center gap-1">
            <Shield className="w-3.5 h-3.5 text-amber-600" />
            Pets النشطة ({equippedPets.length}/{levelInfo.unlockedPetSlots})
          </span>
          <span className="text-[9.5px] text-amber-700 font-bold">
            {levelInfo.unlockedPetSlots < PET_SLOT_UNLOCK_LEVELS.length
              ? `الخانة التالية: Lv.${PET_SLOT_UNLOCK_LEVELS[levelInfo.unlockedPetSlots]}`
              : 'كل الخانات مفتوحة (4/4)'}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {PET_SLOT_UNLOCK_LEVELS.map((reqLevel, idx) => {
            const isLocked = idx >= levelInfo.unlockedPetSlots;
            const instance = !isLocked ? equippedPets[idx] : undefined;
            const petDef = instance ? PET_DEFINITIONS.find(p => p.id === instance.petId) : null;

            if (isLocked) {
              return (
                <div
                  key={idx}
                  className="h-[74px] rounded-2xl border-2 border-slate-300 bg-slate-200/70 flex flex-col items-center justify-center text-slate-600 text-[9px] font-black gap-0.5"
                >
                  <Lock className="w-3.5 h-3.5 text-slate-500" />
                  <span>Lv.{reqLevel}</span>
                </div>
              );
            }

            if (!instance || !petDef) {
              return (
                <div
                  key={idx}
                  className="h-[74px] rounded-2xl border-2 border-dashed border-amber-400/80 bg-white/45 flex flex-col items-center justify-center text-amber-800/80 text-[9.5px] font-bold"
                >
                  <span>فارغة</span>
                </div>
              );
            }

            const rarityInfo = getRarityLabel(petDef.rarity);
            return (
              <div
                key={instance.instanceId}
                className={`relative h-[74px] rounded-2xl border-2 ${rarityInfo.bg} p-1 flex flex-col items-center justify-between shadow-sm`}
              >
                <div className="absolute top-0.5 right-0.5 bg-amber-500 text-slate-950 px-1 py-0.5 rounded-md text-[7.5px] font-black font-mono leading-none">
                  {instance.isGolden ? '⭐×3' : `×${petDef.tapMultiplier}`}
                </div>
                <Pet3DIcon fluent3dUrl={petDef.fluent3dUrl} emoji={petDef.emoji} className="w-8 h-8 mt-2" />
                <span className="text-[8.5px] font-black text-slate-900 truncate max-w-full text-center leading-tight">
                  {petDef.nameAr}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
