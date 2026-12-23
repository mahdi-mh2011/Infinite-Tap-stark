import React from 'react';
import { Coins, DollarSign, Settings, Shield, User, UserCheck } from 'lucide-react';
import { getLeagueForLevel } from '../utils/level';

interface HeaderProps {
  points: number;
  cash: number;
  level: number;
  isSignedIn: boolean;
  onOpenAccount: () => void;
  onOpenSettings: () => void;
  onNavigateToExchange: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  points,
  cash,
  level,
  isSignedIn,
  onOpenAccount,
  onOpenSettings,
  onNavigateToExchange,
}) => {
  const currentLeague = getLeagueForLevel(level);

  return (
    <header className="shrink-0 z-30 bg-[#FFFBEB]/95 backdrop-blur-md border-b-2 border-amber-300/70 px-2.5 pt-[max(0.45rem,env(safe-area-inset-top))] pb-2 shadow-sm">
      <div className="w-full max-w-[420px] mx-auto space-y-1.5">
        {/* Row 1: Brand + Level/League & Comfortable Thumb-Sized Action Buttons */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="bg-gradient-to-tr from-amber-500 to-yellow-400 px-2 py-1 rounded-xl shadow-sm border border-yellow-200 text-slate-950 flex items-center gap-1">
              <Shield className="w-3.5 h-3.5 fill-slate-950 text-amber-300" />
              <span className="text-[10.5px] font-black tracking-wider">STARK</span>
            </div>
            <div
              className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-black border shadow-inner ${currentLeague.color}`}
              title={`الدوري: ${currentLeague.name}`}
            >
              <span>{currentLeague.badge}</span>
              <span className="font-mono">Lv.{level}</span>
              <span className="text-[9.5px]">{currentLeague.name}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">

            {/* Account Button */}
            <button
              type="button"
              onClick={onOpenAccount}
              className={`relative w-9 h-9 flex items-center justify-center rounded-2xl active:scale-95 border-2 transition cursor-pointer shadow-sm shrink-0 ${
                isSignedIn
                  ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-400 text-emerald-700'
                  : 'bg-white hover:bg-amber-50 border-amber-300 text-slate-700'
              }`}
              aria-label={isSignedIn ? 'حسابي السحابي' : 'تسجيل الدخول'}
              title={isSignedIn ? 'حسابي السحابي' : 'تسجيل الدخول / إنشاء حساب'}
            >
              {isSignedIn ? (
                <UserCheck className="w-4.5 h-4.5 text-emerald-600" />
              ) : (
                <>
                  <User className="w-4.5 h-4.5 text-amber-600" />
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 border-2 border-white absolute -top-0.5 -right-0.5" />
                </>
              )}
            </button>

            {/* Settings Gear Button */}
            <button
              type="button"
              onClick={onOpenSettings}
              className="w-9 h-9 flex items-center justify-center rounded-2xl bg-white hover:bg-amber-50 active:scale-95 border-2 border-amber-300 text-slate-700 transition cursor-pointer shadow-sm shrink-0"
              aria-label="الإعدادات"
            >
              <Settings className="w-4.5 h-4.5 text-amber-600" />
            </button>
          </div>
        </div>

        {/* Row 2: Wide, Easy-to-Read & Easy-to-Tap Balance Pills */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onNavigateToExchange}
            className="min-h-[34px] flex items-center justify-between gap-1.5 bg-white hover:bg-amber-50 active:scale-[0.98] border-2 border-amber-300 px-2.5 py-1 rounded-2xl transition cursor-pointer shadow-sm"
            title="فتح صفحة تحويل النقاط"
          >
            <span className="flex items-center gap-1 text-[10px] font-bold text-amber-800 shrink-0">
              <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>النقاط</span>
            </span>
            <span className="text-xs font-black text-slate-900 font-mono truncate">
              {Math.floor(points).toLocaleString()}
            </span>
          </button>

          <button
            type="button"
            onClick={onNavigateToExchange}
            className="min-h-[34px] flex items-center justify-between gap-1.5 bg-white hover:bg-emerald-50 active:scale-[0.98] border-2 border-emerald-400 px-2.5 py-1 rounded-2xl transition cursor-pointer shadow-sm"
            title="التحويل إلى دولارات"
          >
            <span className="flex items-center gap-0.5 text-[10px] font-bold text-emerald-800 shrink-0">
              <DollarSign className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>الكاش</span>
            </span>
            <span className="text-xs font-black text-emerald-700 font-mono truncate">
              ${cash.toLocaleString()}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
