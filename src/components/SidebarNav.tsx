import React from 'react';
import {
  Home,
  Package,
  Award,
  Trophy,
  Store,
  Coins,
  Users,
  Shield,
  Monitor,
  Laptop,
  Tablet,
  Smartphone,
} from 'lucide-react';
import type { AppTab } from './Navbar';
import type { DeviceEditionId } from '../utils/deviceEdition';

interface SidebarNavProps {
  activeTab: AppTab;
  onChangeTab: (tab: AppTab) => void;
  pendingGiftsCount?: number;
  christmasActive?: boolean;
  editionId: DeviceEditionId;
}

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeTab,
  onChangeTab,
  pendingGiftsCount = 0,
  christmasActive = false,
  editionId,
}) => {
  const navItems: {
    id: string;
    targetTab: AppTab;
    label: string;
    sub: string;
    icon: React.ComponentType<{ className?: string }>;
    isActive: boolean;
    tone?: 'default' | 'exchange' | 'store';
    showGiftDot?: boolean;
  }[] = [
    {
      id: 'home',
      targetTab: 'home',
      label: 'اللعب',
      sub: 'التكبيس الرئيسي',
      icon: Home,
      isActive: activeTab === 'home',
    },
    {
      id: 'exchange',
      targetTab: 'exchange',
      label: 'تحويل $',
      sub: '100 نقطة = $1',
      icon: Coins,
      isActive: activeTab === 'exchange',
      tone: 'exchange',
    },
    {
      id: 'shop',
      targetTab: 'shop',
      label: 'متجر الصناديق',
      sub: 'فتح الصناديق',
      icon: Package,
      isActive: activeTab === 'shop',
    },
    {
      id: 'pets',
      targetTab: 'pets',
      label: 'Pets والدمج',
      sub: 'تجهيز وتطوير ×3',
      icon: Award,
      isActive: activeTab === 'pets',
    },
    {
      id: 'friends',
      targetTab: 'friends',
      label: 'الأصدقاء والتحويل',
      sub: 'تحويل كاش وبتات',
      icon: Users,
      isActive: activeTab === 'friends',
      showGiftDot: pendingGiftsCount > 0,
    },
    {
      id: 'rank',
      targetTab: 'rank',
      label: 'الترتيب والمهام',
      sub: 'الدوريات والجوائز',
      icon: Trophy,
      isActive: activeTab === 'rank',
    },
    {
      id: 'store',
      targetTab: 'store',
      label: 'متجر ★',
      sub: 'عروض خاصة',
      icon: Store,
      isActive: activeTab === 'store',
      tone: 'store',
    },
  ];

  const editionBadgeLabel =
    editionId === 'desktop'
      ? 'نسخة الكمبيوتر'
      : editionId === 'chromebook'
        ? 'نسخة كروم بوك'
        : editionId === 'tablet'
          ? 'نسخة الآيباد / التابلت'
          : editionId === 'foldable'
            ? 'نسخة القابل للطي'
            : editionId === 'phone'
              ? 'نسخة الهاتف'
              : 'نسخة اللابتوب';

  const EditionIcon =
    editionId === 'desktop'
      ? Monitor
      : editionId === 'tablet'
        ? Tablet
        : editionId === 'phone' || editionId === 'foldable'
          ? Smartphone
          : Laptop;

  return (
    <aside
      className={`flex w-[228px] xl:w-[248px] shrink-0 flex-col justify-between border-l-2 p-3 select-none ${
        christmasActive
          ? 'bg-gradient-to-b from-red-950 via-rose-950 to-emerald-950 border-amber-400/70 text-white'
          : 'bg-[#FFFBEB] border-amber-300/80 text-slate-900'
      }`}
    >
      <div className="space-y-3 min-h-0 flex-1 flex flex-col">
        {/* Brand Block */}
        <div
          className={`rounded-2xl p-3 border-2 flex items-center gap-2.5 shadow-sm shrink-0 ${
            christmasActive
              ? 'bg-gradient-to-r from-red-700 to-emerald-800 border-amber-300/80 text-white'
              : 'bg-gradient-to-r from-amber-400 to-yellow-300 border-amber-500 text-slate-950'
          }`}
        >
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
              christmasActive
                ? 'bg-black/20 border-amber-200/70'
                : 'bg-white/60 border-amber-600/30'
            }`}
          >
            <Shield className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-black leading-tight truncate">Infinite Tap</div>
            <div
              className={`text-[10px] font-black leading-tight truncate ${
                christmasActive ? 'text-amber-200' : 'text-amber-950/80'
              }`}
            >
              STARK · {editionBadgeLabel}
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1.5 flex-1 mobile-scroll pl-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.isActive;

            let styleClass = '';
            if (item.tone === 'store') {
              styleClass = isActive
                ? 'bg-gradient-to-l from-emerald-800 to-teal-700 text-amber-200 border-amber-400 shadow-sm'
                : christmasActive
                  ? 'bg-emerald-900/70 hover:bg-emerald-800/90 text-emerald-100 border-emerald-500/60'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border-emerald-300';
            } else if (item.tone === 'exchange') {
              styleClass = isActive
                ? 'bg-gradient-to-l from-emerald-400 to-teal-300 text-emerald-950 border-emerald-600 shadow-sm'
                : christmasActive
                  ? 'bg-emerald-950/80 hover:bg-emerald-900 text-emerald-200 border-emerald-500/50'
                  : 'bg-emerald-50/80 hover:bg-emerald-100 text-emerald-900 border-emerald-300/80';
            } else {
              styleClass = isActive
                ? christmasActive
                  ? 'bg-gradient-to-l from-amber-300 to-yellow-200 text-red-950 border-amber-400 shadow-sm'
                  : 'bg-gradient-to-l from-amber-200 to-amber-100 text-amber-950 border-amber-400 shadow-sm'
                : christmasActive
                  ? 'bg-white/5 hover:bg-white/10 text-rose-50 border-transparent'
                  : 'bg-transparent hover:bg-amber-100/70 text-slate-800 border-transparent';
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.targetTab)}
                className={`relative w-full min-h-[50px] flex items-center gap-3 px-3 py-2.5 rounded-2xl border-2 text-right transition cursor-pointer active:scale-[0.98] ${styleClass}`}
              >
                {item.showGiftDot && (
                  <span className="absolute top-2 left-2.5 w-2.5 h-2.5 rounded-full bg-rose-500 border-2 border-white" />
                )}
                <Icon className="w-5 h-5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-black leading-tight truncate">{item.label}</div>
                  <div
                    className={`text-[10.5px] font-bold truncate ${
                      isActive
                        ? 'opacity-80'
                        : christmasActive
                          ? 'text-rose-200/75'
                          : 'text-slate-500'
                    }`}
                  >
                    {item.sub}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Read-only Auto-Detected Device & STARK Brand Badge */}
      <div className="pt-2.5 border-t border-amber-300/40 shrink-0">
        <div
          className={`w-full rounded-xl px-2.5 py-2 border text-[10.5px] font-black flex items-center justify-center gap-1.5 ${
            christmasActive
              ? 'bg-black/25 border-amber-300/35 text-amber-100'
              : 'bg-amber-100/80 border-amber-300 text-amber-950'
          }`}
        >
          <EditionIcon className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">STARK · {editionBadgeLabel}</span>
        </div>
      </div>
    </aside>
  );
};
