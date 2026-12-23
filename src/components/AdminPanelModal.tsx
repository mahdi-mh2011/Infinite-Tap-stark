import React, { useCallback, useEffect, useState } from 'react';
import {
  Crown,
  X,
  RefreshCw,
  DollarSign,
  Coins,
  Search,
  Users,
  Send,
  CheckCircle2,
  AlertCircle,
  Trash2,
  RotateCcw,
  Zap,
  Mail,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  CloudPlayerRecord,
  adminFullResetPlayer,
  adminGiftAutoTapByEmail,
  adminGrantCurrency,
  adminResetCurrencyKeepPets,
  adminResetPlayerPets,
  adminSetAutoTapByUid,
  listAllCloudPlayersForAdmin,
} from '../utils/cloudSave';
import { soundManager } from '../utils/audio';

interface AdminPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
  adminUid: string;
  soundEnabled: boolean;
  onAdminSelfGrant: (nextCash: number, nextPoints: number, nextTotalPointsEarned: number) => void;
  onAdminSelfPetsReset?: () => void;
  onAdminSelfKeepPetsReset?: () => void;
  onAdminSelfFullReset?: () => void;
  onAdminSelfAutoTapChange?: (enabled: boolean) => void;
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  isOpen,
  onClose,
  adminUid,
  soundEnabled,
  onAdminSelfGrant,
  onAdminSelfPetsReset,
  onAdminSelfKeepPetsReset,
  onAdminSelfFullReset,
  onAdminSelfAutoTapChange,
}) => {
  const [players, setPlayers] = useState<CloudPlayerRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isResettingAll, setIsResettingAll] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [confirmKeepPetsResetAll, setConfirmKeepPetsResetAll] = useState(false);
  const [giftEmail, setGiftEmail] = useState('');
  const [isGifting, setIsGifting] = useState(false);
  const [search, setSearch] = useState('');
  const [grantAmounts, setGrantAmounts] = useState<Record<string, { cash: string; points: string }>>({});
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showNotice = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => setFeedback(null), 3000);
  };

  const fetchPlayers = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await listAllCloudPlayersForAdmin();
      setPlayers(list);
    } catch {
      showNotice('error', 'تعذر تحميل قائمة الحسابات. تأكد من صلاحيات الإدارة والإنترنت.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      void fetchPlayers();
    }
  }, [isOpen, fetchPlayers]);

  if (!isOpen) return null;

  const handleGrant = async (player: CloudPlayerRecord, addCash: number, addPoints: number) => {
    if (addCash <= 0 && addPoints <= 0) {
      showNotice('error', 'أدخل مبلغاً أكبر من صفر.');
      return;
    }

    setBusyUid(player.uid);
    try {
      const updated = await adminGrantCurrency(
        player.uid,
        player.cash,
        player.points,
        player.totalPointsEarned,
        addCash,
        addPoints
      );

      setPlayers((prev) =>
        prev.map((p) =>
          p.uid === player.uid
            ? {
                ...p,
                cash: updated.cash,
                points: updated.points,
                totalPointsEarned: updated.totalPointsEarned,
              }
            : p
        )
      );

      if (player.uid === adminUid) {
        onAdminSelfGrant(updated.cash, updated.points, updated.totalPointsEarned);
      }

      soundManager.playExchange(soundEnabled);
      const parts: string[] = [];
      if (addCash > 0) parts.push(`$${addCash.toLocaleString()}`);
      if (addPoints > 0) parts.push(`${addPoints.toLocaleString()} نقطة`);
      showNotice('success', `تم إرسال ${parts.join(' + ')} إلى ${player.displayName}!`);
    } catch {
      showNotice('error', 'تعذر إضافة الرصيد. تأكد من اتصال الإنترنت.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleQuickSelfGrant = async (addCash: number, addPoints: number) => {
    const me = players.find((p) => p.uid === adminUid);
    if (!me) {
      showNotice('error', 'احفظ حسابك أولاً ثم اضغط تحديث.');
      return;
    }
    await handleGrant(me, addCash, addPoints);
  };

  const handleResetOnePlayerPets = async (player: CloudPlayerRecord) => {
    setBusyUid(player.uid);
    try {
      await adminResetPlayerPets(player.uid);
      setPlayers((prev) =>
        prev.map((p) => (p.uid === player.uid ? { ...p, petsCount: 0 } : p))
      );
      if (player.uid === adminUid && onAdminSelfPetsReset) {
        onAdminSelfPetsReset();
      }
      soundManager.playClick(soundEnabled);
      showNotice('success', `تم تصفير Pets لـ ${player.displayName} بنجاح.`);
    } catch {
      showNotice('error', 'تعذر تصفير الـ Pets.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleFullResetOnePlayer = async (player: CloudPlayerRecord) => {
    setBusyUid(player.uid);
    try {
      await adminFullResetPlayer(player.uid);
      setPlayers((prev) =>
        prev.map((p) =>
          p.uid === player.uid
            ? {
                ...p,
                cash: 0,
                points: 0,
                totalPointsEarned: 0,
                petsCount: 0,
                eggsHatched: 0,
              }
            : p
        )
      );
      if (player.uid === adminUid && onAdminSelfFullReset) {
        onAdminSelfFullReset();
      }
      soundManager.playClick(soundEnabled);
      showNotice('success', `تم تصفير حساب ${player.displayName} بالكامل.`);
    } catch {
      showNotice('error', 'تعذر تصفير الحساب.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleFullResetAllPlayers = async () => {
    setIsResettingAll(true);
    try {
      await Promise.all(players.map((p) => adminFullResetPlayer(p.uid)));
      setPlayers((prev) =>
        prev.map((p) => ({
          ...p,
          cash: 0,
          points: 0,
          totalPointsEarned: 0,
          petsCount: 0,
          eggsHatched: 0,
        }))
      );
      if (onAdminSelfFullReset) onAdminSelfFullReset();
      soundManager.playClick(soundEnabled);
      setConfirmResetAll(false);
      showNotice('success', `تم تصفير كل شيء لجميع اللاعبين (${players.length}) بنجاح!`);
    } catch {
      showNotice('error', 'تعذر تصفير بعض الحسابات، حاول تحديث القائمة.');
    } finally {
      setIsResettingAll(false);
    }
  };

  const handleResetCurrencyKeepPetsAll = async () => {
    setIsResettingAll(true);
    try {
      await Promise.all(
        players.map((p) => adminResetCurrencyKeepPets(p.uid, p.equippedPetIds))
      );
      setPlayers((prev) =>
        prev.map((p) => ({
          ...p,
          cash: 0,
          points: 0,
          totalPointsEarned: 0,
          equippedPetIds: p.equippedPetIds.slice(0, 1),
        }))
      );
      if (onAdminSelfKeepPetsReset) onAdminSelfKeepPetsReset();
      soundManager.playClick(soundEnabled);
      setConfirmKeepPetsResetAll(false);
      showNotice('success', `تم تصفير الفلوس والنقاط والمستوى لـ ${players.length} لاعب مع بقاء Pets!`);
    } catch {
      showNotice('error', 'تعذر تصفير بعض الحسابات، حاول تحديث القائمة.');
    } finally {
      setIsResettingAll(false);
    }
  };

  const handleGiftAutoTapEmail = async (enabled: boolean) => {
    const clean = giftEmail.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      showNotice('error', 'أدخل بريداً إلكترونياً صحيحاً.');
      return;
    }
    setIsGifting(true);
    try {
      const updated = await adminGiftAutoTapByEmail(clean, enabled);
      if (!updated) {
        showNotice('error', 'لم يتم العثور على هذا الإيميل. تأكد أن اللاعب سجّل دخوله في اللعبة مرة واحدة على الأقل.');
        return;
      }
      setPlayers((prev) => {
        const exists = prev.some((p) => p.uid === updated.uid);
        return exists
          ? prev.map((p) => (p.uid === updated.uid ? updated : p))
          : [updated, ...prev];
      });
      if (updated.uid === adminUid && onAdminSelfAutoTapChange) {
        onAdminSelfAutoTapChange(enabled);
      }
      soundManager.playExchange(soundEnabled);
      showNotice(
        'success',
        enabled
          ? `تم إهداء اشتراك التكبيس التلقائي إلى ${updated.displayName}!`
          : `تم إلغاء اشتراك التكبيس التلقائي من ${updated.displayName}.`
      );
      if (enabled) setGiftEmail('');
    } catch {
      showNotice('error', 'حدث خطأ أثناء تحديث الاشتراك.');
    } finally {
      setIsGifting(false);
    }
  };

  const handleTogglePlayerAutoTap = async (player: CloudPlayerRecord) => {
    const nextVal = !player.autoTapEnabled;
    setBusyUid(player.uid);
    try {
      await adminSetAutoTapByUid(player.uid, nextVal);
      setPlayers((prev) =>
        prev.map((p) => (p.uid === player.uid ? { ...p, autoTapEnabled: nextVal } : p))
      );
      if (player.uid === adminUid && onAdminSelfAutoTapChange) {
        onAdminSelfAutoTapChange(nextVal);
      }
      soundManager.playExchange(soundEnabled);
      showNotice(
        'success',
        nextVal
          ? `تم تفعيل التكبيس التلقائي لـ ${player.displayName}!`
          : `تم إلغاء التكبيس التلقائي من ${player.displayName}.`
      );
    } catch {
      showNotice('error', 'تعذر تعديل اشتراك التكبيس التلقائي.');
    } finally {
      setBusyUid(null);
    }
  };

  const filtered = players.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.displayName.toLowerCase().includes(q) ||
      p.email.toLowerCase().includes(q) ||
      p.uid.toLowerCase().includes(q)
    );
  });

  const totalCashAll = players.reduce((s, p) => s + p.cash, 0);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-start sm:items-center justify-center p-2.5 overflow-y-auto">
      <div className="bg-[#FEF3C7] border-4 border-amber-500 rounded-3xl max-w-[420px] w-full p-3.5 my-auto relative shadow-2xl max-h-[92dvh] flex flex-col">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق لوحة الإدارة"
          className="absolute top-3 left-3 w-8 h-8 flex items-center justify-center rounded-full bg-amber-200 hover:bg-amber-300 text-amber-950 transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-2.5 pb-2.5 mb-2.5 border-b-2 border-amber-300 shrink-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-300 border-2 border-amber-600/40 text-slate-950 flex items-center justify-center shadow-sm shrink-0">
            <Crown className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1 pl-8">
            <h3 className="text-sm font-black text-slate-900 leading-tight">
              لوحة الإدارة • STARK
            </h3>
            <p className="text-[10px] font-mono font-bold text-amber-800 truncate" dir="ltr">
              {ADMIN_EMAIL}
            </p>
          </div>
        </div>

        {/* Notice Toast */}
        {feedback && (
          <div
            className={`mb-2 rounded-2xl px-3 py-2 border-2 flex items-center gap-2 text-[11px] font-black shrink-0 ${
              feedback.type === 'success'
                ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                : 'bg-rose-100 border-rose-400 text-rose-900'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="mobile-scroll flex-1 min-h-0 space-y-2.5 pb-1">
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-white border-2 border-amber-300 rounded-2xl px-3 py-2 flex items-center gap-2 shadow-sm">
              <Users className="w-4 h-4 text-sky-600 shrink-0" />
              <div>
                <span className="text-[9px] font-bold text-slate-500 block">الحسابات المسجلة</span>
                <span className="text-sm font-black text-slate-900 font-mono">{players.length}</span>
              </div>
            </div>
            <div className="bg-white border-2 border-emerald-300 rounded-2xl px-3 py-2 flex items-center gap-2 shadow-sm">
              <DollarSign className="w-4 h-4 text-emerald-600 shrink-0" />
              <div className="min-w-0">
                <span className="text-[9px] font-bold text-slate-500 block">إجمالي الكاش</span>
                <span className="text-sm font-black text-emerald-700 font-mono truncate block">
                  ${Math.floor(totalCashAll).toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Self-Grant Card for Admin */}
          <div className="bg-gradient-to-l from-amber-100 to-yellow-50 border-2 border-amber-400 rounded-2xl p-2.5 shadow-sm">
            <span className="text-[11px] font-black text-amber-950 block mb-1.5">
              ⚡ شحن سريع لحسابك الإداري:
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                disabled={busyUid === adminUid}
                onClick={() => handleQuickSelfGrant(10000, 0)}
                className="py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-[10px] font-black font-mono cursor-pointer active:scale-95 disabled:opacity-50"
              >
                +$10,000
              </button>
              <button
                type="button"
                disabled={busyUid === adminUid}
                onClick={() => handleQuickSelfGrant(1000000, 0)}
                className="py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black font-mono cursor-pointer active:scale-95 disabled:opacity-50"
              >
                +$1,000,000
              </button>
              <button
                type="button"
                disabled={busyUid === adminUid}
                onClick={() => handleQuickSelfGrant(0, 1000000)}
                className="py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-black font-mono cursor-pointer active:scale-95 disabled:opacity-50"
              >
                +1M نقطة
              </button>
            </div>
          </div>

          {/* Gift Auto-Tap Subscription by Email */}
          <div className="bg-gradient-to-l from-emerald-50 to-teal-50 border-2 border-emerald-400 rounded-2xl p-2.5 shadow-sm space-y-1.5">
            <span className="text-[11px] font-black text-emerald-950 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
              <span>إهداء اشتراك التكبيس التلقائي بالإيميل</span>
            </span>
            <div className="relative">
              <Mail className="w-3.5 h-3.5 text-emerald-700 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                dir="ltr"
                inputMode="email"
                autoCapitalize="none"
                autoCorrect="off"
                value={giftEmail}
                onChange={(e) => setGiftEmail(e.target.value)}
                placeholder="player@email.com"
                className="w-full bg-white border-2 border-emerald-300 focus:border-emerald-500 rounded-xl pr-8 pl-2.5 py-1.5 text-[11px] font-bold text-slate-900 outline-none text-left"
              />
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                disabled={isGifting}
                onClick={() => handleGiftAutoTapEmail(true)}
                className="col-span-2 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-black cursor-pointer active:scale-95 disabled:opacity-50 flex items-center justify-center gap-1"
              >
                <Zap className="w-3.5 h-3.5 fill-amber-300 text-amber-200" />
                <span>{isGifting ? 'جاري الإهداء...' : 'إهداء تفعيل الاشتراك'}</span>
              </button>
              <button
                type="button"
                disabled={isGifting}
                onClick={() => handleGiftAutoTapEmail(false)}
                className="py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-[10.5px] font-black cursor-pointer active:scale-95 disabled:opacity-50"
              >
                إلغاء
              </button>
            </div>
          </div>

          {/* Global Reset Controls */}
          <div className="space-y-1.5">
            {!confirmKeepPetsResetAll ? (
              <button
                type="button"
                disabled={isResettingAll || players.length === 0}
                onClick={() => setConfirmKeepPetsResetAll(true)}
                className="w-full py-2 rounded-2xl bg-amber-100 hover:bg-amber-200 border-2 border-amber-400 text-amber-950 text-[10.5px] font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>تصفير الفلوس والنقاط والمستوى (مع بقاء Pets)</span>
              </button>
            ) : (
              <div className="bg-amber-50 border-2 border-amber-500 rounded-2xl p-2.5 text-center space-y-2">
                <p className="text-[11px] font-black text-amber-950">
                  تأكيد تصفير الفلوس والنقاط والمستوى لـ ({players.length}) لاعب مع الإبقاء على Pets؟
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmKeepPetsResetAll(false)}
                    className="py-1.5 rounded-xl bg-slate-200 text-slate-800 text-[11px] font-black cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    disabled={isResettingAll}
                    onClick={handleResetCurrencyKeepPetsAll}
                    className="py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-black cursor-pointer disabled:opacity-50"
                  >
                    {isResettingAll ? 'جاري التصفير...' : 'تأكيد (مع بقاء Pets)'}
                  </button>
                </div>
              </div>
            )}

            {!confirmResetAll ? (
              <button
                type="button"
                disabled={isResettingAll || players.length === 0}
                onClick={() => setConfirmResetAll(true)}
                className="w-full py-2 rounded-2xl bg-rose-100 hover:bg-rose-200 border-2 border-rose-400 text-rose-800 text-[10.5px] font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>تصفير كل شيء لجميع اللاعبين ({players.length})</span>
              </button>
            ) : (
              <div className="bg-rose-50 border-2 border-rose-500 rounded-2xl p-2.5 text-center space-y-2">
                <p className="text-[11px] font-black text-rose-900">
                  تأكيد تصفير النقاط والفلوس و Pets والمستويات لجميع الحسابات؟
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmResetAll(false)}
                    className="py-1.5 rounded-xl bg-slate-200 text-slate-800 text-[11px] font-black cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    disabled={isResettingAll}
                    onClick={handleFullResetAllPlayers}
                    className="py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black cursor-pointer disabled:opacity-50"
                  >
                    {isResettingAll ? 'جاري التصفير...' : 'تأكيد التصفير الكامل'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Search & Refresh */}
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث بالاسم أو الإيميل..."
                className="w-full bg-white border-2 border-amber-300 focus:border-amber-500 rounded-xl pr-8 pl-2.5 py-1.5 text-[11px] font-bold text-slate-900 outline-none"
              />
            </div>
            <button
              type="button"
              onClick={fetchPlayers}
              disabled={isLoading}
              aria-label="تحديث القائمة"
              className="p-2 rounded-xl bg-white hover:bg-amber-100 border-2 border-amber-300 text-amber-800 cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Registered Accounts List */}
          {isLoading && players.length === 0 ? (
            <div className="text-center py-6 text-xs font-bold text-amber-900">
              جاري تحميل الحسابات المسجلة...
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white border-2 border-amber-200 rounded-2xl p-4 text-center text-xs font-bold text-slate-500">
              لا توجد حسابات مطابقة حالياً.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filtered.map((player) => {
                const isMe = player.uid === adminUid;
                const custom = grantAmounts[player.uid] || { cash: '100000', points: '' };
                const isBusy = busyUid === player.uid;

                return (
                  <div
                    key={player.uid}
                    className={`bg-white border-2 rounded-2xl p-3 shadow-sm ${
                      isMe ? 'border-amber-500 ring-1 ring-amber-300' : 'border-amber-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-xs font-black text-slate-900 truncate">
                            {player.displayName}
                          </h4>
                          {isMe && (
                            <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[8px] font-black shrink-0">
                              أنت
                            </span>
                          )}
                          {player.autoTapEnabled && (
                            <span className="px-1.5 py-0.5 rounded-full bg-emerald-500 text-white text-[8px] font-black shrink-0 flex items-center gap-0.5">
                              <Zap className="w-2.5 h-2.5 fill-amber-300" />
                              تلقائي
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] font-mono text-slate-500 truncate" dir="ltr">
                          {player.email || player.uid}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-[9px] font-bold bg-sky-50 border border-sky-200 text-sky-800 px-2 py-0.5 rounded-lg">
                          🐾 {player.petsCount}
                        </span>
                        {player.petsCount > 0 && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleResetOnePlayerPets(player)}
                            title="تصفير Pets هذا اللاعب"
                            aria-label="تصفير Pets"
                            className="p-1 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-800 cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleFullResetOnePlayer(player)}
                          title="تصفير حساب هذا اللاعب بالكامل"
                          aria-label="تصفير الحساب بالكامل"
                          className="p-1 rounded-lg bg-rose-100 hover:bg-rose-200 border border-rose-300 text-rose-700 cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Player Auto-Tap Gift Toggle */}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleTogglePlayerAutoTap(player)}
                      className={`w-full py-1.5 mb-2 rounded-xl text-[10px] font-black flex items-center justify-center gap-1 cursor-pointer active:scale-[0.98] disabled:opacity-50 border ${
                        player.autoTapEnabled
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-800 hover:bg-emerald-100'
                          : 'bg-sky-50 border-sky-300 text-sky-800 hover:bg-sky-100'
                      }`}
                    >
                      <Zap className={`w-3 h-3 ${player.autoTapEnabled ? 'fill-amber-400 text-amber-500' : ''}`} />
                      <span>
                        {player.autoTapEnabled
                          ? 'إلغاء اشتراك التكبيس التلقائي'
                          : 'إهداء اشتراك التكبيس التلقائي'}
                      </span>
                    </button>

                    {/* Player Balances */}
                    <div className="grid grid-cols-2 gap-1.5 mb-2 text-[10.5px] font-mono font-black">
                      <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-2 py-1 flex items-center gap-1 text-emerald-800">
                        <DollarSign className="w-3 h-3 shrink-0" />
                        <span className="truncate">${Math.floor(player.cash).toLocaleString()}</span>
                      </div>
                      <div className="bg-amber-50 border border-amber-200 rounded-xl px-2 py-1 flex items-center gap-1 text-amber-800">
                        <Coins className="w-3 h-3 shrink-0" />
                        <span className="truncate">{Math.floor(player.points).toLocaleString()}</span>
                      </div>
                    </div>

                    {/* Quick Grant Buttons */}
                    <div className="grid grid-cols-3 gap-1 mb-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleGrant(player, 10000, 0)}
                        className="py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 text-emerald-900 text-[10px] font-black font-mono cursor-pointer active:scale-95 disabled:opacity-50"
                      >
                        +$10K
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleGrant(player, 1000000, 0)}
                        className="py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white text-[10px] font-black font-mono cursor-pointer active:scale-95 disabled:opacity-50"
                      >
                        +$1M
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleGrant(player, 0, 1000000)}
                        className="py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-black font-mono cursor-pointer active:scale-95 disabled:opacity-50"
                      >
                        +1M نقطة
                      </button>
                    </div>

                    {/* Custom Grant Row */}
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={custom.cash}
                        onChange={(e) =>
                          setGrantAmounts((prev) => ({
                            ...prev,
                            [player.uid]: { ...custom, cash: e.target.value },
                          }))
                        }
                        placeholder="فلوس $"
                        className="flex-1 min-w-0 bg-emerald-50 border border-emerald-300 rounded-lg px-2 py-1 text-[10px] font-mono font-bold text-slate-900 outline-none"
                      />
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={custom.points}
                        onChange={(e) =>
                          setGrantAmounts((prev) => ({
                            ...prev,
                            [player.uid]: { ...custom, points: e.target.value },
                          }))
                        }
                        placeholder="نقاط"
                        className="flex-1 min-w-0 bg-amber-50 border border-amber-300 rounded-lg px-2 py-1 text-[10px] font-mono font-bold text-slate-900 outline-none"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleGrant(
                            player,
                            Math.max(0, Math.floor(Number(custom.cash) || 0)),
                            Math.max(0, Math.floor(Number(custom.points) || 0))
                          )
                        }
                        className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 text-[10px] font-black flex items-center gap-1 cursor-pointer active:scale-95 shrink-0 disabled:opacity-50"
                      >
                        <Send className="w-3 h-3" />
                        <span>إعطاء</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
