import React from 'react';
import { Home, ArrowLeftRight, Egg, Award, Trophy, Store } from 'lucide-react';

export type AppTab = 'home' | 'exchange' | 'shop' | 'pets' | 'rank' | 'store';

interface NavbarProps {
  activeTab: AppTab;
  onChangeTab: (tab: AppTab) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, onChangeTab }) => {
  const tabs: {
    id: AppTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    isGameStore?: boolean;
  }[] = [
    { id: 'home', label: 'اللعب', icon: Home },
    { id: 'exchange', label: 'تحويل', icon: ArrowLeftRight },
    { id: 'shop', label: 'البيض', icon: Egg },
    { id: 'pets', label: 'Pets', icon: Award },
    { id: 'rank', label: 'الترتيب', icon: Trophy },
    { id: 'store', label: 'متجر ★', icon: Store, isGameStore: true },
  ];

  return (
    <nav className="shrink-0 z-30 w-full bg-[#FFFBEB]/95 backdrop-blur-lg border-t-2 border-amber-300/80 px-1 pt-1.5 pb-[max(0.55rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(245,158,11,0.16)]">
      <div className="grid grid-cols-6 gap-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          if (tab.isGameStore) {
            return (
              <button
                type="button"
                key={tab.id}
                onClick={() => onChangeTab(tab.id)}
                className={`flex flex-col items-center justify-center py-2 px-0.5 rounded-2xl transition-all cursor-pointer active:scale-95 min-h-[54px] ${
                  isActive
                    ? 'text-amber-200 bg-gradient-to-t from-emerald-900 to-teal-700 border-2 border-amber-400 shadow-sm font-black'
                    : 'text-emerald-900 bg-emerald-100/90 hover:bg-emerald-200/80 border-2 border-emerald-400/80 font-black'
                }`}
              >
                <Icon className={`w-[18px] h-[18px] mb-1 shrink-0 ${isActive ? 'text-amber-300' : 'text-emerald-700'}`} />
                <span className="text-[10px] leading-none whitespace-nowrap">
                  {tab.label}
                </span>
              </button>
            );
          }

          return (
            <button
              type="button"
              key={tab.id}
              onClick={() => onChangeTab(tab.id)}
              className={`flex flex-col items-center justify-center py-2 px-0.5 rounded-2xl transition-all cursor-pointer active:scale-95 min-h-[54px] ${
                isActive
                  ? 'text-amber-900 bg-gradient-to-t from-amber-200 to-amber-100 border-2 border-amber-400 shadow-sm font-black'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-amber-50/60 border-2 border-transparent font-bold'
              }`}
            >
              <Icon className={`w-[18px] h-[18px] mb-1 shrink-0 ${isActive ? 'text-amber-600' : ''}`} />
              <span className="text-[10px] leading-none whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
