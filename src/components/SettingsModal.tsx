import React, { useState, useEffect } from 'react';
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
  BarChart3,
  Star,
  DollarSign,
  Coins,
  Trophy,
  MousePointerClick,
  Egg,
  RefreshCw,
  Clock,
  Zap,
  Headphones,
  Sliders,
  UserCheck,
  Database,
  ChevronLeft,
  Shield,
  Crown,
  Users,
  Search,
  Send,
  Loader2,
  Lock,
  Copy,
  CheckCircle2,
  AlertCircle,
  UserPlus,
  UserMinus,
  Trash2,
  Smartphone,
  Tablet,
  Laptop,
  Monitor,
  Ban,
} from 'lucide-react';
import { PlayerStats, PetInstance } from '../types';
import { LevelInfo } from '../utils/level';
import {
  DEVICE_EDITION_SPECS,
  DeviceEditionId,
} from '../utils/deviceEdition';
import { getAutoTapSubscriptionInfo } from '../utils/subscription';
import { SubscriptionStatusCard } from './SubscriptionStatusCard';
import { MagicAiSupportModal } from './MagicAiSupportModal';
import { VersionsModal } from './VersionsModal';
import { AboutGameModal } from './AboutGameModal';
import { soundManager } from '../utils/audio';
import { PET_DEFINITIONS, getRarityLabel, getRequiredLevelForPet } from '../data/pets';
import {
  FriendRequestRecord,
  FriendTransferRecord,
  StarkPublicProfile,
  isValidStarkId,
  lookupFriendByStarkId,
} from '../utils/cloudSave';
import { Pet3DIcon } from './Pet3DIcon';
import { QuickAccountSwitcher } from './QuickAccountSwitcher';
import { SavedAccountEntry } from '../utils/savedAccounts';

