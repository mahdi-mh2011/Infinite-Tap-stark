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
    tone?: 'default' | 'exchange' | 'store';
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
      tone: 'exchange',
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
      tone: 'store',
    },
  ];

  return (
    <nav
      className={`shrink-0 z-30 w-full backdrop-blur-xl border-t px-1.5 pt-1.5 pb-[max(0.55rem,env(safe-area-inset-bottom))] ${
        christmasActive
          ? 'bg-slate-950/92 border-white/15'
          : 'bg-white/95 border-slate-200/90 shadow-[0_-4px_20px_rgba(15,23,42,0.05)]'
      }`}
    >
      <div className="grid grid-cols-7 gap-0.5 max-w-[780px] mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;

          const activeClasses =
            item.tone === 'store'
              ? 'bg-emerald-600 text-white font-black shadow-xs'
              : item.tone === 'exchange'
                ? 'bg-emerald-50 text-emerald-700 font-black'
                : christmasActive
                  ? 'bg-amber-400 text-slate-950 font-black'
                  : 'bg-slate-900 text-white font-black shadow-xs';

          const idleClasses = christmasActive
            ? 'text-slate-300 hover:text-white hover:bg-white/10 font-semibold'
            : item.tone === 'exchange' || item.tone === 'store'
              ? 'text-emerald-700 hover:bg-emerald-50/70 font-semibold'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100/80 font-semibold';

          return (
            <button
              type="button"
              key={item.id}
              onClick={() => onChangeTab(item.targetTab)}
              className={`relative flex flex-col items-center justify-center gap-1 py-2 px-0.5 rounded-xl transition-all cursor-pointer active:scale-95 min-h-[54px] ${
                item.isActive ? activeClasses : idleClasses
              }`}
            >
              {item.showGiftDot && (
                <span className="absolute top-1.5 left-2 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
              )}
              <Icon className="w-[19px] h-[19px] shrink-0" />
              <span className="text-[9.5px] sm:text-[10.5px] leading-none whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
