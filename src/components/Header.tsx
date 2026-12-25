import React from 'react';
import {
  Coins,
  DollarSign,
  MessageCircle,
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
  unreadChatCount?: number;
  onOpenChat: () => void;
  onOpenWheel: () => void;
  onOpenSettings: () => void;
  onNavigateToExchange: () => void;
}

const MiniWheelGlyph: React.FC<{ spinning?: boolean }> = ({ spinning = false }) => (
  <svg
    viewBox="0 0 24 24"
    className={`w-4.5 h-4.5 shrink-0 ${spinning ? 'animate-[spin_7s_linear_infinite]' : ''}`}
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
  unreadChatCount = 0,
  onOpenChat,
  onOpenWheel,
  onOpenSettings,
  onNavigateToExchange,
}) => {
  const currentLeague = getLeagueForLevel(level);
  const isWheelReady = wheelCooldownRemainingMs <= 0;

  return (
    <header
      className={`shrink-0 z-30 backdrop-blur-md border-b-2 px-3 sm:px-5 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2.5 shadow-sm ${
        christmasActive
          ? 'bg-gradient-to-r from-red-900/95 via-rose-800/95 to-emerald-900/95 border-amber-400/80'
          : 'bg-[#FFFBEB]/95 border-amber-300/70'
      }`}
    >
      <div className={`w-full ${maxWidthClass} mx-auto space-y-2`}>
        {/* Row 1: Brand/Rank — Lucky Wheel — Settings */}
        <div className="flex items-center justify-between gap-2.5">
          {/* Rank / Level Zone */}
          <div className="flex items-center gap-1.5 min-w-0">
            <div
              className={`px-2 py-1.5 rounded-xl shadow-sm border flex items-center gap-1 shrink-0 ${
                christmasActive
                  ? 'bg-gradient-to-tr from-red-600 to-amber-500 border-amber-200 text-white'
                  : 'bg-gradient-to-tr from-amber-500 to-yellow-400 border-yellow-200 text-slate-950'
              }`}
            >
              <Shield
                className={`w-3.5 h-3.5 shrink-0 ${
                  christmasActive ? 'fill-white text-amber-200' : 'fill-slate-950 text-amber-300'
                }`}
              />
              <span className="text-[11px] font-black tracking-wide whitespace-nowrap">
                {christmasActive ? 'STARK 🎄' : 'STARK'}
              </span>
            </div>
            <div
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-black border shadow-inner min-w-0 ${currentLeague.color}`}
              title={`الدوري: ${currentLeague.name}`}
            >
              <span className="shrink-0">{currentLeague.badge}</span>
              <span className="font-mono shrink-0">Lv.{level}</span>
              <span className="text-[10.5px] truncate hidden min-[380px]:inline">{currentLeague.name}</span>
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
              className={`relative h-10 px-3 rounded-2xl border-2 flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer shadow-sm shrink-0 ${
                isWheelReady
                  ? 'bg-slate-900 hover:bg-slate-800 border-amber-400 text-amber-300 font-black'
                  : 'bg-white hover:bg-amber-50 border-amber-300 text-amber-900 font-bold'
              }`}
            >
              <MiniWheelGlyph spinning={isWheelReady} />
              {isWheelReady ? (
                <span className="text-xs font-black whitespace-nowrap">العجلة</span>
              ) : (
                <span className="text-[11px] font-mono font-black tabular-nums whitespace-nowrap">
                  {formatCountdownMMSS(wheelCooldownRemainingMs)}
                </span>
              )}
              {wheelBoostMultiplier > 1 && (
                <span className="text-[10px] font-black bg-indigo-600 text-white px-1.5 py-0.5 rounded-md leading-none">
                  ×{wheelBoostMultiplier}
                </span>
              )}
            </button>

            {/* Global Chat Trigger — positioned right between Wheel and Settings */}
            <button
              type="button"
              onClick={onOpenChat}
              className="relative h-10 px-2.5 sm:px-3 flex items-center justify-center gap-1.5 rounded-2xl bg-sky-600 hover:bg-sky-500 active:scale-95 border-2 border-sky-700 text-white transition cursor-pointer shadow-sm shrink-0"
              aria-label="شات Infinite Tap · STARK"
              title="شات Infinite Tap · STARK"
            >
              <MessageCircle className="w-4.5 h-4.5 shrink-0" />
              <span className="text-xs font-black whitespace-nowrap hidden min-[420px]:inline">شات</span>
              {unreadChatCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 border-2 border-white text-white text-[9.5px] font-black flex items-center justify-center leading-none">
                  {unreadChatCount > 99 ? '99+' : unreadChatCount}
                </span>
              )}
            </button>

            {/* Settings Trigger */}
            <button
              type="button"
              onClick={onOpenSettings}
              className="relative w-10 h-10 flex items-center justify-center rounded-2xl bg-white hover:bg-amber-50 active:scale-95 border-2 border-amber-300 text-slate-700 transition cursor-pointer shadow-sm shrink-0"
              aria-label="الإعدادات"
              title="الإعدادات وSTARK ID"
            >
              <Settings className="w-5 h-5 text-amber-600" />
              {!isSignedIn && (
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 border-2 border-white absolute -top-0.5 -right-0.5" />
              )}
            </button>
          </div>
        </div>

        {/* Row 2: Wide, Easy-to-Read & Easy-to-Tap Balance Buttons */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onNavigateToExchange}
            className="min-h-[42px] flex items-center justify-between gap-2 bg-white hover:bg-amber-50 active:scale-[0.98] border-2 border-amber-300 px-3 py-1.5 rounded-2xl transition cursor-pointer shadow-sm"
            title="فتح صفحة تحويل النقاط"
          >
            <span className="flex items-center gap-1.5 text-xs font-bold text-amber-800 shrink-0">
              <Coins className="w-4 h-4 text-amber-500 shrink-0" />
              <span>النقاط</span>
            </span>
            <span className="text-sm font-black text-slate-900 font-mono truncate tabular-nums">
              {Math.floor(points).toLocaleString()}
            </span>
          </button>

          <button
            type="button"
            onClick={onNavigateToExchange}
            className="min-h-[42px] flex items-center justify-between gap-2 bg-white hover:bg-emerald-50 active:scale-[0.98] border-2 border-emerald-400 px-3 py-1.5 rounded-2xl transition cursor-pointer shadow-sm"
            title="التحويل إلى دولارات"
          >
            <span className="flex items-center gap-1 text-xs font-bold text-emerald-800 shrink-0">
              <DollarSign className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>الكاش</span>
            </span>
            <span className="text-sm font-black text-emerald-700 font-mono truncate tabular-nums">
              ${cash.toLocaleString()}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
