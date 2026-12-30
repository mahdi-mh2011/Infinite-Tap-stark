import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Check,
  ChevronLeft,
  Clock,
  Copy,
  Crown,
  Download,
  Eye,
  EyeOff,
  Headphones,
  Info,
  Laptop,
  Lock,
  Monitor,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  Smartphone,
  Sparkles,
  Tablet,
  Volume2,
  Vibrate,
  X,
  Zap,
  Gauge,
} from 'lucide-react';
import { PlayerStats } from '../types';
import { LevelInfo } from '../utils/level';
import { DEVICE_EDITION_SPECS, DeviceEditionId } from '../utils/deviceEdition';
import {
  INFINITY_TAB_ONE_NAME,
  getAutoTapSubscriptionInfo,
  getInfinityTabOneStatus,
} from '../utils/subscription';
import { SubscriptionStatusCard } from './SubscriptionStatusCard';
import { MagicAiSupportModal } from './MagicAiSupportModal';
import { AboutGameModal } from './AboutGameModal';
import { GAME_VERSION } from './VersionWelcomeModal';
import { soundManager } from '../utils/audio';
import { QuickAccountSwitcher } from './QuickAccountSwitcher';
import { SavedAccountEntry } from '../utils/savedAccounts';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState: PlayerStats;
  levelInfo: LevelInfo;
  onUpdateSettings: (newSettings: PlayerStats['settings']) => void;
  onManualSave: () => void;
  onImportSave: (savedJson: string) => boolean;
  onResetProgress: () => void;
  soundEnabled: boolean;
  isSignedIn?: boolean;
  accountUid?: string | null;
  accountStarkId?: string | null;
  accountPrivateStarkId?: string | null;
  accountEmail?: string | null;
  accountName?: string | null;
  syncStatus?: 'idle' | 'saving' | 'saved' | 'error' | 'unverified';
  lastSavedText?: string | null;
  autoTapRunning?: boolean;
  isOwnerAccount?: boolean;
  christmasActive?: boolean;
  activeDeviceEdition?: DeviceEditionId;
  onOpenAccount?: () => void;
  onGoToStore?: () => void;
  onRefreshGame?: () => Promise<void> | void;
  savedAccounts?: SavedAccountEntry[];
  onRemoveSavedAccount?: (uid: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  gameState,
  levelInfo,
  onUpdateSettings,
  onManualSave,
  onImportSave,
  onResetProgress,
  soundEnabled,
  isSignedIn = false,
  accountUid = null,
  accountStarkId = null,
  accountPrivateStarkId = null,
  accountEmail = null,
  accountName = null,
  syncStatus = 'idle',
  lastSavedText = null,
  autoTapRunning = false,
  isOwnerAccount = false,
  activeDeviceEdition = 'phone',
  onOpenAccount,
  onGoToStore,
  onRefreshGame,
  savedAccounts = [],
  onRemoveSavedAccount,
}) => {
  const [showStats, setShowStats] = useState(false);
  const [showSubscription, setShowSubscription] = useState(false);
  const [showSupport, setShowSupport] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showExportImport, setShowExportImport] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [importCode, setImportCode] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [revealPrivateId, setRevealPrivateId] = useState(false);
  const [copiedPrivateId, setCopiedPrivateId] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const hasTimedAutoTap = Boolean(gameState.autoTapEnabled && gameState.autoTapExpiresAt);
    const hasTimedInfinity = Boolean(
      gameState.infinityTabOneEnabled && gameState.infinityTabOneExpiresAt
    );
    if (!isOpen || (!hasTimedAutoTap && !hasTimedInfinity)) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [
    isOpen,
    gameState.autoTapEnabled,
    gameState.autoTapExpiresAt,
    gameState.infinityTabOneEnabled,
    gameState.infinityTabOneExpiresAt,
  ]);

  if (!isOpen) return null;

  const autoTapSubInfo = getAutoTapSubscriptionInfo(
    gameState.autoTapEnabled,
    gameState.autoTapExpiresAt,
    nowMs
  );
  const infinityInfo = getInfinityTabOneStatus(
    gameState.infinityTabOneEnabled,
    gameState.infinityTabOneExpiresAt,
    nowMs
  );
  const subInfo =
    infinityInfo.isActive || infinityInfo.status === 'expired' ? infinityInfo : autoTapSubInfo;

  const cashSpent = Math.round((gameState.stats.cashSpent ?? 0) * 100) / 100;

  const handleToggle = (key: keyof PlayerStats['settings']) => {
    soundManager.playClick(soundEnabled);
    onUpdateSettings({
      ...gameState.settings,
      [key]: !gameState.settings[key],
    });
  };

  const handleManualSaveClick = () => {
    onManualSave();
    soundManager.playClick(soundEnabled);
    setSaveToast(
      isSignedIn ? 'تم الحفظ في حساب STARK ID بنجاح ✓' : 'تم الحفظ محلياً بنجاح ✓'
    );
    window.setTimeout(() => setSaveToast(null), 2400);
  };

  const handleExport = () => {
    const code = btoa(JSON.stringify(gameState));
    void navigator.clipboard.writeText(code);
    setSaveToast('تم نسخ كود النسخة الاحتياطية ✓');
    window.setTimeout(() => setSaveToast(null), 2400);
  };

  const handleImport = () => {
    try {
      const success = onImportSave(importCode.trim());
      if (success) {
        setSaveToast('تم استيراد البيانات بنجاح ✓');
        window.setTimeout(() => {
          setSaveToast(null);
          setShowExportImport(false);
        }, 1800);
      } else {
        setSaveToast('كود غير صالح.');
        window.setTimeout(() => setSaveToast(null), 2000);
      }
    } catch {
      setSaveToast('خطأ في قراءة الكود.');
      window.setTimeout(() => setSaveToast(null), 2000);
    }
  };

  const activeEditionSpec = DEVICE_EDITION_SPECS[activeDeviceEdition];
  const ActiveEditionIcon =
    activeDeviceEdition === 'phone' || activeDeviceEdition === 'foldable'
      ? Smartphone
      : activeDeviceEdition === 'tablet'
        ? Tablet
        : activeDeviceEdition === 'desktop'
          ? Monitor
          : Laptop;

  const prefRows: {
    key: keyof PlayerStats['settings'];
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeBg: string;
  }[] = [
    {
      key: 'soundEnabled',
      label: 'صوت التكبيس والنقر',
      desc: 'تشغيل صوت النقر فقط',
      icon: Volume2,
      badgeBg: 'bg-sky-500',
    },
    {
      key: 'hapticEnabled',
      label: 'الاهتزاز اللمسي',
      desc: 'استجابة خفيفة عند التكبيس',
      icon: Vibrate,
      badgeBg: 'bg-indigo-500',
    },
    {
      key: 'floatingNumbersEnabled',
      label: 'الأرقام الطائرة',
      desc: 'إظهار (+X) عند كل ضغطة',
      icon: Sparkles,
      badgeBg: 'bg-amber-500',
    },
    {
      key: 'highPerformanceMode',
      label: 'وضع الأداء السريع',
      desc: 'تقليل الحركة لتوفير البطارية',
      icon: Gauge,
      badgeBg: 'bg-emerald-500',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#F4F4F6] text-slate-900 rounded-t-[28px] sm:rounded-[28px] max-w-[420px] w-full max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden border-t sm:border border-slate-200/80"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pro Native App Header */}
        <div className="bg-white/95 backdrop-blur-md px-5 py-3.5 border-b border-slate-200/80 flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-base font-black text-slate-950 leading-tight">الإعدادات</h3>
            <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
              إدارة الحساب والتفضيلات والنظام
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-600 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Grouped Settings List */}
        <div className="flex-1 min-h-0 mobile-scroll px-4 py-4 space-y-5">
          {saveToast && (
            <div className="bg-emerald-600 text-white px-3.5 py-2.5 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 shadow-sm">
              <Check className="w-4 h-4 shrink-0" />
              <span>{saveToast}</span>
            </div>
          )}

          {/* Profile Banner (Apple-style Top Card) */}
          {onOpenAccount && (
            <button
              type="button"
              onClick={() => {
                soundManager.playClick(soundEnabled);
                onClose();
                onOpenAccount();
              }}
              className="w-full bg-white hover:bg-slate-50 active:scale-[0.99] rounded-2xl p-3.5 border border-slate-200/80 shadow-sm flex items-center justify-between gap-3 text-right transition cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-800 to-slate-950 text-amber-300 flex items-center justify-center shadow-sm shrink-0 border border-amber-400/50">
                  {isOwnerAccount ? <Crown className="w-6 h-6" /> : <Shield className="w-6 h-6" />}
                </div>
                <div className="min-w-0">
                    <div className="text-sm font-black text-slate-950 truncate">
                      {isSignedIn ? accountName || 'لاعب STARK' : 'حساب Infinite Tap'}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-500 truncate mt-0.5 flex items-center gap-1.5">
                      {isSignedIn ? (
                        <>
                          <span>معلومات الحساب و STARK ID</span>
                          <span>·</span>
                          <span>Lv.{levelInfo.level}</span>
                        </>
                      ) : (
                        <span>سجّل الدخول لحفظ التقدم والحصول على STARK ID</span>
                      )}
                    </div>
                  </div>
                </div>
                <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
          )}

          {/* Private 4-Digit Admin-Only STARK ID Strip */}
          {isSignedIn && accountPrivateStarkId && (
            <div className="bg-slate-900 text-white rounded-2xl px-3.5 py-2.5 border border-rose-500/40 shadow-sm flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Lock className="w-3 h-3 text-rose-400 shrink-0" />
                  <span className="text-[10.5px] font-black text-rose-300">
                    STARK ID الخاص (للإدارة فقط)
                  </span>
                </div>
                <div className="text-[11px] font-bold text-slate-300 mt-0.5 flex items-center gap-2">
                  <span className="font-mono text-sm font-black text-white tracking-widest" dir="ltr">
                    {revealPrivateId ? `#${accountPrivateStarkId}` : '#••••'}
                  </span>
                  <span className="text-[9.5px] text-rose-200/80 truncate">لا تشاركه مع أي شخص</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playClick(soundEnabled);
                    setRevealPrivateId((v) => !v);
                  }}
                  aria-label={revealPrivateId ? 'إخفاء STARK ID' : 'إظهار STARK ID'}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer transition"
                >
                  {revealPrivateId ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(accountPrivateStarkId);
                    soundManager.playClick(soundEnabled);
                    setCopiedPrivateId(true);
                    window.setTimeout(() => setCopiedPrivateId(false), 2000);
                  }}
                  aria-label="نسخ STARK ID الخاص"
                  className="px-2.5 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-[10.5px] font-black flex items-center gap-1 cursor-pointer transition"
                >
                  {copiedPrivateId ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedPrivateId ? 'تم' : 'نسخ'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Quick Account Switcher */}
          {savedAccounts.length > 0 && (
            <QuickAccountSwitcher
              savedAccounts={savedAccounts}
              activeUid={accountUid}
              soundEnabled={soundEnabled}
              onRemoveAccount={(uid) => onRemoveSavedAccount?.(uid)}
              onAddAccountEmailModal={() => {
                onClose();
                onOpenAccount?.();
              }}
              onSwitched={(name) => {
                setSaveToast(`تم التبديل إلى: ${name} ✓`);
                window.setTimeout(() => setSaveToast(null), 2400);
              }}
            />
          )}

          {/* Section 1: Preferences */}
          <div className="space-y-1.5">
            <div className="px-2 text-[11px] font-bold text-slate-500">التفضيلات</div>
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm divide-y divide-slate-100 overflow-hidden">
              {prefRows.map((item) => {
                const Icon = item.icon;
                const isOn = Boolean(gameState.settings[item.key]);
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl ${item.badgeBg} text-white flex items-center justify-center shrink-0 shadow-xs`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-slate-900 leading-tight">
                          {item.label}
                        </div>
                        <div className="text-[10.5px] font-medium text-slate-500 truncate mt-0.5">
                          {item.desc}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={isOn}
                      aria-label={item.label}
                      onClick={() => handleToggle(item.key)}
                      className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                        isOn ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                          isOn ? 'translate-x-0' : '-translate-x-5'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 2: Account & Support */}
          <div className="space-y-1.5">
            <div className="px-2 text-[11px] font-bold text-slate-500">الحساب والدعم</div>
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm divide-y divide-slate-100 overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick(soundEnabled);
                  setShowStats(true);
                }}
                className="w-full px-3.5 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-2 text-right cursor-pointer transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-violet-500 text-white flex items-center justify-center shrink-0">
                    <BarChart3 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-slate-900">إحصائياتي وتقييمي</div>
                    <div className="text-[10.5px] font-medium text-slate-500 truncate">
                      Lv.{levelInfo.level} · {levelInfo.league.badge} {levelInfo.league.name}
                    </div>
                  </div>
                </div>
                <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  soundManager.playClick(soundEnabled);
                  setShowSubscription(true);
                }}
                className="w-full px-3.5 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-2 text-right cursor-pointer transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-xl text-white flex items-center justify-center shrink-0 ${
                      subInfo.isActive
                        ? 'bg-emerald-500'
                        : subInfo.status === 'expired'
                          ? 'bg-rose-500'
                          : 'bg-slate-400'
                    }`}
                  >
                    {subInfo.isActive ? (
                      <Zap className="w-4 h-4" />
                    ) : (
                      <Clock className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-slate-900">
                      اشتراك <span dir="ltr">{INFINITY_TAB_ONE_NAME}</span>
                    </div>
                    <div className="text-[10.5px] font-medium text-slate-500 truncate">
                      {subInfo.status === 'active_timed'
                        ? `متبقي: ${subInfo.formattedShort}`
                        : subInfo.status === 'active_unlimited'
                          ? 'مفعّل (مفتوح)'
                          : subInfo.status === 'expired'
                            ? 'منتهي'
                            : 'غير مفعّل'}
                    </div>
                  </div>
                </div>
                <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  soundManager.playClick(soundEnabled);
                  setShowSupport(true);
                }}
                className="w-full px-3.5 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-2 text-right cursor-pointer transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-orange-500 text-white flex items-center justify-center shrink-0">
                    <Headphones className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-slate-900">الدعم الفني</div>
                    <div className="text-[10.5px] font-medium text-slate-500 truncate">
                      تشخيص المشاكل والتواصل مع الإدارة
                    </div>
                  </div>
                </div>
                <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            </div>
          </div>

          {/* Section 3: Data & Backup */}
          <div className="space-y-1.5">
            <div className="px-2 text-[11px] font-bold text-slate-500">البيانات والنسخ الاحتياطي</div>
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm divide-y divide-slate-100 overflow-hidden">
              <button
                type="button"
                onClick={handleManualSaveClick}
                className="w-full px-3.5 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-2 text-right cursor-pointer transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-blue-500 text-white flex items-center justify-center shrink-0">
                    <Save className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-slate-900">حفظ التقدم الآن</div>
                    <div className="text-[10.5px] font-medium text-slate-500 truncate">
                      {isSignedIn ? 'مزامنة فورية مع السحابة' : 'حفظ محلي على الجهاز'}
                    </div>
                  </div>
                </div>
                <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  soundManager.playClick(soundEnabled);
                  setShowExportImport(true);
                }}
                className="w-full px-3.5 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-2 text-right cursor-pointer transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-teal-500 text-white flex items-center justify-center shrink-0">
                    <Download className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-slate-900">تصدير / استيراد</div>
                    <div className="text-[10.5px] font-medium text-slate-500 truncate">
                      نسخة احتياطية بالكود
                    </div>
                  </div>
                </div>
                <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                disabled={isRefreshing}
                onClick={async () => {
                  if (!onRefreshGame) {
                    window.location.reload();
                    return;
                  }
                  setIsRefreshing(true);
                  try {
                    await onRefreshGame();
                  } catch {
                    window.location.reload();
                  }
                }}
                className="w-full px-3.5 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-2 text-right cursor-pointer transition disabled:opacity-60"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-cyan-600 text-white flex items-center justify-center shrink-0">
                    <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-slate-900">تحديث التطبيق</div>
                    <div className="text-[10.5px] font-medium text-slate-500 truncate">
                      إعادة تحميل أحدث نسخة
                    </div>
                  </div>
                </div>
                <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            </div>
          </div>

          {/* Section 4: About the Game */}
          <div className="space-y-1.5">
            <div className="px-2 text-[11px] font-bold text-slate-500">حول اللعبة</div>
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm divide-y divide-slate-100 overflow-hidden">
              <div className="px-3.5 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-slate-900 text-amber-300 flex items-center justify-center shrink-0">
                    <Info className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-black text-slate-950 truncate">
                      Infinite Tap
                    </div>
                    <div
                      dir="ltr"
                      className="text-[10.5px] font-bold text-slate-500 text-right truncate"
                    >
                      Made by Stark Company
                    </div>
                  </div>
                </div>
                <span
                  dir="ltr"
                  className="text-[11px] font-mono font-black text-slate-700 bg-slate-100 px-2 py-0.5 rounded-lg shrink-0"
                >
                  v{GAME_VERSION}
                </span>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                    <ActiveEditionIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-slate-900">نوع الجهاز</div>
                    <div className="text-[10.5px] font-medium text-slate-500 truncate">
                      {activeEditionSpec?.labelAr || 'هاتف'}
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundManager.playClick(soundEnabled);
                  setShowAbout(true);
                }}
                className="w-full px-3.5 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-2 text-right cursor-pointer transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div className="text-[13px] font-bold text-slate-900">عن اللعبة ودليل اللعب</div>
                </div>
                <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            </div>
          </div>

          {/* Section 5: Danger Zone */}
          <div className="space-y-1.5">
            {!showResetConfirm ? (
              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                className="w-full bg-white hover:bg-rose-50 active:scale-[0.99] rounded-2xl border border-slate-200/80 shadow-sm px-4 py-3 text-rose-600 text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <RotateCcw className="w-4 h-4" />
                <span>إعادة ضبط بيانات اللعبة</span>
              </button>
            ) : (
              <div className="bg-rose-50 border border-rose-300 rounded-2xl p-4 text-center space-y-2.5">
                <AlertTriangle className="w-6 h-6 text-rose-600 mx-auto" />
                <h4 className="text-xs font-black text-rose-950">تأكيد إعادة الضبط؟</h4>
                <p className="text-[11px] text-rose-700 font-semibold">
                  سيتم حذف النقاط والكاش والبتات من جهازك نهائياً.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowResetConfirm(false)}
                    className="flex-1 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setShowResetConfirm(false);
                      onClose();
                    }}
                    className="flex-1 py-2 rounded-xl bg-rose-600 text-xs font-black text-white cursor-pointer"
                  >
                    حذف الكل
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Minimal App Footer */}
          <div className="text-center pt-1 pb-2 space-y-0.5">
            <div dir="ltr" className="text-[11px] font-black text-slate-500">
              Infinite Tap · v{GAME_VERSION}
            </div>
            <div dir="ltr" className="text-[10px] font-semibold text-slate-400">
              Made by Stark Company
            </div>
          </div>
        </div>

        {/* Sub-modals */}
        {showExportImport && (
          <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-sm w-full p-5 relative shadow-2xl space-y-3">
              <button
                type="button"
                onClick={() => setShowExportImport(false)}
                className="absolute top-3.5 left-3.5 w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <h4 className="text-sm font-black text-slate-900">تصدير / استيراد كود الحفظ</h4>
              <button
                type="button"
                onClick={handleExport}
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs cursor-pointer"
              >
                نسخ كود الحفظ الحالي
              </button>
              <textarea
                value={importCode}
                onChange={(e) => setImportCode(e.target.value)}
                placeholder="الصق كود الحفظ هنا..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-mono h-24 outline-none focus:border-slate-400"
              />
              <button
                type="button"
                onClick={handleImport}
                className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs cursor-pointer"
              >
                تطبيق الكود
              </button>
            </div>
          </div>
        )}

        {showStats && (
          <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-[360px] w-full p-5 relative shadow-2xl space-y-3">
              <button
                type="button"
                onClick={() => setShowStats(false)}
                className="absolute top-3.5 left-3.5 w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <h4 className="text-sm font-black text-slate-900">إحصائياتي وتقييمي</h4>
              <div
                className={`rounded-2xl p-4 border text-center ${levelInfo.league.pillBg} ${levelInfo.league.border}`}
              >
                <div className="text-3xl mb-1">{levelInfo.league.badge}</div>
                <div className={`text-sm font-black ${levelInfo.league.pillText}`}>
                  رتبة {levelInfo.league.name}
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2 text-xs">
                <div className="flex justify-between font-bold">
                  <span className="text-slate-600">المستوى</span>
                  <span className="font-mono text-slate-900">
                    Lv.{levelInfo.level} ({levelInfo.progressPercent}%)
                  </span>
                </div>
                <div className="flex justify-between font-bold">
                  <span className="text-slate-600">الكاش المصروف</span>
                  <span className="font-mono text-slate-900">${cashSpent.toLocaleString()}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowStats(false)}
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}

        {showSubscription && (
          <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-[380px] w-full p-5 relative shadow-2xl space-y-3">
              <button
                type="button"
                onClick={() => setShowSubscription(false)}
                className="absolute top-3.5 left-3.5 w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <h4 className="text-sm font-black text-slate-900">
                اشتراك <span dir="ltr">{INFINITY_TAB_ONE_NAME}</span>
              </h4>
              <SubscriptionStatusCard
                autoTapEnabled={gameState.autoTapEnabled}
                autoTapExpiresAt={gameState.autoTapExpiresAt}
                infinityTabOneEnabled={gameState.infinityTabOneEnabled}
                infinityTabOneExpiresAt={gameState.infinityTabOneExpiresAt ?? null}
                onGoToStore={
                  onGoToStore
                    ? () => {
                        setShowSubscription(false);
                        onClose();
                        onGoToStore();
                      }
                    : undefined
                }
              />
              <button
                type="button"
                onClick={() => setShowSubscription(false)}
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}

        <MagicAiSupportModal
          isOpen={showSupport}
          onClose={() => setShowSupport(false)}
          userUid={accountUid}
          userEmail={accountEmail}
          userName={accountName}
          privateStarkId={accountPrivateStarkId}
          gameStarkId={accountStarkId}
          isSignedIn={isSignedIn}
          syncStatus={syncStatus}
          lastSavedText={lastSavedText}
          autoTapRunning={autoTapRunning}
          gameState={gameState}
          levelInfo={levelInfo}
          soundEnabled={soundEnabled}
          onOpenAccount={
            onOpenAccount
              ? () => {
                  setShowSupport(false);
                  onClose();
                  onOpenAccount();
                }
              : undefined
          }
        />

        <AboutGameModal isOpen={showAbout} onClose={() => setShowAbout(false)} />
      </div>
    </div>
  );
};
