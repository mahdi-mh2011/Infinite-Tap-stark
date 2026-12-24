import React from 'react';
import { Home, Egg, Award, Trophy, Store, Coins } from 'lucide-react';

export type AppTab = 'home' | 'exchange' | 'shop' | 'sell' | 'pets' | 'rank' | 'store';

interface NavbarProps {
  activeTab: AppTab;
  onChangeTab: (tab: AppTab) => void;
  pendingGiftsCount?: number;
  christmasActive?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onChangeTab,
  pendingGiftsCount = 0,
  christmasActive = false,
}) => {
  const navItems: {
    id: 'home' | 'exchange' | 'market' | 'pets' | 'rank' | 'store';
    targetTab: AppTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    isActive: boolean;
    isGameStore?: boolean;
    isExchange?: boolean;
    showGiftDot?: boolean;
  }[] = [
    {
      id: 'home',
      targetTab: 'home',
      label: 'اللعب',
      icon: Home,
      isActive: activeTab === 'home',
    },
    {
      id: 'exchange',
      targetTab: 'exchange',
      label: 'تحويل $',
      icon: Coins,
      isActive: activeTab === 'exchange',
      isExchange: true,
    },
    {
      id: 'market',
      targetTab: activeTab === 'sell' ? 'sell' : 'shop',
      label: 'البيض',
      icon: Egg,
      isActive: activeTab === 'shop' || activeTab === 'sell',
    },
    {
      id: 'pets',
      targetTab: 'pets',
      label: 'Pets',
      icon: Award,
      isActive: activeTab === 'pets',
    },
    {
      id: 'rank',
      targetTab: 'rank',
      label: 'الترتيب',
      icon: Trophy,
      isActive: activeTab === 'rank',
      showGiftDot: pendingGiftsCount > 0,
    },
    {
      id: 'store',
      targetTab: 'store',
      label: 'متجر ★',
      icon: Store,
      isActive: activeTab === 'store',
      isGameStore: true,
    },
  ];

  return (
    <nav
      className={`shrink-0 z-30 w-full backdrop-blur-lg border-t-2 px-1 pt-1.5 pb-[max(0.55rem,env(safe-area-inset-bottom))] ${
        christmasActive
          ? 'bg-gradient-to-r from-red-950/95 via-rose-900/95 to-emerald-950/95 border-amber-400/80 shadow-[0_-4px_16px_rgba(185,28,28,0.28)]'
          : 'bg-[#FFFBEB]/95 border-amber-300/80 shadow-[0_-4px_16px_rgba(245,158,11,0.16)]'
      }`}
    >
      <div className="grid grid-cols-6 gap-0.5 sm:gap-1">
        {navItems.map((item) => {
          const Icon = item.icon;

          if (item.isGameStore) {
            return (
              <button
                type="button"
                key={item.id}
                onClick={() => onChangeTab(item.targetTab)}
                className={`flex flex-col items-center justify-center py-1.5 px-0.5 rounded-xl sm:rounded-2xl transition-all cursor-pointer active:scale-95 min-h-[50px] ${
                  item.isActive
                    ? 'text-amber-200 bg-gradient-to-t from-emerald-900 to-teal-700 border-2 border-amber-400 shadow-sm font-black'
                    : christmasActive
                      ? 'text-emerald-100 bg-emerald-900/80 hover:bg-emerald-800/90 border-2 border-emerald-400/70 font-black'
                      : 'text-emerald-900 bg-emerald-100/90 hover:bg-emerald-200/80 border-2 border-emerald-400/80 font-black'
                }`}
              >
                <Icon
                  className={`w-4 h-4 mb-0.5 shrink-0 ${
                    item.isActive
                      ? 'text-amber-300'
                      : christmasActive
                        ? 'text-emerald-300'
                        : 'text-emerald-700'
                  }`}
                />
                <span className="text-[9.5px] sm:text-[10px] leading-none whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          }

          if (item.isExchange) {
            return (
              <button
                type="button"
                key={item.id}
                onClick={() => onChangeTab(item.targetTab)}
                className={`relative flex flex-col items-center justify-center py-1.5 px-0.5 rounded-xl sm:rounded-2xl transition-all cursor-pointer active:scale-95 min-h-[50px] ${
                  item.isActive
                    ? 'text-emerald-950 bg-gradient-to-t from-emerald-300 to-teal-200 border-2 border-emerald-500 shadow-md font-black scale-[1.02]'
                    : christmasActive
                      ? 'text-emerald-200 bg-emerald-950/70 hover:bg-emerald-900/80 border-2 border-emerald-500/70 font-black'
                      : 'text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border-2 border-emerald-300 font-black'
                }`}
              >
                <Icon
                  className={`w-4 h-4 mb-0.5 shrink-0 ${
                    item.isActive
                      ? 'text-emerald-900'
                      : christmasActive
                        ? 'text-emerald-300'
                        : 'text-emerald-600'
                  }`}
                />
                <span className="text-[9.5px] sm:text-[10px] leading-none whitespace-nowrap font-black">
                  {item.label}
                </span>
              </button>
            );
          }

          return (
            <button
              type="button"
              key={item.id}
              onClick={() => onChangeTab(item.targetTab)}
              className={`relative flex flex-col items-center justify-center py-1.5 px-0.5 rounded-xl sm:rounded-2xl transition-all cursor-pointer active:scale-95 min-h-[50px] ${
                item.isActive
                  ? christmasActive
                    ? 'text-red-950 bg-gradient-to-t from-amber-300 to-yellow-200 border-2 border-amber-400 shadow-sm font-black'
                    : 'text-amber-900 bg-gradient-to-t from-amber-200 to-amber-100 border-2 border-amber-400 shadow-sm font-black'
                  : christmasActive
                    ? 'text-rose-100/90 hover:text-white hover:bg-white/10 border-2 border-transparent font-bold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-amber-50/60 border-2 border-transparent font-bold'
              }`}
            >
              {item.showGiftDot && (
                <span className="absolute top-1 left-1.5 w-2.5 h-2.5 rounded-full bg-rose-500 border border-white" />
              )}
              <Icon
                className={`w-4 h-4 mb-0.5 shrink-0 ${
                  item.isActive ? (christmasActive ? 'text-red-700' : 'text-amber-600') : ''
                }`}
              />
              <span className="text-[9.5px] sm:text-[10px] leading-none whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
