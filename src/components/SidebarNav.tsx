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
      label: 'الصناديق',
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
      label: 'المتجر',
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
          ? 'نسخة التابلت'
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
      className={`flex w-[236px] xl:w-[252px] shrink-0 flex-col justify-between border-l p-3.5 select-none ${
        christmasActive
          ? 'bg-slate-950 border-white/15 text-white'
          : 'bg-white border-slate-200/90 text-slate-900'
      }`}
    >
      <div className="space-y-4 min-h-0 flex-1 flex flex-col">
        {/* Refined Studio Brand Header */}
        <div
          className={`rounded-2xl p-3 flex items-center gap-3 shrink-0 ${
            christmasActive
              ? 'bg-gradient-to-r from-rose-700 to-emerald-800 text-white'
              : 'bg-slate-900 text-white shadow-sm'
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5 text-amber-400" />
          </div>
          <div className="min-w-0">
            <div className="text-[15px] font-black leading-tight tracking-tight truncate">
              Infinite Tap
            </div>
            <div className="text-[10.5px] font-bold text-slate-300 leading-tight truncate mt-0.5">
              STARK · v2.1
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1 flex-1 mobile-scroll pl-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.isActive;

            let styleClass = '';
            if (isActive) {
              styleClass =
                item.tone === 'store'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : item.tone === 'exchange'
                    ? 'bg-emerald-50 text-emerald-900 border border-emerald-200/80'
                    : christmasActive
                      ? 'bg-amber-400 text-slate-950 shadow-sm'
                      : 'bg-slate-900 text-white shadow-sm';
            } else {
              styleClass = christmasActive
                ? 'text-slate-300 hover:bg-white/10 hover:text-white'
                : item.tone === 'exchange' || item.tone === 'store'
                  ? 'text-emerald-800 hover:bg-emerald-50/70'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900';
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.targetTab)}
                className={`relative w-full min-h-[48px] flex items-center gap-3 px-3 py-2 rounded-xl border border-transparent text-right transition cursor-pointer active:scale-[0.985] ${styleClass}`}
              >
                {item.showGiftDot && (
                  <span className="absolute top-2.5 left-2.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-bold leading-tight truncate">{item.label}</div>
                  <div
                    className={`text-[10.5px] font-medium truncate mt-0.5 ${
                      isActive ? 'opacity-75' : christmasActive ? 'text-slate-400' : 'text-slate-400'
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

      {/* Subtle Device Edition Footer */}
      <div
        className={`pt-3 border-t shrink-0 ${
          christmasActive ? 'border-white/10' : 'border-slate-100'
        }`}
      >
        <div
          className={`w-full rounded-xl px-3 py-2 text-[10.5px] font-bold flex items-center justify-center gap-1.5 ${
            christmasActive
              ? 'bg-white/5 text-slate-300'
              : 'bg-slate-50 text-slate-500 border border-slate-200/70'
          }`}
        >
          <EditionIcon className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">STARK · {editionBadgeLabel}</span>
        </div>
      </div>
    </aside>
  );
};
