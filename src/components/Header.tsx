import React from 'react';
import {
  Coins,
  DollarSign,
  Settings,
  Shield,
} from 'lucide-react';
import { getLeagueForLevel } from '../utils/level';
import { formatCountdownMMSS } from '../utils/wheel';

interface HeaderProps {
  points: number;
  cash: number;
  level: number;
  isSignedIn: boolean;
  wheelCooldownRemainingMs: number;
  wheelBoostMultiplier?: number;
  christmasActive?: boolean;
  maxWidthClass?: string;
  onOpenWheel: () => void;
  onOpenSettings: () => void;
  onNavigateToExchange: () => void;
}

const MiniWheelGlyph: React.FC<{ spinning?: boolean }> = ({ spinning = false }) => (
  <svg
    viewBox="0 0 24 24"
    className={`w-4.5 h-4.5 shrink-0 ${spinning ? 'animate-[spin_8s_linear_infinite]' : ''}`}
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="10.5" fill="#0F172A" stroke="#F59E0B" strokeWidth="1.5" />
    <path d="M12 12 L12 2.5 A9.5 9.5 0 0 1 18.7 5.3 Z" fill="#F59E0B" />
    <path d="M12 12 L18.7 5.3 A9.5 9.5 0 0 1 21.5 12 Z" fill="#10B981" />
    <path d="M12 12 L21.5 12 A9.5 9.5 0 0 1 18.7 18.7 Z" fill="#3B82F6" />
    <path d="M12 12 L18.7 18.7 A9.5 9.5 0 0 1 12 21.5 Z" fill="#EC4899" />
    <path d="M12 12 L12 21.5 A9.5 9.5 0 0 1 5.3 18.7 Z" fill="#8B5CF6" />
    <path d="M12 12 L5.3 18.7 A9.5 9.5 0 0 1 2.5 12 Z" fill="#EF4444" />
    <path d="M12 12 L2.5 12 A9.5 9.5 0 0 1 5.3 5.3 Z" fill="#14B8A6" />
    <path d="M12 12 L5.3 5.3 A9.5 9.5 0 0 1 12 2.5 Z" fill="#FBBF24" />
    <circle cx="12" cy="12" r="3" fill="#0F172A" stroke="#FDE68A" strokeWidth="1.2" />
  </svg>
);

