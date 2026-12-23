import React, { useState } from 'react';
import {
  Settings,
  X,
  Save,
  Download,
  RotateCcw,
  Check,
  AlertTriangle,
  FileText,
  BookOpen,
  Cloud,
  BarChart3,
  Star,
  DollarSign,
  Coins,
  Trophy,
  MousePointerClick,
  Egg,
  Sparkles,
  RefreshCw,
  Clock,
  Zap,
} from 'lucide-react';
import { PlayerStats } from '../types';
import { LevelInfo } from '../utils/level';
import { getAutoTapSubscriptionInfo } from '../utils/subscription';
import { SubscriptionStatusCard } from './SubscriptionStatusCard';
import { VersionsModal } from './VersionsModal';
import { AboutGameModal } from './AboutGameModal';
import { soundManager } from '../utils/audio';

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
  accountName?: string | null;
  onOpenAccount?: () => void;
  onGoToStore?: () => void;
  onRefreshGame?: () => Promise<void> | void;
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
  accountName = null,
  onOpenAccount,
  onGoToStore,
  onRefreshGame,
}) => {
  const [showStats, setShowStats] = useState(false);
  const [showSubscription, setShowSubscription] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showExportImport, setShowExportImport] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [importCode, setImportCode] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  React.useEffect(() => {
    if (!isOpen || !gameState.autoTapEnabled || !gameState.autoTapExpiresAt) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isOpen, gameState.autoTapEnabled, gameState.autoTapExpiresAt]);

  if (!isOpen) return null;

  const subInfo = getAutoTapSubscriptionInfo(
    gameState.autoTapEnabled,
    gameState.autoTapExpiresAt,
    nowMs
  );

  const cashSpent = Math.round((gameState.stats.cashSpent ?? 0) * 100) / 100;
  const pointsSpent = Math.floor(gameState.stats.pointsSpent ?? 0);

  const handleToggle = (key: keyof PlayerStats['settings']) => {
    soundManager.playClick(soundEnabled);
    onUpdateSettings({
      ...gameState.settings,
      [key]: !gameState.settings[key],
    });
  };

  const handleManualSaveClick = () => {
    onManualSave();
    soundManager.playExchange(soundEnabled);
    setSaveToast(
      isSignedIn
        ? '☁️ تم حفظ البيانات في حسابك السحابي بنجاح!'
        : '💾 تم حفظ البيانات محلياً بنجاح!'
    );
    setTimeout(() => setSaveToast(null), 2500);
  };

  const handleExport = () => {
    const code = btoa(JSON.stringify(gameState));
    navigator.clipboard.writeText(code);
    setSaveToast('📋 تم نسخ كود النسخة الاحتياطية إلى الحافظة!');
    setTimeout(() => setSaveToast(null), 2500);
  };

  const handleImport = () => {
    try {
      const success = onImportSave(importCode.trim());
      if (success) {
        setSaveToast('✅ تم استيراد البيانات بنجاح!');
        setTimeout(() => {
          setSaveToast(null);
          setShowExportImport(false);
        }, 2000);
      } else {
        setSaveToast('❌ كود غير صالح.');
        setTimeout(() => setSaveToast(null), 2000);
      }
    } catch {
      setSaveToast('❌ خطأ في فك تشفير الكود.');
      setTimeout(() => setSaveToast(null), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 overflow-y-auto">
      {/* Warm Cream-White Rounded Card with Golden Border */}
      <div className="bg-[#FEF3C7] border-4 border-amber-400 rounded-3xl max-w-[400px] w-full p-4 my-auto relative shadow-2xl max-h-[90dvh] flex flex-col">
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق الإعدادات"
          className="absolute top-3.5 left-3.5 w-8 h-8 flex items-center justify-center rounded-full bg-amber-200 hover:bg-amber-300 active:scale-95 text-amber-950 transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-2.5 mb-3 pb-2.5 border-b-2 border-amber-300 shrink-0">
          <div className="w-9 h-9 rounded-2xl bg-amber-400 border border-amber-500 text-slate-950 flex items-center justify-center shadow-sm">
            <Settings className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 leading-tight">إعدادات اللعبة</h3>
            <span className="text-[10px] text-amber-800 font-bold">Infinite Tap • STARK</span>
          </div>
        </div>

        {saveToast && (
          <div className="mb-4 bg-amber-600 text-white p-2.5 rounded-2xl text-xs text-center font-black shadow flex items-center justify-center gap-1.5 animate-bounce">
            <Check className="w-4 h-4" />
            <span>{saveToast}</span>
          </div>
        )}

        {/* Scrollable Body */}
        <div className="space-y-3 mobile-scroll flex-1 min-h-0 pl-0.5 pr-0.5 pb-1">
          {/* Cloud Account Card */}
          {onOpenAccount && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAccount();
              }}
              className={`w-full rounded-2xl p-3 border-2 flex items-center justify-between gap-2 text-right transition cursor-pointer active:scale-[0.98] shadow-sm ${
                isSignedIn
                  ? 'bg-emerald-50 border-emerald-400 hover:bg-emerald-100'
                  : 'bg-sky-50 border-sky-300 hover:bg-sky-100'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isSignedIn ? 'bg-emerald-500 text-white' : 'bg-sky-500 text-white'
                  }`}
                >
                  <Cloud className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-black text-slate-900 truncate">
                    {isSignedIn ? accountName || 'لاعب STARK' : 'تسجيل الدخول / إنشاء حساب'}
                  </div>
                  <div className={`text-[10px] font-bold ${isSignedIn ? 'text-emerald-700' : 'text-sky-700'}`}>
                    {isSignedIn ? 'حسابك محفوظ سحابياً ✓' : 'احفظ نقاطك و Pets دائماً'}
                  </div>
                </div>
              </div>
              <span className="text-[10px] font-black px-2 py-1 rounded-xl bg-white border border-slate-200 text-slate-700 shrink-0">
                {isSignedIn ? 'إدارة' : 'دخول'}
              </span>
            </button>
          )}

          {/* Player Stats & Rating Button */}
          <button
            type="button"
            onClick={() => {
              soundManager.playClick(soundEnabled);
              setShowStats(true);
            }}
            className="w-full rounded-2xl p-3 border-2 border-indigo-400 bg-gradient-to-l from-indigo-50 via-purple-50 to-amber-50 hover:brightness-95 active:scale-[0.98] flex items-center justify-between gap-2 text-right transition cursor-pointer shadow-sm"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                <BarChart3 className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black text-slate-900 truncate">
                  إحصائياتي وتقييمي
                </div>
                <div className="text-[10px] font-bold text-indigo-700 truncate">
                  Lv.{levelInfo.level} • {levelInfo.league.badge} {levelInfo.league.name} ({levelInfo.league.ratingLabel})
                </div>
              </div>
            </div>
            <span className="text-[10px] font-black px-2 py-1 rounded-xl bg-white border border-indigo-200 text-indigo-800 shrink-0">
              عرض
            </span>
          </button>

          {/* Auto-Tap Subscription Expiry Menu Button */}
          <button
            type="button"
            onClick={() => {
              soundManager.playClick(soundEnabled);
              setShowSubscription(true);
            }}
            className={`w-full rounded-2xl p-3 border-2 hover:brightness-95 active:scale-[0.98] flex items-center justify-between gap-2 text-right transition cursor-pointer shadow-sm ${
              subInfo.isActive
                ? 'bg-emerald-50 border-emerald-400'
                : subInfo.status === 'expired'
                  ? 'bg-rose-50 border-rose-400'
                  : 'bg-white border-amber-300'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${
                  subInfo.isActive
                    ? 'bg-emerald-500 text-white'
                    : subInfo.status === 'expired'
                      ? 'bg-rose-500 text-white'
                      : 'bg-slate-200 text-slate-600'
                }`}
              >
                {subInfo.isActive ? <Zap className="w-4.5 h-4.5" /> : <Clock className="w-4.5 h-4.5" />}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black text-slate-900 truncate">
                  اشتراك التكبيس التلقائي
                </div>
                <div
                  className={`text-[10px] font-bold truncate font-mono ${
                    subInfo.isActive
                      ? 'text-emerald-700'
                      : subInfo.status === 'expired'
                        ? 'text-rose-700'
                        : 'text-slate-500'
                  }`}
                >
                  {subInfo.status === 'active_timed'
                    ? `متبقي: ${subInfo.formattedShort}`
                    : subInfo.status === 'active_unlimited'
                      ? 'مفعّل (مفتوح)'
                      : subInfo.status === 'expired'
                        ? 'انتهى الاشتراك'
                        : 'غير مفعّل'}
                </div>
              </div>
            </div>
            <span className="text-[10px] font-black px-2 py-1 rounded-xl bg-white border border-slate-200 text-slate-700 shrink-0">
              عرض
            </span>
          </button>

          {/* Toggles Card */}
          <div className="bg-white border-2 border-amber-300 rounded-2xl p-4 shadow-sm space-y-3">
            <h4 className="text-xs font-black text-slate-800 mb-2">تفضيلات اللعب والتشغيل</h4>

            {[
              { key: 'soundEnabled', label: 'المؤثرات الصوتية' },
              { key: 'musicEnabled', label: 'الموسيقى الخلفية' },
              { key: 'hapticEnabled', label: 'الاهتزاز عند التكبيس' },
              { key: 'floatingNumbersEnabled', label: 'الأرقام الطائرة (+X)' },
              { key: 'highPerformanceMode', label: 'وضع الأداء (تقليل الحركات)' },
            ].map((item) => {
              const isOn = gameState.settings[item.key as keyof PlayerStats['settings']];
              return (
                <div key={item.key} className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>{item.label}</span>
                  <button
                    type="button"
                    onClick={() => handleToggle(item.key as keyof PlayerStats['settings'])}
                    className={`w-12 h-6 rounded-full transition-colors relative p-0.5 cursor-pointer shadow-inner shrink-0 ${
                      isOn ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow-md transition-transform ${
                        isOn ? 'translate-x-0' : '-translate-x-6'
                      }`}
                    ></div>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Data Management & Info Pages */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setShowAbout(true)}
              className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 active:scale-[0.98] text-slate-950 font-black text-xs shadow-sm transition cursor-pointer flex items-center justify-center gap-2 border border-amber-600/30"
            >
              <BookOpen className="w-4 h-4" />
              <span>عن اللعبة ودليل اللعب</span>
            </button>

            <button
              type="button"
              onClick={() => setShowVersions(true)}
              className="w-full py-2.5 rounded-2xl bg-white hover:bg-amber-100 active:scale-[0.98] border-2 border-amber-300 text-amber-900 font-black text-xs shadow-sm transition cursor-pointer flex items-center justify-center gap-2"
            >
              <FileText className="w-4 h-4 text-amber-600" />
              <span>إصدارات اللعبة والتحديثات</span>
            </button>

            <div className="grid grid-cols-3 gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={handleManualSaveClick}
                className="py-2 px-1.5 rounded-2xl bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-400 active:scale-95 text-white font-black text-[10.5px] shadow-sm transition cursor-pointer flex items-center justify-center gap-1"
              >
                <Save className="w-3.5 h-3.5 shrink-0" />
                <span>حفظ يدوي</span>
              </button>

              <button
                type="button"
                onClick={() => setShowExportImport(true)}
                className="py-2 px-1.5 rounded-2xl bg-amber-100 hover:bg-amber-200 active:scale-95 border-2 border-amber-400 text-amber-950 font-black text-[10.5px] shadow-sm transition cursor-pointer flex items-center justify-center gap-1"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>احتياطي</span>
              </button>

              <button
                type="button"
                disabled={isRefreshing}
                title="إعادة تشغيل لتحديث اللعبة بدون تصفير أي شيء"
                onClick={async () => {
                  if (!onRefreshGame) {
                    window.location.reload();
                    return;
                  }
                  setIsRefreshing(true);
                  setSaveToast('🔄 جاري حفظ كل بياناتك وتحديث اللعبة...');
                  try {
                    await onRefreshGame();
                  } catch {
                    window.location.reload();
                  }
                }}
                className="py-2 px-1.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white font-black text-[10.5px] shadow-sm transition cursor-pointer flex items-center justify-center gap-1 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>{isRefreshing ? 'تحديث...' : 'تحديث'}</span>
              </button>
            </div>

            {!showResetConfirm ? (
              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                className="w-full py-2 rounded-2xl bg-red-100 hover:bg-red-200 active:scale-[0.98] border border-red-300 text-red-700 text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer mt-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة ضبط اللعبة</span>
              </button>
            ) : (
              <div className="bg-red-50 border-2 border-red-400 rounded-2xl p-3 text-center mt-1">
                <AlertTriangle className="w-6 h-6 text-red-600 mx-auto mb-1" />
                <h4 className="text-xs font-black text-red-900 mb-1">هل أنت متأكد تماماً؟</h4>
                <p className="text-[11px] text-red-700 mb-2.5 font-bold">سيتم حذف جميع النقاط والكاش و Pets نهائياً.</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowResetConfirm(false)}
                    className="flex-1 py-2 rounded-xl bg-slate-200 text-xs font-black text-slate-800 cursor-pointer active:scale-95"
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
                    className="flex-1 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-black text-white cursor-pointer active:scale-95"
                  >
                    تأكيد الحذف
                  </button>
                </div>
              </div>
            )}
          </div>
          {/* Official Developed By / الشركة المصنّعة Card */}
          <div className="pt-2.5 border-t-2 border-amber-300">
            <div className="bg-white border border-amber-300 rounded-2xl py-2 px-3 flex flex-col items-center text-center shadow-sm">
              <span className="text-[10px] font-bold text-amber-800">
                الشركة المصنّعة • Developed By
              </span>
              <span className="text-xs font-black tracking-wider text-slate-900 mt-0.5">
                STARK
              </span>
              <p className="text-[11px] font-bold text-slate-700 leading-snug">
                تم التطوير من قبل شركة STARK
              </p>
              <span className="text-[9px] font-semibold text-slate-500 mt-0.5">
                © STARK • جميع الحقوق محفوظة
              </span>
            </div>
          </div>
        </div>

        {/* Export / Import Modal */}
        {showExportImport && (
          <div className="fixed inset-0 z-60 bg-black/80 flex items-center justify-center p-4">
            <div className="bg-[#FEF3C7] border-4 border-amber-400 rounded-3xl max-w-sm w-full p-5 relative shadow-2xl">
              <button
                onClick={() => setShowExportImport(false)}
                className="absolute top-3 left-3 p-1 rounded-full bg-amber-200 text-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
              <h4 className="text-sm font-black text-slate-900 mb-2">تصدير / استيراد كود الحفظ</h4>
              <p className="text-[11px] text-amber-800 mb-3 font-bold">انسخ الكود أدناه أو الصق كود حفظ سابق للاستيراد.</p>
              
              <button
                onClick={handleExport}
                className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-black text-xs mb-3 shadow cursor-pointer"
              >
                نسخ كود الحفظ الحالي للحافظة
              </button>

              <textarea
                value={importCode}
                onChange={e => setImportCode(e.target.value)}
                placeholder="الصق كود الحفظ هنا للاستيراد..."
                className="w-full bg-white border-2 border-amber-300 rounded-xl p-2.5 text-xs text-slate-800 font-mono h-24 mb-3 outline-none"
              ></textarea>

              <button
                onClick={handleImport}
                className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-black text-xs shadow cursor-pointer"
              >
                تطبيق واستيراد البيانات
              </button>
            </div>
          </div>
        )}

        {/* My Stats & Rating Sub-Modal */}
        {showStats && (
          <div className="fixed inset-0 z-60 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3">
            <div className="bg-[#FEF3C7] border-4 border-indigo-400 rounded-3xl max-w-[390px] w-full p-4 relative shadow-2xl max-h-[90dvh] flex flex-col">
              <button
                type="button"
                onClick={() => setShowStats(false)}
                aria-label="إغلاق الإحصائيات"
                className="absolute top-3.5 left-3.5 w-8 h-8 flex items-center justify-center rounded-full bg-amber-200 hover:bg-amber-300 text-amber-950 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Title */}
              <div className="flex items-center gap-2.5 pb-2.5 mb-3 border-b-2 border-amber-300 shrink-0">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-500 text-white flex items-center justify-center shadow-sm">
                  <BarChart3 className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-900 leading-tight">
                    إحصائياتي وتقييمي
                  </h4>
                  <span className="text-[10px] font-bold text-amber-800">
                    ملخص مصاريفك ومستواك وتقييمك العام
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 mobile-scroll flex-1 min-h-0">
                {/* Rating & Rank Hero Card */}
                <div className={`rounded-2xl p-3.5 border-2 text-center shadow-sm ${levelInfo.league.pillBg} ${levelInfo.league.border}`}>
                  <div className="text-3xl leading-none mb-1">{levelInfo.league.badge}</div>
                  <div className={`text-sm font-black ${levelInfo.league.pillText}`}>
                    رتبة {levelInfo.league.name} — {levelInfo.league.ratingLabel}
                  </div>
                  <div className="flex items-center justify-center gap-1 mt-1.5" aria-label={`التقييم ${levelInfo.league.stars} من 5`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`w-4 h-4 ${
                          n <= levelInfo.league.stars
                            ? 'text-amber-500 fill-amber-400'
                            : 'text-slate-300 fill-slate-200'
                        }`}
                      />
                    ))}
                    <span className="text-[11px] font-black font-mono text-slate-800 mr-1">
                      {levelInfo.league.stars}/5
                    </span>
                  </div>
                </div>

                {/* Level & Hard Progress Card */}
                <div className="bg-white border-2 border-amber-300 rounded-2xl p-3 shadow-sm">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-1.5">
                      <Trophy className="w-4 h-4 text-amber-600" />
                      <span className="text-xs font-black text-slate-900">المستوى الحالي</span>
                    </div>
                    <span className="text-sm font-black font-mono px-2.5 py-0.5 rounded-xl bg-amber-400 text-slate-950">
                      Lv.{levelInfo.level}
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-slate-200 overflow-hidden border border-slate-300">
                    <div
                      className="h-full bg-gradient-to-l from-amber-500 via-yellow-400 to-emerald-500 transition-all duration-300"
                      style={{ width: `${levelInfo.progressPercent}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between mt-1.5 text-[10px] font-bold text-slate-600 font-mono">
                    <span>
                      {levelInfo.pointsIntoLevel.toLocaleString()} / {levelInfo.pointsNeeded.toLocaleString()}
                    </span>
                    <span className="text-amber-800">{levelInfo.progressPercent}%</span>
                  </div>
                </div>

                {/* Spending Summary (Main Requested Stats) */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-emerald-50 border-2 border-emerald-400 rounded-2xl p-3 text-center shadow-sm">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center mx-auto mb-1.5 shadow-sm">
                      <DollarSign className="w-4 h-4" />
                    </div>
                    <span className="text-[10px] font-bold text-emerald-800 block mb-0.5">
                      الفلوس المصروفة
                    </span>
                    <span className="text-base font-black font-mono text-emerald-950 block truncate">
                      ${cashSpent.toLocaleString()}
                    </span>
                  </div>

                  <div className="bg-amber-50 border-2 border-amber-400 rounded-2xl p-3 text-center shadow-sm">
                    <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center mx-auto mb-1.5 shadow-sm">
                      <Coins className="w-4 h-4" />
                    </div>
                    <span className="text-[10px] font-bold text-amber-800 block mb-0.5">
                      النقاط المصروفة
                    </span>
                    <span className="text-base font-black font-mono text-amber-950 block truncate">
                      {pointsSpent.toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Bonus Counters */}
                <div className="bg-white border-2 border-slate-200 rounded-2xl p-3 space-y-2 shadow-sm">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-bold text-slate-700">
                      <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                      إجمالي النقاط المكتسبة
                    </span>
                    <span className="font-mono font-black text-slate-900">
                      {Math.floor(gameState.totalPointsEarned).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs border-t border-slate-100 pt-2">
                    <span className="flex items-center gap-1.5 font-bold text-slate-700">
                      <MousePointerClick className="w-3.5 h-3.5 text-sky-600" />
                      عدد النقرات
                    </span>
                    <span className="font-mono font-black text-slate-900">
                      {Math.floor(gameState.stats.totalClicks).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs border-t border-slate-100 pt-2">
                    <span className="flex items-center gap-1.5 font-bold text-slate-700">
                      <Egg className="w-3.5 h-3.5 text-amber-600" />
                      البيض المفقّس
                    </span>
                    <span className="font-mono font-black text-slate-900">
                      {Math.floor(gameState.stats.eggsHatched).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowStats(false)}
                className="w-full mt-3 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-xs cursor-pointer active:scale-95 shrink-0"
              >
                رجوع للإعدادات
              </button>
            </div>
          </div>
        )}

        {/* Subscription Countdown Sub-Modal */}
        {showSubscription && (
          <div className="fixed inset-0 z-60 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3">
            <div className="bg-[#FEF3C7] border-4 border-emerald-400 rounded-3xl max-w-[390px] w-full p-4 relative shadow-2xl space-y-3">
              <button
                type="button"
                onClick={() => setShowSubscription(false)}
                aria-label="إغلاق قائمة الاشتراك"
                className="absolute top-3.5 left-3.5 w-8 h-8 flex items-center justify-center rounded-full bg-amber-200 hover:bg-amber-300 text-amber-950 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2.5 pb-2.5 border-b-2 border-amber-300">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-sm">
                  <Clock className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-900 leading-tight">
                    مدة اشتراك التكبيس التلقائي
                  </h4>
                  <span className="text-[10px] font-bold text-amber-800">
                    متابعة الوقت المتبقي لانتهاء اشتراكك لحظة بلحظة
                  </span>
                </div>
              </div>

              <SubscriptionStatusCard
                autoTapEnabled={gameState.autoTapEnabled}
                autoTapExpiresAt={gameState.autoTapExpiresAt}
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
                className="w-full py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-xs cursor-pointer active:scale-95"
              >
                رجوع للإعدادات
              </button>
            </div>
          </div>
        )}

        {/* About Game Sub-Page */}
        <AboutGameModal isOpen={showAbout} onClose={() => setShowAbout(false)} />

        {/* Versions Modal Sub-Page */}
        <VersionsModal isOpen={showVersions} onClose={() => setShowVersions(false)} />
      </div>
    </div>
  );
};
