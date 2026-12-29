import React from 'react';
import { Home, Package, Award, Trophy, Store, Coins, Users } from 'lucide-react';

export type AppTab = 'home' | 'exchange' | 'shop' | 'pets' | 'friends' | 'rank' | 'store';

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
    id: 'home' | 'exchange' | 'market' | 'pets' | 'friends' | 'rank' | 'store';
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
      label: 'تحويل',
      icon: Coins,
      isActive: activeTab === 'exchange',
      isExchange: true,
    },
    {
      id: 'market',
      targetTab: 'shop',
      label: 'الصناديق',
      icon: Package,
      isActive: activeTab === 'shop',
    },
    {
      id: 'pets',
      targetTab: 'pets',
      label: 'Pets',
      icon: Award,
      isActive: activeTab === 'pets',
    },
    {
      id: 'friends',
      targetTab: 'friends',
      label: 'أصدقاء',
      icon: Users,
      isActive: activeTab === 'friends',
      showGiftDot: pendingGiftsCount > 0,
    },
    {
      id: 'rank',
      targetTab: 'rank',
      label: 'الترتيب',
      icon: Trophy,
      isActive: activeTab === 'rank',
    },
    {
      id: 'store',
      targetTab: 'store',
      label: 'المتجر',
      icon: Store,
      isActive: activeTab === 'store',
      isGameStore: true,
    },
  ];

  return (
    <nav
      className={`shrink-0 z-30 w-full backdrop-blur-lg border-t-2 px-1.5 pt-1.5 pb-[max(0.6rem,env(safe-area-inset-bottom))] ${
        christmasActive
          ? 'bg-gradient-to-r from-red-950/95 via-rose-900/95 to-emerald-950/95 border-amber-400/80 shadow-[0_-4px_16px_rgba(185,28,28,0.28)]'
          : 'bg-[#FFFBEB]/95 border-amber-300/80 shadow-[0_-4px_18px_rgba(245,158,11,0.14)]'
      }`}
    >
      <div className="grid grid-cols-7 gap-0.5 max-w-[780px] mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;

          if (item.isGameStore) {
            return (
              <button
                type="button"
                key={item.id}
                onClick={() => onChangeTab(item.targetTab)}
                className={`flex flex-col items-center justify-center gap-1 py-2 px-0.5 rounded-2xl transition-all cursor-pointer active:scale-95 min-h-[58px] ${
                  item.isActive
                    ? 'text-amber-200 bg-gradient-to-t from-emerald-900 to-teal-700 shadow-sm font-black'
                    : christmasActive
                      ? 'text-emerald-200 hover:bg-white/10 font-bold'
                      : 'text-emerald-800 hover:bg-emerald-50 font-bold'
                }`}
              >
                <Icon
                  className={`w-5 h-5 shrink-0 ${
                    item.isActive
                      ? 'text-amber-300'
                      : christmasActive
                        ? 'text-emerald-300'
                        : 'text-emerald-600'
                  }`}
                />
                <span className="text-[10.5px] sm:text-xs leading-none whitespace-nowrap">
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
                className={`relative flex flex-col items-center justify-center gap-1 py-2 px-0.5 rounded-2xl transition-all cursor-pointer active:scale-95 min-h-[58px] ${
                  item.isActive
                    ? 'text-emerald-950 bg-gradient-to-t from-emerald-300 to-teal-200 shadow-sm font-black'
                    : christmasActive
                      ? 'text-emerald-200 hover:bg-white/10 font-bold'
                      : 'text-emerald-800 hover:bg-emerald-50 font-bold'
                }`}
              >
                <Icon
                  className={`w-5 h-5 shrink-0 ${
                    item.isActive
                      ? 'text-emerald-900'
                      : christmasActive
                        ? 'text-emerald-300'
                        : 'text-emerald-600'
                  }`}
                />
                <span className="text-[10.5px] sm:text-xs leading-none whitespace-nowrap">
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
              className={`relative flex flex-col items-center justify-center gap-1 py-2 px-0.5 rounded-2xl transition-all cursor-pointer active:scale-95 min-h-[58px] ${
                item.isActive
                  ? christmasActive
                    ? 'text-red-950 bg-gradient-to-t from-amber-300 to-yellow-200 shadow-sm font-black'
                    : 'text-amber-950 bg-gradient-to-t from-amber-200 to-amber-100 shadow-sm font-black'
                  : christmasActive
                    ? 'text-rose-100/90 hover:text-white hover:bg-white/10 font-bold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-amber-50 font-bold'
              }`}
            >
              {item.showGiftDot && (
                <span className="absolute top-1.5 left-2 w-2.5 h-2.5 rounded-full bg-rose-500 border-2 border-white" />
              )}
              <Icon
                className={`w-5 h-5 shrink-0 ${
                  item.isActive ? (christmasActive ? 'text-red-700' : 'text-amber-600') : ''
                }`}
              />
              <span className="text-[9.5px] sm:text-[11px] leading-none whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