export const Header: React.FC<HeaderProps> = ({
  points,
  cash,
  level,
  isSignedIn,
  wheelCooldownRemainingMs,
  wheelBoostMultiplier = 1,
  christmasActive = false,
  maxWidthClass = 'max-w-[420px]',
  onOpenWheel,
  onOpenSettings,
  onNavigateToExchange,
}) => {
  const currentLeague = getLeagueForLevel(level);
  const isWheelReady = wheelCooldownRemainingMs <= 0;

  return (
    <header
      className={`shrink-0 z-30 backdrop-blur-xl border-b px-3 sm:px-5 pt-[max(0.55rem,env(safe-area-inset-top))] pb-2.5 ${
        christmasActive
          ? 'bg-slate-950/90 border-amber-400/30 shadow-sm'
          : 'bg-white/92 border-slate-200/90 shadow-[0_1px_12px_rgba(15,23,42,0.04)]'
      }`}
    >
      <div className={`w-full ${maxWidthClass} mx-auto space-y-2`}>
        {/* Row 1: Brand/Rank — Lucky Wheel — Settings */}
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 shrink-0 shadow-xs ${
                christmasActive
                  ? 'bg-gradient-to-tr from-rose-600 to-amber-500 text-white'
                  : 'bg-slate-900 text-white'
              }`}
            >
              <Shield
                className={`w-3.5 h-3.5 shrink-0 ${
                  christmasActive ? 'text-amber-200' : 'text-amber-400'
                }`}
              />
              <span className="text-[11px] font-black tracking-[0.06em] whitespace-nowrap">
                {christmasActive ? 'STARK 🎄' : 'STARK'}
              </span>
            </div>

            <div
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-black border min-w-0 ${
                christmasActive
                  ? 'bg-white/10 border-white/15 text-amber-100'
                  : 'bg-slate-100/90 border-slate-200/90 text-slate-800'
              }`}
              title={`الدوري: ${currentLeague.name}`}
            >
              <span className="shrink-0">{currentLeague.badge}</span>
              <span className="font-mono shrink-0 tabular-nums">Lv.{level}</span>
              <span className="text-[10.5px] font-bold opacity-80 truncate hidden min-[380px]:inline">
                {currentLeague.name}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Lucky Wheel Trigger */}
            <button
              type="button"
              onClick={onOpenWheel}
              aria-label={
                isWheelReady
                  ? 'فتح عجلة الحظ الجاهزة للتدوير'
                  : `عجلة الحظ - متاح بعد ${formatCountdownMMSS(wheelCooldownRemainingMs)}`
              }
              title={
                isWheelReady
                  ? 'عجلة الحظ جاهزة للتدوير!'
                  : `عجلة الحظ متاحة بعد ${formatCountdownMMSS(wheelCooldownRemainingMs)}`
              }
              className={`relative h-9 px-3 rounded-xl border flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer shrink-0 ${
                isWheelReady
                  ? 'bg-slate-900 hover:bg-slate-800 border-slate-900 text-amber-300 font-black shadow-sm'
                  : christmasActive
                    ? 'bg-white/10 hover:bg-white/15 border-white/15 text-white font-bold'
                    : 'bg-slate-100 hover:bg-slate-200/80 border-slate-200 text-slate-700 font-bold'
              }`}
            >
              <MiniWheelGlyph spinning={isWheelReady} />
              {isWheelReady ? (
                <span className="text-[11.5px] font-black whitespace-nowrap">العجلة</span>
              ) : (
                <span className="text-[11px] font-mono font-black tabular-nums whitespace-nowrap">
                  {formatCountdownMMSS(wheelCooldownRemainingMs)}
                </span>
              )}
              {wheelBoostMultiplier > 1 && (
                <span className="text-[9.5px] font-black bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded-md leading-none">
                  ×{wheelBoostMultiplier}
                </span>
              )}
            </button>

            {/* Settings Trigger */}
            <button
              type="button"
              onClick={onOpenSettings}
              className={`relative w-9 h-9 flex items-center justify-center rounded-xl border active:scale-95 transition cursor-pointer shrink-0 ${
                christmasActive
                  ? 'bg-white/10 hover:bg-white/15 border-white/15 text-white'
                  : 'bg-slate-100 hover:bg-slate-200/80 border-slate-200 text-slate-700'
              }`}
              aria-label="الإعدادات"
              title="الإعدادات وSTARK ID"
            >
              <Settings className="w-4.5 h-4.5" />
              {!isSignedIn && (
                <span className="w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white absolute top-1.5 right-1.5" />
              )}
            </button>
          </div>
        </div>

        {/* Row 2: Crisp Studio Balance Cards */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onNavigateToExchange}
            className={`min-h-[40px] flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl border transition cursor-pointer active:scale-[0.985] ${
              christmasActive
                ? 'bg-white/10 hover:bg-white/15 border-white/15 text-white'
                : 'bg-slate-50 hover:bg-amber-50/60 border-slate-200/90 hover:border-amber-300/80'
            }`}
            title="فتح صفحة تحويل النقاط"
          >
            <span
              className={`flex items-center gap-1.5 text-[11px] font-bold shrink-0 ${
                christmasActive ? 'text-amber-200' : 'text-slate-500'
              }`}
            >
              <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>النقاط</span>
            </span>
            <span
              className={`text-[14px] font-black font-mono truncate tabular-nums ${
                christmasActive ? 'text-white' : 'text-slate-900'
              }`}
            >
              {Math.floor(points).toLocaleString()}
            </span>
          </button>

          <button
            type="button"
            onClick={onNavigateToExchange}
            className={`min-h-[40px] flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl border transition cursor-pointer active:scale-[0.985] ${
              christmasActive
                ? 'bg-emerald-950/60 hover:bg-emerald-900/70 border-emerald-400/30 text-emerald-100'
                : 'bg-emerald-50/65 hover:bg-emerald-50 border-emerald-200/90 hover:border-emerald-300'
            }`}
            title="التحويل إلى دولارات"
          >
            <span
              className={`flex items-center gap-1 text-[11px] font-bold shrink-0 ${
                christmasActive ? 'text-emerald-200' : 'text-emerald-700'
              }`}
            >
              <DollarSign className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>الكاش</span>
            </span>
            <span
              className={`text-[14px] font-black font-mono truncate tabular-nums ${
                christmasActive ? 'text-emerald-300' : 'text-emerald-700'
              }`}
            >
              ${cash.toLocaleString()}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