type SettingsSectionTab = 'preferences' | 'account' | 'friends' | 'data';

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
  accountEmail?: string | null;
  accountName?: string | null;
  cash?: number;
  pets?: PetInstance[];
  equippedPetIds?: string[];
  incomingTransfers?: FriendTransferRecord[];
  sentTransfers?: FriendTransferRecord[];
  incomingFriendRequests?: FriendRequestRecord[];
  sentFriendRequests?: FriendRequestRecord[];
  onSendCash?: (friend: StarkPublicProfile, amount: number) => Promise<void>;
  onSendPet?: (friend: StarkPublicProfile, petInstanceId: string) => Promise<void>;
  onManualClaimTransfer?: (transferId: string) => Promise<void>;
  onSendFriendRequest?: (friend: StarkPublicProfile) => Promise<void>;
  onRespondFriendRequest?: (requestId: string, status: 'accepted' | 'rejected') => Promise<void>;
  onRemoveFriend?: (requestId: string) => Promise<void>;
  onHideTransfer?: (transferId: string, direction: 'in' | 'out') => Promise<void>;
  onClearClaimedHistory?: () => Promise<void>;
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
  accountEmail = null,
  accountName = null,
  cash = 0,
  pets = [],
  equippedPetIds = [],
  incomingTransfers = [],
  sentTransfers = [],
  incomingFriendRequests = [],
  sentFriendRequests = [],
  onSendCash,
  onSendPet,
  onManualClaimTransfer,
  onSendFriendRequest,
  onRespondFriendRequest,
  onRemoveFriend,
  onHideTransfer,
  onClearClaimedHistory,
  syncStatus = 'idle',
  lastSavedText = null,
  autoTapRunning = false,
  isOwnerAccount = false,
  christmasActive = false,
  activeDeviceEdition = 'phone',
  onOpenAccount,
  onGoToStore,
  onRefreshGame,
  savedAccounts = [],
  onRemoveSavedAccount,
}) => {
  const [activeSection, setActiveSection] = useState<SettingsSectionTab>('preferences');
  const [showStats, setShowStats] = useState(false);
  const [showSubscription, setShowSubscription] = useState(false);
  const [showSupport, setShowSupport] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showExportImport, setShowExportImport] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [importCode, setImportCode] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Friends & Gifting local state
  const [searchId, setSearchId] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [foundFriend, setFoundFriend] = useState<StarkPublicProfile | null>(null);
  const [sendMode, setSendMode] = useState<'cash' | 'pet'>('cash');
  const [cashInput, setCashInput] = useState('50');
  const [selectedPetInstanceId, setSelectedPetInstanceId] = useState<string>('');
  const [sending, setSending] = useState(false);
  const [friendActionLoading, setFriendActionLoading] = useState<string | null>(null);
  const [clearingHistory, setClearingHistory] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copiedMyId, setCopiedMyId] = useState(false);
  const [claimingId, setClaimingId] = useState<string | null>(null);

  const sendablePets = pets.filter((p) => !equippedPetIds.includes(p.instanceId));

  useEffect(() => {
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
      isSignedIn ? 'تم حفظ البيانات في STARK ID السحابي بنجاح!' : 'تم حفظ البيانات محلياً بنجاح!'
    );
    setTimeout(() => setSaveToast(null), 2500);
  };

  const handleExport = () => {
    const code = btoa(JSON.stringify(gameState));
    navigator.clipboard.writeText(code);
    setSaveToast('تم نسخ كود النسخة الاحتياطية إلى الحافظة!');
    setTimeout(() => setSaveToast(null), 2500);
  };

  const handleImport = () => {
    try {
      const success = onImportSave(importCode.trim());
      if (success) {
        setSaveToast('تم استيراد البيانات بنجاح!');
        setTimeout(() => {
          setSaveToast(null);
          setShowExportImport(false);
        }, 2000);
      } else {
        setSaveToast('كود غير صالح.');
        setTimeout(() => setSaveToast(null), 2000);
      }
    } catch {
      setSaveToast('خطأ في فك تشفير الكود.');
      setTimeout(() => setSaveToast(null), 2000);
    }
  };

  const switchSection = (tab: SettingsSectionTab) => {
    soundManager.playClick(soundEnabled);
    setActiveSection(tab);
    setShowResetConfirm(false);
  };

  const handleCopyMyId = async () => {
    if (!accountStarkId) return;
    try {
      await navigator.clipboard.writeText(accountStarkId);
      soundManager.playClick(soundEnabled);
      setCopiedMyId(true);
      window.setTimeout(() => setCopiedMyId(false), 2000);
    } catch {
      // Ignored
    }
  };

  const runLookup = async (rawCode: string) => {
    const clean = rawCode.replace(/\D/g, '').slice(0, 6);
    setLookupError(null);
    setActionError(null);
    setActionSuccess(null);

    if (!isSignedIn) {
      setLookupError('سجّل الدخول بـ STARK ID أولاً للبحث عن أصدقائك.');
      setFoundFriend(null);
      return;
    }

    if (!isValidStarkId(clean)) {
      setFoundFriend(null);
      setLookupError('أدخل رقم STARK ID مكون من 6 أرقام.');
      return;
    }

    if (accountStarkId && clean === accountStarkId) {
      setFoundFriend(null);
      setLookupError('هذا هو رقم STARK ID الخاص بك! أدخل ID صديقك.');
      return;
    }

    setLookupLoading(true);
    try {
      const profile = await lookupFriendByStarkId(clean);
      if (!profile) {
        setFoundFriend(null);
        setLookupError(`لم يتم العثور على STARK ID #${clean}`);
      } else {
        setFoundFriend(profile);
        soundManager.playClick(soundEnabled);
      }
    } catch {
      setFoundFriend(null);
      setLookupError('تعذر البحث الآن. تأكد من اتصالك بالإنترنت.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSendSubmit = async () => {
    if (!foundFriend || sending) return;
    setActionError(null);
    setActionSuccess(null);

    if (sendMode === 'cash') {
      const parsed = Math.floor(Number(cashInput) || 0);
      if (parsed < 1) {
        setActionError('أدخل مبلغاً لا يقل عن $1.');
        return;
      }
      if (cash < parsed) {
        setActionError('رصيد الكاش لديك غير كافٍ.');
        return;
      }
      if (!onSendCash) return;
      setSending(true);
      try {
        await onSendCash(foundFriend, parsed);
        soundManager.playExchange(soundEnabled);
        setActionSuccess(`تم إرسال $${parsed.toLocaleString()} بنجاح إلى ${foundFriend.displayName} ✓`);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'تعذر إرسال الفلوس.');
      } finally {
        setSending(false);
      }
      return;
    }

    if (!selectedPetInstanceId) {
      setActionError('اختر Pet لإرساله.');
      return;
    }
    const targetPet = sendablePets.find((p) => p.instanceId === selectedPetInstanceId);
    const targetDef = targetPet ? PET_DEFINITIONS.find((d) => d.id === targetPet.petId) : null;
    if (targetDef) {
      const reqLv = getRequiredLevelForPet(targetDef);
      if (foundFriend.level < reqLv) {
        setActionError(`ميصير! مستوى صديقك (Lv.${foundFriend.level}) لا يكفي — يحتاج Lv.${reqLv}.`);
        return;
      }
    }
    if (!onSendPet) return;
    setSending(true);
    try {
      await onSendPet(foundFriend, selectedPetInstanceId);
      soundManager.playExchange(soundEnabled);
      setSelectedPetInstanceId('');
      setActionSuccess(`تم إرسال الـ Pet بنجاح إلى ${foundFriend.displayName} ✓`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر إرسال الـ Pet.');
    } finally {
      setSending(false);
    }
  };

  const combinedHistory = [
    ...incomingTransfers.map((t) => ({ ...t, direction: 'in' as const })),
    ...sentTransfers.map((t) => ({ ...t, direction: 'out' as const })),
  ].sort((a, b) => b.createdAtMs - a.createdAtMs);

  const claimedHistoryCount = combinedHistory.filter((item) => item.status === 'claimed').length;

  const pendingIncomingRequests = incomingFriendRequests.filter((r) => r.status === 'pending');
  const pendingSentRequests = sentFriendRequests.filter((r) => r.status === 'pending');

  const savedFriends = [
    ...incomingFriendRequests
      .filter((r) => r.status === 'accepted')
      .map((r) => ({
        requestId: r.id,
        uid: r.senderUid,
        starkId: r.senderStarkId,
        displayName: r.senderName,
        level: r.senderLevel,
      })),
    ...sentFriendRequests
      .filter((r) => r.status === 'accepted')
      .map((r) => ({
        requestId: r.id,
        uid: r.recipientUid,
        starkId: r.recipientStarkId,
        displayName: r.recipientName,
        level: r.recipientLevel,
      })),
  ].filter((item, index, arr) => arr.findIndex((x) => x.uid === item.uid) === index);

  const friendsBadgeCount =
    incomingTransfers.filter((t) => t.status === 'pending').length + pendingIncomingRequests.length;

  const getRelationForProfile = (uid: string) => {
    const accepted = savedFriends.find((f) => f.uid === uid);
    if (accepted) return { type: 'friend' as const, requestId: accepted.requestId };
    const incoming = pendingIncomingRequests.find((r) => r.senderUid === uid);
    if (incoming) return { type: 'incoming' as const, requestId: incoming.id };
    const outgoing = pendingSentRequests.find((r) => r.recipientUid === uid);
    if (outgoing) return { type: 'outgoing' as const, requestId: outgoing.id };
    return { type: 'none' as const, requestId: null };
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

  const formatTransferTime = (ms: number) => {
    try {
      return new Intl.DateTimeFormat('ar-IQ', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(ms));
    } catch {
      return '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-[#FFFBEB] border-4 border-amber-400 rounded-3xl max-w-[400px] w-full p-4 my-auto relative shadow-2xl max-h-[90dvh] flex flex-col space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b-2 border-amber-200 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-400 border border-amber-500 text-slate-950 flex items-center justify-center shadow-sm shrink-0">
              <Settings className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 leading-tight">الإعدادات</h3>
              <span className="text-[10px] text-amber-800 font-bold">
                تفضيلات · الأصدقاء · STARK ID · النسخ
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-9 h-9 flex items-center justify-center rounded-2xl bg-white hover:bg-amber-100 active:scale-95 border border-amber-300 text-amber-950 transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* STARK ID Identity Card */}
        {onOpenAccount && (
          <button
            type="button"
            onClick={() => {
              soundManager.playClick(soundEnabled);
              onClose();
              onOpenAccount();
            }}
            className="w-full rounded-2xl p-3 bg-gradient-to-l from-slate-950 via-slate-900 to-slate-950 hover:brightness-110 active:scale-[0.98] border-2 border-amber-400 text-white shadow-md transition cursor-pointer shrink-0 text-right space-y-2"
          >
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-yellow-300 border border-yellow-100 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
                  {isOwnerAccount ? <Crown className="w-5 h-5" /> : <Shield className="w-5 h-5" />}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-black text-amber-300 tracking-wide">STARK ID</span>
                    {isSignedIn && accountStarkId && (
                      <span className="text-xs font-mono font-black text-slate-950 bg-amber-300 px-1.5 py-0.5 rounded-md leading-none tabular-nums" dir="ltr">
                        #{accountStarkId}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-black text-white truncate mt-0.5">
                    {isSignedIn ? accountName || 'لاعب STARK ID' : 'دخول أو إنشاء STARK ID'}
                  </div>
                  <div className="text-[10px] font-bold text-slate-300 truncate">
                    {isSignedIn ? 'خاص ومحفوظ سحابياً · STARK ✓' : 'احصل على رقم STARK ID مكون من 6 أرقام'}
                  </div>
                </div>
              </div>

              <span className="text-[10.5px] font-black px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 shadow-sm shrink-0">
                {isSignedIn ? 'إدارة' : 'دخول'}
              </span>
            </div>

            {isOwnerAccount && (
              <div className="bg-amber-400/15 border border-amber-400/50 rounded-xl px-2.5 py-1 flex items-center justify-between text-[10px] font-black text-amber-200">
                <span>الحساب الرسمي المميّز</span>
                <span>متجر وعجلة لا نهائية ✓</span>
              </div>
            )}
          </button>
        )}

        {/* Quick 2-Account Switcher */}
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
            setSaveToast(`تم التبديل إلى حساب: ${name} ✓`);
            window.setTimeout(() => setSaveToast(null), 2600);
          }}
        />

        {/* 4 Segmented Tabs inside Settings */}
        <div className="grid grid-cols-4 gap-1 bg-amber-100/80 border border-amber-300 p-1 rounded-2xl shrink-0">
          <button
            type="button"
            onClick={() => switchSection('preferences')}
            className={`min-h-[38px] px-1.5 rounded-xl text-[10.5px] font-black flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap ${
              activeSection === 'preferences' ? 'bg-white text-slate-950 shadow-sm' : 'text-amber-900 hover:bg-white/50'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 shrink-0" />
            <span>اللعب</span>
          </button>
          <button
            type="button"
            onClick={() => switchSection('account')}
            className={`min-h-[38px] px-1.5 rounded-xl text-[10.5px] font-black flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap ${
              activeSection === 'account' ? 'bg-white text-slate-950 shadow-sm' : 'text-amber-900 hover:bg-white/50'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5 shrink-0" />
            <span>الرتبة</span>
          </button>
          <button
            type="button"
            onClick={() => switchSection('friends')}
            className={`relative min-h-[38px] px-1.5 rounded-xl text-[10.5px] font-black flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap ${
              activeSection === 'friends' ? 'bg-white text-slate-950 shadow-sm' : 'text-amber-900 hover:bg-white/50'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0 text-sky-600" />
            <span>
              الأصدقاء
              {friendsBadgeCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 border border-white text-white text-[9px] font-black flex items-center justify-center">
                  {friendsBadgeCount}
                </span>
              )}
            </span>
          </button>
          <button
            type="button"
            onClick={() => switchSection('data')}
            className={`min-h-[38px] px-1.5 rounded-xl text-[10.5px] font-black flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap ${
              activeSection === 'data' ? 'bg-white text-slate-950 shadow-sm' : 'text-amber-900 hover:bg-white/50'
            }`}
          >
            <Database className="w-3.5 h-3.5 shrink-0" />
            <span>البيانات</span>
          </button>
        </div>

        {saveToast && (
          <div className="bg-emerald-600 text-white px-3 py-2 rounded-2xl text-xs text-center font-black shadow flex items-center justify-center gap-1.5 shrink-0">
            <Check className="w-4 h-4 shrink-0" />
            <span>{saveToast}</span>
          </div>
        )}

        {/* Scrollable Section Body */}
        <div className="space-y-3 mobile-scroll flex-1 min-h-0 px-0.5 pb-1">
          {activeSection === 'preferences' && (
            <>
              <div className="bg-white border-2 border-amber-300 rounded-2xl px-3.5 py-1 shadow-sm divide-y divide-amber-100">
                {[
                  { key: 'soundEnabled', label: 'المؤثرات الصوتية', desc: 'أصوات النقر والمكافآت والعجلة' },
                  { key: 'hapticEnabled', label: 'الاهتزاز عند التكبيس', desc: 'تفاعل لمسي خفيف بالهاتف' },
                  { key: 'floatingNumbersEnabled', label: 'الأرقام الطائرة (+X)', desc: 'عرض قيمة النقاط عند كل نقرة' },
                  { key: 'highPerformanceMode', label: 'وضع الأداء السريع', desc: 'تقليل المؤثرات لتوفير البطارية' },
                ].map((item) => {
                  const isOn = gameState.settings[item.key as keyof PlayerStats['settings']];
                  return (
                    <div key={item.key} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900">{item.label}</div>
                        <div className="text-[10px] font-bold text-slate-500 truncate">{item.desc}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggle(item.key as keyof PlayerStats['settings'])}
                        aria-label={item.label}
                        className={`w-12 h-6 rounded-full transition-colors relative p-0.5 cursor-pointer shadow-inner shrink-0 ${
                          isOn ? 'bg-emerald-500' : 'bg-slate-300'
                        }`}
                      >
                        <div className={`w-5 h-5 rounded-full bg-white shadow-md transition-transform ${isOn ? 'translate-x-0' : '-translate-x-6'}`} />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="bg-white border-2 border-sky-200 rounded-2xl px-3.5 py-2.5 shadow-sm space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-sky-100 border border-sky-300 text-sky-800 flex items-center justify-center shrink-0">
                      <ActiveEditionIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold text-slate-500">تم التحديد تلقائياً حسب جهازك</div>
                      <div className="text-xs font-black text-slate-900 truncate">
                        {activeEditionSpec?.labelAr || 'هاتف'}
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-lg bg-slate-900 text-amber-300 text-[9.5px] font-black tracking-wide shrink-0">
                    STARK
                  </span>
                </div>
                <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 rounded-xl px-2.5 py-1.5 text-[9.5px] font-bold text-rose-800">
                  <Ban className="w-3 h-3 shrink-0 text-rose-600" />
                  <span>غير متوفرة لأجهزة التلفاز الذكية وأجهزة الكونسول</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playClick(soundEnabled);
                    setShowAbout(true);
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-black text-[11px] shadow-sm transition cursor-pointer flex items-center justify-center gap-1.5 border border-amber-500"
                >
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span>دليل اللعب</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundManager.playClick(soundEnabled);
                    setShowVersions(true);
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-2xl bg-white hover:bg-amber-50 active:scale-[0.98] border-2 border-amber-300 text-amber-950 font-black text-[11px] shadow-sm transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <FileText className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>التحديثات</span>
                </button>
              </div>

              <div className="bg-white border border-amber-200 rounded-2xl py-2.5 px-3 text-center">
                <span className="text-[10px] font-bold text-slate-500">Infinite Tap · تطوير STARK · جميع الحقوق محفوظة</span>
              </div>
            </>
          )}

          {activeSection === 'account' && (
            <div className="space-y-2.5">
              <div className="bg-white border-2 border-amber-300 rounded-2xl shadow-sm divide-y divide-amber-100 overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playClick(soundEnabled);
                    setShowStats(true);
                  }}
                  className="w-full p-3 hover:bg-amber-50 active:bg-amber-100 flex items-center justify-between gap-2 text-right transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                      <BarChart3 className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900">إحصائياتي وتقييمي</div>
                      <div className="text-[10px] font-bold text-indigo-700 truncate">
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
                  className="w-full p-3 hover:bg-amber-50 active:bg-amber-100 flex items-center justify-between gap-2 text-right transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${subInfo.isActive ? 'bg-emerald-600 text-white' : subInfo.status === 'expired' ? 'bg-rose-600 text-white' : 'bg-slate-200 text-slate-600'}`}>
                      {subInfo.isActive ? <Zap className="w-4.5 h-4.5" /> : <Clock className="w-4.5 h-4.5" />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900">اشتراك التكبيس التلقائي</div>
                      <div className={`text-[10px] font-bold truncate font-mono ${subInfo.isActive ? 'text-emerald-700' : subInfo.status === 'expired' ? 'text-rose-700' : 'text-slate-500'}`}>
                        {subInfo.status === 'active_timed' ? `متبقي: ${subInfo.formattedShort}` : subInfo.status === 'active_unlimited' ? 'مفعّل (مفتوح)' : subInfo.status === 'expired' ? 'انتهى الاشتراك' : 'غير مفعّل'}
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
                  className="w-full p-3 hover:bg-amber-50 active:bg-amber-100 flex items-center justify-between gap-2 text-right transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
                      <Headphones className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900">الدعم الفني وتشخيص الحساب</div>
                      <div className="text-[10px] font-bold text-slate-500 truncate">فحص المشاكل أو التواصل مع الدعم</div>
                    </div>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              </div>
            </div>
          )}

          {activeSection === 'friends' && (
            <div className="space-y-3">
              {/* My Private 6-Digit STARK ID Card */}
              {!isSignedIn ? (
                <div className="bg-white border-2 border-amber-400 rounded-2xl p-3 text-center space-y-2">
                  <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center mx-auto shadow-sm">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <div className="text-xs font-black text-slate-900">أنشئ STARK ID لإضافة الأصدقاء والتحويل</div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      if (onOpenAccount) onOpenAccount();
                    }}
                    className="w-full py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-sm cursor-pointer"
                  >
                    تسجيل أو إنشاء STARK ID
                  </button>
                </div>
              ) : (
                <div className="bg-slate-900 text-white border-2 border-amber-400 rounded-2xl p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-black text-amber-300 block">
                        رقم STARK ID الخاص بك (سري · لا يظهر بالترتيب)
                      </span>
                      <div className="text-lg font-mono font-black tracking-[0.18em] text-amber-300 mt-0.5 tabular-nums" dir="ltr">
                        {accountStarkId ? `#${accountStarkId}` : '......'}
                      </div>
                    </div>
                    {accountStarkId && (
                      <button
                        type="button"
                        onClick={handleCopyMyId}
                        className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedMyId ? 'نُسخ' : 'نسخ'}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Incoming Friend Requests */}
              {isSignedIn && pendingIncomingRequests.length > 0 && (
                <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-3 space-y-2">
                  <div className="text-xs font-black text-rose-950 flex items-center gap-1.5">
                    <UserPlus className="w-4 h-4 text-rose-600" />
                    <span>طلبات الصداقة الواردة ({pendingIncomingRequests.length})</span>
                  </div>
                  <div className="space-y-1.5">
                    {pendingIncomingRequests.map((req) => (
                      <div
                        key={req.id}
                        className="bg-white border border-rose-200 rounded-xl p-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black text-slate-900 truncate">{req.senderName}</div>
                          <div className="text-[10px] font-mono font-bold text-slate-500" dir="ltr">
                            #{req.senderStarkId} · Lv.{req.senderLevel}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={friendActionLoading === req.id}
                            onClick={async () => {
                              if (!onRespondFriendRequest) return;
                              setFriendActionLoading(req.id);
                              try {
                                await onRespondFriendRequest(req.id, 'accepted');
                                soundManager.playExchange(soundEnabled);
                                setSaveToast(`أصبح ${req.senderName} من أصدقائك!`);
                                window.setTimeout(() => setSaveToast(null), 2200);
                              } finally {
                                setFriendActionLoading(null);
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black cursor-pointer disabled:opacity-50"
                          >
                            قبول
                          </button>
                          <button
                            type="button"
                            disabled={friendActionLoading === req.id}
                            onClick={async () => {
                              if (!onRespondFriendRequest) return;
                              setFriendActionLoading(req.id);
                              try {
                                await onRespondFriendRequest(req.id, 'rejected');
                              } finally {
                                setFriendActionLoading(null);
                              }
                            }}
                            className="px-2 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 text-[10px] font-black cursor-pointer disabled:opacity-50"
                          >
                            رفض
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Saved Friends List (One-tap transfer without searching ID!) */}
              {isSignedIn && (
                <div className="bg-white border-2 border-emerald-300 rounded-2xl p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-emerald-600" />
                      <span>أصدقائي ({savedFriends.length})</span>
                    </div>
                    <span className="text-[9.5px] font-bold text-slate-500">تحويل مباشر بدون بحث</span>
                  </div>

                  {savedFriends.length === 0 ? (
                    <p className="text-[10.5px] font-bold text-slate-500 text-center py-2">
                      ابحث عن صديق عبر رقم STARK ID (6 أرقام) وأرسل له طلب صداقة.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-44 overflow-y-auto">
                      {savedFriends.map((friend) => {
                        const isSelected = foundFriend?.uid === friend.uid;
                        return (
                          <div
                            key={friend.uid}
                            className={`rounded-xl p-2 border flex items-center justify-between gap-2 ${
                              isSelected ? 'bg-emerald-50 border-emerald-400' : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-black text-slate-900 truncate">{friend.displayName}</div>
                              <div className="text-[10px] font-mono font-bold text-slate-500" dir="ltr">
                                #{friend.starkId} · Lv.{friend.level}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  soundManager.playClick(soundEnabled);
                                  setLookupError(null);
                                  setActionError(null);
                                  setActionSuccess(null);
                                  setFoundFriend({
                                    uid: friend.uid,
                                    starkId: friend.starkId,
                                    displayName: friend.displayName,
                                    level: friend.level,
                                  });
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black cursor-pointer"
                              >
                                تحويل
                              </button>
                              <button
                                type="button"
                                disabled={friendActionLoading === friend.requestId}
                                onClick={async () => {
                                  if (!onRemoveFriend) return;
                                  setFriendActionLoading(friend.requestId);
                                  try {
                                    await onRemoveFriend(friend.requestId);
                                    if (foundFriend?.uid === friend.uid) setFoundFriend(null);
                                  } finally {
                                    setFriendActionLoading(null);
                                  }
                                }}
                                aria-label="حذف الصديق"
                                title="حذف الصديق"
                                className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 cursor-pointer disabled:opacity-50"
                              >
                                <UserMinus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {pendingSentRequests.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 space-y-1">
                      <div className="text-[10px] font-black text-amber-800">
                        طلبات مرسلة ({pendingSentRequests.length})
                      </div>
                      {pendingSentRequests.map((req) => (
                        <div key={req.id} className="flex items-center justify-between text-[10px] bg-amber-50/70 border border-amber-200 rounded-lg px-2 py-1">
                          <span className="font-bold text-slate-800 truncate">
                            {req.recipientName} <span className="font-mono text-slate-500" dir="ltr">#{req.recipientStarkId}</span>
                          </span>
                          <button
                            type="button"
                            disabled={friendActionLoading === req.id}
                            onClick={async () => {
                              if (!onRemoveFriend) return;
                              setFriendActionLoading(req.id);
                              try {
                                await onRemoveFriend(req.id);
                              } finally {
                                setFriendActionLoading(null);
                              }
                            }}
                            className="text-rose-700 font-black hover:underline cursor-pointer shrink-0 mr-2"
                          >
                            إلغاء
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Search Friend by 6-Digit STARK ID */}
              <div className="bg-white border-2 border-amber-300 rounded-2xl p-3 space-y-2.5">
                <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                  <Search className="w-4 h-4 text-sky-600" />
                  <span>البحث عن لاعب عبر STARK ID (6 أرقام)</span>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runLookup(searchId);
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    dir="ltr"
                    inputMode="numeric"
                    maxLength={6}
                    value={searchId}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                      setSearchId(digits);
                      if (digits.length === 6 && isSignedIn) void runLookup(digits);
                    }}
                    placeholder="123456"
                    className="flex-1 bg-amber-50 border-2 border-amber-300 rounded-xl px-3 py-2 text-center text-sm font-mono font-black tracking-[0.2em] text-slate-900 outline-none tabular-nums"
                  />
                  <button
                    type="submit"
                    disabled={lookupLoading || searchId.length !== 6}
                    className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    {lookupLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                    <span>بحث</span>
                  </button>
                </form>

                {lookupError && (
                  <div className="bg-rose-50 border border-rose-300 rounded-xl p-2 text-[10.5px] font-bold text-rose-800 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span>{lookupError}</span>
                  </div>
                )}

                {foundFriend && (() => {
                  const relation = getRelationForProfile(foundFriend.uid);
                  return (
                    <div className="bg-sky-50 border-2 border-sky-400 rounded-xl p-2.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                            <UserCheck className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-black text-slate-900 truncate">{foundFriend.displayName}</div>
                            <div className="text-[10px] font-mono font-bold text-sky-700">Lv.{foundFriend.level}</div>
                          </div>
                        </div>
                        <span className="font-mono font-black text-xs text-sky-900 bg-white border px-2 py-0.5 rounded-lg" dir="ltr">
                          #{foundFriend.starkId}
                        </span>
                      </div>

                      {isSignedIn && (
                        <div>
                          {relation.type === 'friend' ? (
                            <div className="text-[10px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-1 text-center">
                              أصدقاء ✓ — يمكنك التحويل له مباشرة من قائمة أصدقائي
                            </div>
                          ) : relation.type === 'outgoing' ? (
                            <div className="flex items-center justify-between text-[10px] font-black text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
                              <span>تم إرسال طلب صداقة ⏳</span>
                              {relation.requestId && onRemoveFriend && (
                                <button
                                  type="button"
                                  onClick={() => void onRemoveFriend(relation.requestId!)}
                                  className="text-rose-700 hover:underline cursor-pointer"
                                >
                                  إلغاء
                                </button>
                              )}
                            </div>
                          ) : relation.type === 'incoming' && relation.requestId && onRespondFriendRequest ? (
                            <button
                              type="button"
                              onClick={() => void onRespondFriendRequest(relation.requestId!, 'accepted')}
                              className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black cursor-pointer"
                            >
                              قبول طلب الصداقة الوارد
                            </button>
                          ) : onSendFriendRequest ? (
                            <button
                              type="button"
                              disabled={friendActionLoading === `send_${foundFriend.uid}`}
                              onClick={async () => {
                                setFriendActionLoading(`send_${foundFriend.uid}`);
                                setActionError(null);
                                try {
                                  await onSendFriendRequest(foundFriend);
                                  soundManager.playExchange(soundEnabled);
                                  setSaveToast(`تم إرسال طلب صداقة إلى ${foundFriend.displayName}!`);
                                  window.setTimeout(() => setSaveToast(null), 2200);
                                } catch (err) {
                                  setActionError(err instanceof Error ? err.message : 'تعذر إرسال طلب الصداقة.');
                                } finally {
                                  setFriendActionLoading(null);
                                }
                              }}
                              className="w-full py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                              <span>إرسال طلب صداقة</span>
                            </button>
                          ) : null}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Send Gifting Panel */}
              {foundFriend && isSignedIn && (
                <div className="bg-white border-2 border-emerald-400 rounded-2xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-black text-slate-900">
                    <span>إرسال إلى {foundFriend.displayName}</span>
                    <span className="font-mono text-emerald-700">${cash.toLocaleString()}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-1 bg-amber-50 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setSendMode('cash')}
                      className={`py-1.5 rounded-lg text-[11px] font-black transition cursor-pointer ${sendMode === 'cash' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-700'}`}
                    >
                      إرسال كاش ($)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSendMode('pet')}
                      className={`py-1.5 rounded-lg text-[11px] font-black transition cursor-pointer ${sendMode === 'pet' ? 'bg-amber-500 text-slate-950 shadow-sm' : 'text-slate-700'}`}
                    >
                      إرسال Pet ({sendablePets.length})
                    </button>
                  </div>

                  {sendMode === 'cash' ? (
                    <div className="space-y-2">
                      <input
                        type="number"
                        min={1}
                        value={cashInput}
                        onChange={(e) => setCashInput(e.target.value)}
                        placeholder="المبلغ بالدولار"
                        className="w-full bg-emerald-50 border-2 border-emerald-300 rounded-xl px-3 py-2 text-xs font-mono font-black text-slate-900 outline-none tabular-nums"
                      />
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {sendablePets.length === 0 ? (
                        <p className="text-[10px] text-amber-800 text-center py-2 font-bold">لا توجد Pets غير مجهزة للإرسال.</p>
                      ) : (
                        sendablePets.map((inst) => {
                          const def = PET_DEFINITIONS.find((d) => d.id === inst.petId);
                          if (!def) return null;
                          const reqLv = getRequiredLevelForPet(def);
                          const isLevelLocked = foundFriend.level < reqLv;
                          const isSelected = !isLevelLocked && selectedPetInstanceId === inst.instanceId;
                          return (
                            <button
                              key={inst.instanceId}
                              type="button"
                              disabled={isLevelLocked}
                              onClick={() => setSelectedPetInstanceId(inst.instanceId)}
                              className={`w-full rounded-xl p-2 border flex items-center justify-between text-right cursor-pointer ${isLevelLocked ? 'bg-slate-100 opacity-60 cursor-not-allowed' : isSelected ? 'bg-amber-100 border-amber-500' : 'bg-slate-50'}`}
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-base">{def.emoji}</span>
                                <div className="text-xs font-black text-slate-900">
                                  {inst.isGolden ? '⭐ ' : ''}{def.nameAr}
                                </div>
                              </div>
                              <span className={`text-[10px] font-black px-2 py-0.5 rounded ${isLevelLocked ? 'bg-rose-100 text-rose-800' : 'text-sky-700'}`}>
                                {isLevelLocked ? `يحتاج Lv.${reqLv}` : isSelected ? 'مختار ✓' : 'اختيار'}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}

                  {actionError && <div className="text-rose-600 text-[10px] font-bold">{actionError}</div>}
                  {actionSuccess && <div className="text-emerald-700 text-[10px] font-bold">{actionSuccess}</div>}

                  <button
                    type="button"
                    disabled={sending || (sendMode === 'pet' && !selectedPetInstanceId)}
                    onClick={() => void handleSendSubmit()}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-sm cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    <span>إرسال الآن</span>
                  </button>
                </div>
              )}

              {/* Full Transfer History with Delete & Clear */}
              <div className="bg-white border-2 border-amber-300 rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-black text-slate-900">
                    سجل التحويلات ({combinedHistory.length})
                  </div>
                  {claimedHistoryCount > 0 && onClearClaimedHistory && (
                    <button
                      type="button"
                      disabled={clearingHistory}
                      onClick={async () => {
                        setClearingHistory(true);
                        try {
                          await onClearClaimedHistory();
                          soundManager.playClick(soundEnabled);
                          setSaveToast('تم حذف سجل التحويلات المكتملة.');
                          window.setTimeout(() => setSaveToast(null), 2000);
                        } finally {
                          setClearingHistory(false);
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[10px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{clearingHistory ? 'جاري...' : 'حذف السجل'}</span>
                    </button>
                  )}
                </div>

                {combinedHistory.length === 0 ? (
                  <p className="text-[10.5px] text-slate-500 text-center py-3">لا توجد تحويلات في السجل.</p>
                ) : (
                  <div className="space-y-1.5 max-h-60 overflow-y-auto">
                    {combinedHistory.map((item) => {
                      const isIncoming = item.direction === 'in';
                      const peerName = isIncoming ? item.senderName : item.recipientName;
                      const peerId = isIncoming ? item.senderStarkId : item.recipientStarkId;
                      const petDef = item.pet
                        ? PET_DEFINITIONS.find((d) => d.id === item.pet!.petId)
                        : null;
                      return (
                        <div
                          key={`${item.direction}_${item.id}`}
                          className={`border rounded-xl p-2.5 flex items-center justify-between gap-2 text-xs ${
                            isIncoming && item.status === 'pending'
                              ? 'bg-emerald-50 border-emerald-400'
                              : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-black text-slate-900 truncate">
                                {isIncoming ? '📥 استلام من ' : '📤 إرسال إلى '}
                                {peerName}
                              </span>
                              {peerId && (
                                <span className="text-[9.5px] font-mono font-bold text-slate-500 bg-white border border-slate-200 px-1 rounded" dir="ltr">
                                  #{peerId}
                                </span>
                              )}
                            </div>
                            <div className="text-[10.5px] font-black text-slate-800">
                              {item.type === 'cash' ? (
                                <span className="text-emerald-700 font-mono">
                                  💵 ${item.cashAmount.toLocaleString()} كاش
                                </span>
                              ) : (
                                <span className="text-amber-900">
                                  {petDef?.emoji || '🐾'} {petDef?.nameAr || item.pet?.petId || 'Pet'}
                                  {item.pet?.isGolden ? ' · ⭐ ذهبي' : ''}
                                </span>
                              )}
                            </div>
                            <div className="text-[9.5px] font-bold text-slate-500">
                              {formatTransferTime(item.createdAtMs)}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {isIncoming && item.status === 'pending' ? (
                              <button
                                type="button"
                                disabled={claimingId === item.id}
                                onClick={async () => {
                                  if (!onManualClaimTransfer) return;
                                  setClaimingId(item.id);
                                  try {
                                    await onManualClaimTransfer(item.id);
                                  } finally {
                                    setClaimingId(null);
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black cursor-pointer disabled:opacity-50"
                              >
                                {claimingId === item.id ? '...' : 'استلام'}
                              </button>
                            ) : (
                              <span
                                className={`text-[9.5px] font-black px-2 py-0.5 rounded-lg ${
                                  item.status === 'claimed'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {item.status === 'claimed' ? 'تم ✓' : 'معلق'}
                              </span>
                            )}
                            {item.status === 'claimed' && onHideTransfer && (
                              <button
                                type="button"
                                onClick={() => void onHideTransfer(item.id, item.direction)}
                                aria-label="حذف هذا السجل"
                                title="حذف هذا السجل"
                                className="p-1.5 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-300 text-slate-500 hover:text-rose-700 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeSection === 'data' && (
            <div className="space-y-2.5">
              <div className="bg-white border-2 border-amber-300 rounded-2xl shadow-sm divide-y divide-amber-100 overflow-hidden">
                <button
                  type="button"
                  onClick={handleManualSaveClick}
                  className="w-full p-3 hover:bg-sky-50 active:bg-sky-100 flex items-center justify-between gap-2 text-right transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                      <Save className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900">حفظ التقدم يدوياً</div>
                      <div className="text-[10px] font-bold text-slate-500">
                        {isSignedIn ? 'مزامنة فورية مع STARK ID' : 'حفظ في الجهاز'}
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
                  className="w-full p-3 hover:bg-amber-50 active:bg-amber-100 flex items-center justify-between gap-2 text-right transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
                      <Download className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900">نسخة احتياطية (تصدير / استيراد)</div>
                      <div className="text-[10px] font-bold text-slate-500">انسخ كود الحفظ أو استعده</div>
                    </div>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <a
                  href="/infinite-tap-crazygames.zip"
                  download="infinite-tap-crazygames.zip"
                  className="w-full p-3 hover:bg-emerald-50 active:bg-emerald-100 flex items-center justify-between gap-2 text-right transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <Download className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900">تحميل ملفات اللعبة لـ CrazyGames (.zip)</div>
                      <div className="text-[10px] font-bold text-slate-500">
                        حزمة HTML5 جاهزة للرفع والنشر المباشر
                      </div>
                    </div>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                </a>

                <button
                  type="button"
                  disabled={isRefreshing}
                  onClick={async () => {
                    if (!onRefreshGame) {
                      window.location.reload();
                      return;
                    }
                    setIsRefreshing(true);
                    setSaveToast('جاري تحديث اللعبة...');
                    try {
                      await onRefreshGame();
                    } catch {
                      window.location.reload();
                    }
                  }}
                  className="w-full p-3 hover:bg-indigo-50 active:bg-indigo-100 flex items-center justify-between gap-2 text-right transition cursor-pointer disabled:opacity-60"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                      <RefreshCw className={`w-4.5 h-4.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900">تحديث اللعبة</div>
                      <div className="text-[10px] font-bold text-slate-500">جلب أحدث التعديلات</div>
                    </div>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              </div>

              {!showResetConfirm ? (
                <button
                  type="button"
                  onClick={() => setShowResetConfirm(true)}
                  className="w-full min-h-[44px] py-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100 active:scale-[0.98] border-2 border-rose-300 text-rose-700 text-xs font-black transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>إعادة ضبط اللعبة بالكامل</span>
                </button>
              ) : (
                <div className="bg-rose-50 border-2 border-rose-400 rounded-2xl p-3.5 text-center space-y-2">
                  <AlertTriangle className="w-6 h-6 text-rose-600 mx-auto" />
                  <h4 className="text-xs font-black text-rose-950">هل أنت متأكد تماماً؟</h4>
                  <p className="text-[11px] text-rose-700 font-bold">سيتم حذف جميع النقاط والـ Pets نهائياً.</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowResetConfirm(false)}
                      className="flex-1 py-2 rounded-xl bg-white border text-xs font-black text-slate-800 cursor-pointer"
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
                      تأكيد الحذف
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Export / Import Sub-Modal */}
        {showExportImport && (
          <div className="fixed inset-0 z-60 bg-black/80 flex items-center justify-center p-4">
            <div className="bg-[#FFFBEB] border-4 border-amber-400 rounded-3xl max-w-sm w-full p-5 relative shadow-2xl">
              <button
                type="button"
                onClick={() => setShowExportImport(false)}
                className="absolute top-3.5 left-3.5 w-8 h-8 flex items-center justify-center rounded-full bg-amber-200 text-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <h4 className="text-sm font-black text-slate-900 mb-1.5">تصدير / استيراد كود الحفظ</h4>
              <button
                type="button"
                onClick={handleExport}
                className="w-full py-2.5 rounded-xl bg-sky-600 text-white font-black text-xs mb-3 cursor-pointer shadow"
              >
                نسخ كود الحفظ الحالي للحافظة
              </button>
              <textarea
                value={importCode}
                onChange={(e) => setImportCode(e.target.value)}
                placeholder="الصق كود الحفظ هنا..."
                className="w-full bg-white border-2 border-amber-300 rounded-xl p-2.5 text-xs font-mono h-24 mb-3 outline-none"
              />
              <button
                type="button"
                onClick={handleImport}
                className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-black text-xs shadow cursor-pointer"
              >
                تطبيق واستيراد البيانات
              </button>
            </div>
          </div>
        )}

        {showStats && (
          <div className="fixed inset-0 z-60 bg-black/80 flex items-center justify-center p-3">
            <div className="bg-[#FFFBEB] border-4 border-indigo-400 rounded-3xl max-w-[390px] w-full p-4 relative shadow-2xl max-h-[90dvh] flex flex-col">
              <button
                type="button"
                onClick={() => setShowStats(false)}
                className="absolute top-3.5 left-3.5 w-8 h-8 flex items-center justify-center rounded-full bg-amber-200 text-amber-950 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <h4 className="text-sm font-black text-slate-900 mb-3">إحصائياتي وتقييمي</h4>
              <div className="space-y-2.5 mobile-scroll flex-1">
                <div className={`rounded-2xl p-3.5 border-2 text-center ${levelInfo.league.pillBg} ${levelInfo.league.border}`}>
                  <div className="text-3xl mb-1">{levelInfo.league.badge}</div>
                  <div className={`text-sm font-black ${levelInfo.league.pillText}`}>رتبة {levelInfo.league.name}</div>
                </div>
                <div className="bg-white border-2 border-amber-300 rounded-2xl p-3 space-y-2">
                  <div className="flex justify-between text-xs font-black">
                    <span>المستوى: Lv.{levelInfo.level}</span>
                    <span>{levelInfo.progressPercent}%</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span>الكاش المصروف:</span>
                    <span className="font-mono font-black">${cashSpent.toLocaleString()}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowStats(false)}
                className="w-full mt-3 py-2.5 rounded-xl bg-slate-900 text-amber-300 font-black text-xs cursor-pointer"
              >
                رجوع
              </button>
            </div>
          </div>
        )}

        {showSubscription && (
          <div className="fixed inset-0 z-60 bg-black/80 flex items-center justify-center p-3">
            <div className="bg-[#FFFBEB] border-4 border-emerald-400 rounded-3xl max-w-[390px] w-full p-4 relative shadow-2xl space-y-3">
              <button type="button" onClick={() => setShowSubscription(false)} className="absolute top-3.5 left-3.5 w-8 h-8 flex items-center justify-center rounded-full bg-amber-200 text-amber-950 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
              <h4 className="text-sm font-black text-slate-900">اشتراك التكبيس التلقائي</h4>
              <SubscriptionStatusCard
                autoTapEnabled={gameState.autoTapEnabled}
                autoTapExpiresAt={gameState.autoTapExpiresAt}
                onGoToStore={onGoToStore ? () => { setShowSubscription(false); onClose(); onGoToStore(); } : undefined}
              />
              <button type="button" onClick={() => setShowSubscription(false)} className="w-full py-2.5 rounded-xl bg-slate-900 text-amber-300 font-black text-xs cursor-pointer">
                رجوع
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
          isSignedIn={isSignedIn}
          syncStatus={syncStatus}
          lastSavedText={lastSavedText}
          autoTapRunning={autoTapRunning}
          gameState={gameState}
          levelInfo={levelInfo}
          soundEnabled={soundEnabled}
          onOpenAccount={onOpenAccount ? () => { setShowSupport(false); onClose(); onOpenAccount(); } : undefined}
        />

        <AboutGameModal isOpen={showAbout} onClose={() => setShowAbout(false)} />
        <VersionsModal isOpen={showVersions} onClose={() => setShowVersions(false)} />
      </div>
    </div>
  );
};
