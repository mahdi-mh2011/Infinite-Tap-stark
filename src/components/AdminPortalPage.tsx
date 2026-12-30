import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import {
  Shield,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  Users,
  Zap,
  Ban,
  CheckCircle2,
  DollarSign,
  Coins,
  RefreshCw,
  LogOut,
  Gamepad2,
  Search,
  Lock,
  Unlock,
  Mail,
  RotateCcw,
  Trash2,
  AlertTriangle,
  Sparkles,
  Loader2,
  X,
  Copy,
  MessageSquare,
  Send,
  Headphones,
  Gift,
  Eye,
  KeyRound,
  Award,
  Clock,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { PET_DEFINITIONS } from '../data/pets';
import {
  ADMIN_EMAIL,
  CloudPlayerFullDossier,
  CloudPlayerRecord,
  DEFAULT_MAINTENANCE_MESSAGE,
  PlayerBanRecord,
  SiteConfigState,
  SupportTicketRecord,
  adminFindPlayerByEmail,
  adminFullResetPlayer,
  adminGiftInfinityTabOneByEmail,
  adminGiftPetByEmail,
  adminGiftPetByUid,
  adminGrantCurrency,
  adminListSupportTickets,
  adminLookupPlayerFullByStarkIdOrQuery,
  adminReplySupportTicket,
  adminSubscribeAllBans,
  adminSubscribeSupportTickets,
  adminResetCurrencyKeepPets,
  adminResetPlayerPets,
  adminSetInfinityTabOneByUid,
  adminSetPlayerBan,
  adminUpdateSiteConfig,
  isAdminUser,
  listAllCloudPlayersForAdmin,
  subscribeSiteConfig,
} from '../utils/cloudSave';
import { getLevelInfo } from '../utils/level';
import {
  INFINITY_TAB_ONE_NAME,
  SubscriptionDurationKey,
  computeExpiryFromDuration,
  getAutoTapSubscriptionInfo,
} from '../utils/subscription';

interface AdminPortalPageProps {
  user: FirebaseUser | null;
  authReady: boolean;
  onOpenGame: () => void;
}

type PlayerFilter = 'all' | 'subscribed' | 'banned';

type PendingConfirm =
  | { type: 'global_keep_pets' }
  | { type: 'global_full_reset' }
  | { type: 'player_reset_pets'; player: CloudPlayerRecord }
  | { type: 'player_full_reset'; player: CloudPlayerRecord }
  | null;

interface ToastState {
  kind: 'success' | 'error';
  message: string;
}

export const AdminPortalPage: React.FC<AdminPortalPageProps> = ({
  user,
  authReady,
  onOpenGame,
}) => {
  const isVerifiedOwner = isAdminUser(user);

  const [players, setPlayers] = useState<CloudPlayerRecord[]>([]);
  const [bansMap, setBansMap] = useState<Record<string, PlayerBanRecord>>({});
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [ticketLoadError, setTicketLoadError] = useState<string | null>(null);
  const [loadingPlayers, setLoadingPlayers] = useState(false);
  const [ticketReplyDrafts, setTicketReplyDrafts] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Site open/close (maintenance mode)
  const [siteConfig, setSiteConfig] = useState<SiteConfigState>({
    isClosed: false,
    maintenanceMessage: DEFAULT_MAINTENANCE_MESSAGE,
  });
  const [isClosedDraft, setIsClosedDraft] = useState(false);
  const [messageDraft, setMessageDraft] = useState(DEFAULT_MAINTENANCE_MESSAGE);
  const [savingConfig, setSavingConfig] = useState(false);
  const configSyncedRef = React.useRef(false);

  // Quick actions by email
  const [quickEmail, setQuickEmail] = useState('');
  const [quickCash, setQuickCash] = useState('500');
  const [quickPoints, setQuickPoints] = useState('10000');
  const [quickBanReason, setQuickBanReason] = useState('');
  const [giftDuration, setGiftDuration] = useState<SubscriptionDurationKey>('month');
  const [quickPetId, setQuickPetId] = useState<string>('minecraft_steve');
  const [quickPetGolden, setQuickPetGolden] = useState(false);

  // Search & filter
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<PlayerFilter>('all');

  // Inline per-player custom gift & ban reason editors
  const [playerCashInputs, setPlayerCashInputs] = useState<Record<string, string>>({});
  const [playerPointsInputs, setPlayerPointsInputs] = useState<Record<string, string>>({});
  const [playerPetInputs, setPlayerPetInputs] = useState<Record<string, string>>({});
  const [banEditorUid, setBanEditorUid] = useState<string | null>(null);
  const [banEditorReason, setBanEditorReason] = useState('');
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);

  // Full STARK ID / Game ID Player Dossier Lookup
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [inspectedDossier, setInspectedDossier] = useState<CloudPlayerFullDossier | null>(null);

  const showToast = useCallback((kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => {
      setToast((prev) => (prev && prev.message === message ? null : prev));
    }, 3500);
  }, []);

  // Subscribe to site maintenance config
  useEffect(() => {
    const unsubscribe = subscribeSiteConfig((cfg) => {
      setSiteConfig(cfg);
      if (!configSyncedRef.current) {
        setIsClosedDraft(cfg.isClosed);
        setMessageDraft(cfg.maintenanceMessage);
        configSyncedRef.current = true;
      }
    });
    return unsubscribe;
  }, []);

  const loadPlayers = useCallback(async () => {
    if (!isVerifiedOwner) return;
    setLoadingPlayers(true);
    try {
      const list = await listAllCloudPlayersForAdmin();
      setPlayers(list);
    } catch {
      showToast('error', 'تعذر تحميل قائمة الحسابات من قاعدة البيانات.');
    }
    try {
      const ticketList = await adminListSupportTickets();
      setTickets(ticketList);
      setTicketLoadError(null);
    } catch {
      setTicketLoadError('تعذر تحميل تذاكر الدعم من قاعدة البيانات. تحقق من قواعد الأمان أو الصلاحيات.');
    } finally {
      setLoadingPlayers(false);
    }
  }, [isVerifiedOwner, showToast]);

  useEffect(() => {
    if (!isVerifiedOwner) return;
    void loadPlayers();
    const unsubscribeTickets = adminSubscribeSupportTickets(
      (ticketList) => {
        setTickets(ticketList);
        setTicketLoadError(null);
      },
      () => {
        setTicketLoadError('تعذر المزامنة اللحظية لتذاكر الدعم. اضغط تحديث التذاكر.');
      }
    );
    const unsubscribeBans = adminSubscribeAllBans((banList) => {
      const nextMap: Record<string, PlayerBanRecord> = {};
      for (const b of banList) {
        nextMap[b.uid] = b;
      }
      setBansMap(nextMap);
    });
    return () => {
      unsubscribeTickets();
      unsubscribeBans();
    };
  }, [isVerifiedOwner, loadPlayers]);

  const handleAdminSignIn = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      setAuthError('تعذر تسجيل الدخول بحساب Google. حاول مرة أخرى.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setPlayers([]);
      setTickets([]);
      configSyncedRef.current = false;
    } catch {
      showToast('error', 'حدث خطأ أثناء تسجيل الخروج.');
    }
  };

  const handleReplyTicket = async (
    ticket: SupportTicketRecord,
    status: 'replied' | 'closed' = 'replied'
  ) => {
    const draft = (ticketReplyDrafts[ticket.id] ?? ticket.adminReply).trim().slice(0, 1000);
    if (status === 'replied' && !draft) {
      showToast('error', 'يرجى كتابة رد الموظف قبل الإرسال.');
      return;
    }
    setBusyKey(`ticket_${ticket.id}`);
    try {
      await adminReplySupportTicket(ticket.id, draft, status);
      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticket.id
            ? { ...t, adminReply: draft, status, updatedAtMs: Date.now() }
            : t
        )
      );
      setTicketReplyDrafts((prev) => ({ ...prev, [ticket.id]: '' }));
      showToast(
        'success',
        status === 'closed'
          ? `تم إغلاق تذكرة ${ticket.name}.`
          : `تم إرسال رد الإدارة إلى ${ticket.name}.`
      );
    } catch {
      showToast('error', 'تعذر إرسال الرد على التذكرة.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveSiteConfig = async (nextClosed?: boolean) => {
    const closedValue = typeof nextClosed === 'boolean' ? nextClosed : isClosedDraft;
    const msg = (messageDraft.trim() || DEFAULT_MAINTENANCE_MESSAGE).slice(0, 300);
    setSavingConfig(true);
    try {
      await adminUpdateSiteConfig(closedValue, msg);
      setIsClosedDraft(closedValue);
      setMessageDraft(msg);
      showToast(
        'success',
        closedValue ? 'تم إغلاق الموقع (وضع الصيانة مفعل).' : 'تم فتح الموقع لجميع اللاعبين.'
      );
    } catch {
      showToast('error', 'فشل حفظ حالة الموقع. تحقق من الصلاحيات.');
    } finally {
      setSavingConfig(false);
    }
  };

  const patchPlayerLocal = (uid: string, patch: Partial<CloudPlayerRecord>) => {
    setPlayers((prev) => prev.map((p) => (p.uid === uid ? { ...p, ...patch } : p)));
    setInspectedDossier((prev) => (prev && prev.uid === uid ? { ...prev, ...patch } : prev));
  };

  const handleLookupDossier = async (overrideQuery?: string) => {
    const raw = (typeof overrideQuery === 'string' ? overrideQuery : lookupQuery).trim();
    if (!raw) {
      setLookupError('أدخل رقم STARK ID (4 أرقام) أو ايدي اللعبة (6 أرقام) أو البريد الإلكتروني.');
      return;
    }
    setLookupLoading(true);
    setLookupError(null);
    try {
      const dossier = await adminLookupPlayerFullByStarkIdOrQuery(raw);
      if (!dossier) {
        setLookupError('لم يتم العثور على أي لاعب مطابق لهذا المعرف في قاعدة البيانات.');
        return;
      }
      setInspectedDossier(dossier);
    } catch {
      setLookupError('تعذر جلب معلومات اللاعب الآن. حاول مرة أخرى.');
    } finally {
      setLookupLoading(false);
    }
  };

  const parseAmount = (raw: string, max: number): number => {
    const n = Number(String(raw).replace(/,/g, '').trim());
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.min(max, Math.round(n * 100) / 100);
  };

  // --- Quick Actions by Email ---
  const handleQuickAutoTap = async (enabled: boolean) => {
    const clean = quickEmail.trim().toLowerCase();
    if (!clean) {
      showToast('error', 'يرجى إدخال البريد الإلكتروني أولاً.');
      return;
    }
    setBusyKey(enabled ? 'quick_autotap_on' : 'quick_autotap_off');
    try {
      const updated = await adminGiftInfinityTabOneByEmail(clean, enabled, giftDuration);
      if (!updated) {
        showToast('error', 'لم يتم العثور على حساب بهذا البريد الإلكتروني.');
        return;
      }
      setPlayers((prev) => {
        const exists = prev.some((p) => p.uid === updated.uid);
        if (exists) return prev.map((p) => (p.uid === updated.uid ? updated : p));
        return [updated, ...prev];
      });
      showToast(
        'success',
        enabled
          ? `تم إهداء اشتراك ${INFINITY_TAB_ONE_NAME} (صوت الشات + تلقائي + $1,000) إلى ${updated.displayName}`
          : `تم إلغاء اشتراك ${INFINITY_TAB_ONE_NAME} عن ${updated.displayName}`
      );
    } catch {
      showToast('error', `تعذر تحديث اشتراك ${INFINITY_TAB_ONE_NAME}.`);
    } finally {
      setBusyKey(null);
    }
  };

  const handleQuickCurrency = async (kind: 'cash' | 'points') => {
    const clean = quickEmail.trim().toLowerCase();
    if (!clean) {
      showToast('error', 'يرجى إدخال البريد الإلكتروني أولاً.');
      return;
    }
    const addCash = kind === 'cash' ? parseAmount(quickCash, 100000000) : 0;
    const addPoints = kind === 'points' ? parseAmount(quickPoints, 10000000000) : 0;
    if (addCash <= 0 && addPoints <= 0) {
      showToast('error', 'يرجى إدخال مبلغ صحيح أكبر من صفر.');
      return;
    }
    setBusyKey(kind === 'cash' ? 'quick_cash' : 'quick_points');
    try {
      const target = await adminFindPlayerByEmail(clean);
      if (!target) {
        showToast('error', 'لم يتم العثور على حساب بهذا البريد الإلكتروني.');
        return;
      }
      const next = await adminGrantCurrency(
        target.uid,
        target.cash,
        target.points,
        target.totalPointsEarned,
        addCash,
        addPoints
      );
      patchPlayerLocal(target.uid, {
        cash: next.cash,
        points: next.points,
        totalPointsEarned: next.totalPointsEarned,
      });
      showToast(
        'success',
        kind === 'cash'
          ? `تم إهداء $${addCash.toLocaleString()} إلى ${target.displayName}`
          : `تم إهداء ${addPoints.toLocaleString()} نقطة إلى ${target.displayName}`
      );
    } catch {
      showToast('error', 'تعذر إهداء الرصيد. حاول مرة أخرى.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleQuickBan = async (banned: boolean) => {
    const clean = quickEmail.trim().toLowerCase();
    if (!clean) {
      showToast('error', 'يرجى إدخال البريد الإلكتروني أولاً.');
      return;
    }
    setBusyKey(banned ? 'quick_ban' : 'quick_unban');
    try {
      const target = await adminFindPlayerByEmail(clean);
      if (!target) {
        showToast('error', 'لم يتم العثور على حساب بهذا البريد الإلكتروني.');
        return;
      }
      const reason = banned ? quickBanReason.trim().slice(0, 200) : '';
      await adminSetPlayerBan(target.uid, banned, reason);
      patchPlayerLocal(target.uid, { banned, banReason: reason });
      showToast(
        'success',
        banned
          ? `تم حظر اللاعب ${target.displayName} من الشات (مشاهدة فقط) بنجاح.`
          : `تم فك حظر الشات عن ${target.displayName} بنجاح.`
      );
    } catch {
      showToast('error', 'تعذر تحديث حالة حظر الشات.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleQuickGiftPet = async () => {
    const clean = quickEmail.trim().toLowerCase();
    if (!clean) {
      showToast('error', 'يرجى إدخال البريد الإلكتروني أولاً.');
      return;
    }
    setBusyKey('quick_gift_pet');
    try {
      const updated = await adminGiftPetByEmail(clean, quickPetId, quickPetGolden);
      if (!updated) {
        showToast('error', 'لم يتم العثور على حساب بهذا البريد الإلكتروني.');
        return;
      }
      setPlayers((prev) => {
        const exists = prev.some((p) => p.uid === updated.uid);
        if (exists) return prev.map((p) => (p.uid === updated.uid ? updated : p));
        return [updated, ...prev];
      });
      const petDef = PET_DEFINITIONS.find((p) => p.id === quickPetId);
      showToast(
        'success',
        `تم إهداء ${petDef?.nameAr || quickPetId}${quickPetGolden ? ' الذهبي ⭐' : ''} إلى ${updated.displayName}`
      );
    } catch {
      showToast('error', 'تعذر إهداء الـ Pet للاعب.');
    } finally {
      setBusyKey(null);
    }
  };

  const handlePlayerGiftPet = async (player: CloudPlayerRecord) => {
    const petId = playerPetInputs[player.uid] || quickPetId;
    setBusyKey(`pet_${player.uid}`);
    try {
      const res = await adminGiftPetByUid(player.uid, petId, false);
      patchPlayerLocal(player.uid, { petsCount: res.petsCount });
      const petDef = PET_DEFINITIONS.find((p) => p.id === petId);
      showToast('success', `تم إهداء ${petDef?.nameAr || petId} إلى ${player.displayName}.`);
    } catch {
      showToast('error', 'تعذر إهداء الـ Pet للاعب.');
    } finally {
      setBusyKey(null);
    }
  };

  // --- Per-player actions ---
  const handlePlayerGrant = async (
    player: CloudPlayerRecord,
    addCash: number,
    addPoints: number
  ) => {
    if (addCash <= 0 && addPoints <= 0) {
      showToast('error', 'أدخل قيمة أكبر من صفر.');
      return;
    }
    setBusyKey(`grant_${player.uid}`);
    try {
      const next = await adminGrantCurrency(
        player.uid,
        player.cash,
        player.points,
        player.totalPointsEarned,
        addCash,
        addPoints
      );
      patchPlayerLocal(player.uid, {
        cash: next.cash,
        points: next.points,
        totalPointsEarned: next.totalPointsEarned,
      });
      if (addCash > 0) setPlayerCashInputs((prev) => ({ ...prev, [player.uid]: '' }));
      if (addPoints > 0) setPlayerPointsInputs((prev) => ({ ...prev, [player.uid]: '' }));
      showToast('success', `تم إهداء الرصيد إلى ${player.displayName}.`);
    } catch {
      showToast('error', 'فشل إهداء الرصيد للاعب.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleAutoTap = async (player: CloudPlayerRecord) => {
    const isCurrentlyActive = Boolean(player.infinityTabOneEnabled || player.autoTapEnabled);
    const next = !isCurrentlyActive;
    const baseExpiry = player.infinityTabOneExpiresAt ?? player.autoTapExpiresAt;
    const expiresAt = next ? computeExpiryFromDuration(giftDuration, baseExpiry) : null;
    setBusyKey(`auto_${player.uid}`);
    try {
      await adminSetInfinityTabOneByUid(player.uid, next, expiresAt, next);
      patchPlayerLocal(player.uid, {
        cash: next ? Math.round((player.cash + 1000) * 100) / 100 : player.cash,
        autoTapEnabled: next,
        autoTapExpiresAt: expiresAt,
        infinityTabOneEnabled: next,
        infinityTabOneExpiresAt: expiresAt,
      });
      showToast(
        'success',
        next
          ? `تم تفعيل ${INFINITY_TAB_ONE_NAME} لـ ${player.displayName}.`
          : `تم إلغاء ${INFINITY_TAB_ONE_NAME} عن ${player.displayName}.`
      );
    } catch {
      showToast('error', 'فشل تعديل الاشتراك.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleConfirmBan = async (player: CloudPlayerRecord) => {
    const reason = banEditorReason.trim().slice(0, 200);
    setBusyKey(`ban_${player.uid}`);
    try {
      await adminSetPlayerBan(player.uid, true, reason);
      patchPlayerLocal(player.uid, { banned: true, banReason: reason });
      setBanEditorUid(null);
      setBanEditorReason('');
      showToast('success', `تم حظر ${player.displayName} من الشات (مشاهدة فقط).`);
    } catch {
      showToast('error', 'فشل حظر اللاعب من الشات.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleUnban = async (player: CloudPlayerRecord) => {
    setBusyKey(`ban_${player.uid}`);
    try {
      await adminSetPlayerBan(player.uid, false, '');
      patchPlayerLocal(player.uid, { banned: false, banReason: '' });
      showToast('success', `تم فك حظر الشات عن ${player.displayName}.`);
    } catch {
      showToast('error', 'فشل فك حظر الشات.');
    } finally {
      setBusyKey(null);
    }
  };

  // --- Confirmed destructive actions ---
  const executePendingConfirm = async () => {
    if (!pendingConfirm) return;
    const action = pendingConfirm;
    setPendingConfirm(null);

    if (action.type === 'player_reset_pets') {
      setBusyKey(`pets_${action.player.uid}`);
      try {
        await adminResetPlayerPets(action.player.uid);
        patchPlayerLocal(action.player.uid, { petsCount: 0, equippedPetIds: [] });
        showToast('success', `تم تصفير Pets لـ ${action.player.displayName}.`);
      } catch {
        showToast('error', 'فشل تصفير Pets.');
      } finally {
        setBusyKey(null);
      }
      return;
    }

    if (action.type === 'player_full_reset') {
      setBusyKey(`reset_${action.player.uid}`);
      try {
        await adminFullResetPlayer(action.player.uid);
        patchPlayerLocal(action.player.uid, {
          cash: 0,
          points: 0,
          totalPointsEarned: 0,
          petsCount: 0,
          equippedPetIds: [],
          eggsHatched: 0,
        });
        showToast('success', `تم تصفير حساب ${action.player.displayName} بالكامل.`);
      } catch {
        showToast('error', 'فشل تصفير الحساب.');
      } finally {
        setBusyKey(null);
      }
      return;
    }

    if (action.type === 'global_keep_pets') {
      setBusyKey('global_keep_pets');
      try {
        for (const p of players) {
          await adminResetCurrencyKeepPets(p.uid, p.equippedPetIds);
        }
        setPlayers((prev) =>
          prev.map((p) => ({
            ...p,
            cash: 0,
            points: 0,
            totalPointsEarned: 0,
            equippedPetIds: p.equippedPetIds.slice(0, 1),
          }))
        );
        showToast('success', 'تم تصفير الفلوس والنقاط والمستوى مع بقاء Pets للجميع.');
      } catch {
        showToast('error', 'حدث خطأ أثناء التصفير الجماعي.');
      } finally {
        setBusyKey(null);
      }
      return;
    }

    if (action.type === 'global_full_reset') {
      setBusyKey('global_full_reset');
      try {
        for (const p of players) {
          await adminFullResetPlayer(p.uid);
        }
        setPlayers((prev) =>
          prev.map((p) => ({
            ...p,
            cash: 0,
            points: 0,
            totalPointsEarned: 0,
            petsCount: 0,
            equippedPetIds: [],
            eggsHatched: 0,
          }))
        );
        showToast('success', 'تم تصفير جميع الحسابات بالكامل.');
      } catch {
        showToast('error', 'حدث خطأ أثناء التصفير الشامل.');
      } finally {
        setBusyKey(null);
      }
    }
  };

  // --- Computed Stats & Filtering (including live /bans/{uid} records from Magic AI) ---
  const mergedPlayers = useMemo(() => {
    const byUid = new Map<string, CloudPlayerRecord>();
    for (const p of players) {
      const banDoc = bansMap[p.uid];
      const effectiveBanned = Boolean(banDoc?.banned);
      const effectiveReason = banDoc?.banned ? banDoc.reason || '' : '';
      byUid.set(p.uid, {
        ...p,
        banned: effectiveBanned,
        banReason: effectiveReason,
      });
    }
    for (const ban of Object.values(bansMap)) {
      if (ban.banned && !byUid.has(ban.uid)) {
        byUid.set(ban.uid, {
          uid: ban.uid,
          starkId: '',
          privateStarkId: '',
          displayName: ban.displayName || 'لاعب محظور',
          email: ban.email || '',
          points: 0,
          totalPointsEarned: 0,
          cash: 0,
          petsCount: 0,
          equippedPetIds: [],
          eggsHatched: 0,
          autoTapEnabled: false,
          autoTapExpiresAt: null,
          banned: true,
          banReason: ban.reason,
          updatedAtMs: ban.updatedAtMs,
        });
      }
    }
    return Array.from(byUid.values());
  }, [players, bansMap]);

  const stats = useMemo(() => {
    let subscribed = 0;
    let banned = 0;
    let totalCash = 0;
    for (const p of mergedPlayers) {
      if (p.autoTapEnabled) subscribed += 1;
      if (p.banned) banned += 1;
      totalCash += p.cash;
    }
    return {
      totalAccounts: mergedPlayers.length,
      subscribed,
      banned,
      totalCash: Math.round(totalCash * 100) / 100,
    };
  }, [mergedPlayers]);

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const cleanNum = q.replace(/^#/, '');
    return mergedPlayers.filter((p) => {
      if (filter === 'subscribed' && !p.autoTapEnabled) return false;
      if (filter === 'banned' && !p.banned) return false;
      if (!q) return true;
      return (
        p.displayName.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.uid.toLowerCase().includes(q) ||
        (p.starkId && p.starkId.toLowerCase().includes(cleanNum)) ||
        (p.privateStarkId && p.privateStarkId.toLowerCase().includes(cleanNum))
      );
    });
  }, [mergedPlayers, searchQuery, filter]);

  // --- Loading Gate ---
  if (!authReady) {
    return (
      <div
        dir="rtl"
        className="min-h-[100dvh] bg-slate-950 text-slate-100 flex items-center justify-center p-4"
      >
        <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-2xl px-5 py-4">
          <Loader2 className="w-5 h-5 text-amber-400 animate-spin" />
          <span className="text-sm font-bold text-slate-200">جاري التحقق من الجلسة...</span>
        </div>
      </div>
    );
  }

  // --- Sign-In Gate ---
  if (!user) {
    return (
      <div
        dir="rtl"
        className="min-h-[100dvh] bg-slate-950 text-slate-100 flex items-center justify-center p-4"
      >
        <div className="w-full max-w-md bg-slate-900 border border-amber-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl">
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-300 text-slate-950 flex items-center justify-center shadow-lg shadow-amber-500/20 mb-4">
              <Shield className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-black text-white tracking-tight">STARK Admin Portal</h1>
            <p className="text-xs font-semibold text-slate-400 mt-1">
              الموقع الخاص لإدارة حسابات Infinite Tap والاشتراكات والحظر
            </p>
          </div>

          {authError && (
            <div className="mb-4 rounded-2xl bg-rose-950/60 border border-rose-500/40 px-4 py-3 text-xs font-bold text-rose-200 text-center">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={handleAdminSignIn}
            disabled={authLoading}
            className="w-full py-3.5 px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.99] text-slate-950 font-black text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
          >
            {authLoading ? (
              <Loader2 className="w-4.5 h-4.5 animate-spin" />
            ) : (
              <ShieldCheck className="w-4.5 h-4.5" />
            )}
            <span>تسجيل دخول المالك عبر Google</span>
          </button>

          <p className="text-[11px] text-slate-500 text-center mt-4 font-semibold">
            الدخول مقصور حصرياً على حساب المالك الموثّق ({ADMIN_EMAIL})
          </p>

          <button
            type="button"
            onClick={onOpenGame}
            className="w-full mt-5 py-2.5 px-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Gamepad2 className="w-4 h-4 text-amber-400" />
            <span>العودة إلى اللعبة</span>
          </button>
        </div>
      </div>
    );
  }

  // --- Access Denied Gate ---
  if (!isVerifiedOwner) {
    return (
      <div
        dir="rtl"
        className="min-h-[100dvh] bg-slate-950 text-slate-100 flex items-center justify-center p-4"
      >
        <div className="w-full max-w-md bg-slate-900 border border-rose-500/40 rounded-3xl p-6 sm:p-8 shadow-2xl text-center">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-400 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="text-lg font-black text-white">هذه اللوحة مخصصة للمالك فقط</h1>
          <p className="text-xs text-slate-400 font-semibold mt-2 leading-relaxed">
            أنت مسجل الدخول حالياً بحساب{' '}
            <span className="text-slate-200 font-mono" dir="ltr">
              {user.email || 'غير معروف'}
            </span>
            ، وهذا الحساب لا يملك صلاحية إدارة الموقع.
          </p>

          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <LogOut className="w-4 h-4" />
              <span>تسجيل الخروج والتبديل إلى حساب المالك</span>
            </button>
            <button
              type="button"
              onClick={onOpenGame}
              className="w-full py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <Gamepad2 className="w-4 h-4 text-amber-400" />
              <span>العودة إلى اللعبة</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Verified Owner Dashboard ---
  return (
    <div dir="rtl" className="min-h-[100dvh] bg-slate-950 text-slate-100 pb-12">
      {/* Top Executive Header */}
      <header className="sticky top-0 z-30 bg-slate-950/90 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-300 text-slate-950 flex items-center justify-center shadow-lg shadow-amber-500/20 shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-black text-white leading-tight">
                STARK Admin Portal
              </h1>
              <p className="text-[11px] font-semibold text-amber-400">
                إدارة حسابات Infinite Tap • {user.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const url = `${window.location.origin}/?admin=1`;
                navigator.clipboard
                  ?.writeText(url)
                  .then(() => showToast('success', `تم نسخ رابط الإدارة: ${url}`))
                  .catch(() => showToast('error', `تعذر النسخ. الرابط هو: ${url}`));
              }}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 transition cursor-pointer"
              title="نسخ رابط لوحة الإدارة"
              aria-label="نسخ رابط لوحة الإدارة"
            >
              <Copy className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenGame}
              className="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>فتح اللعبة للتجربة</span>
            </button>
            <button
              type="button"
              onClick={() => void loadPlayers()}
              disabled={loadingPlayers}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer disabled:opacity-50"
              title="تحديث الحسابات"
              aria-label="تحديث الحسابات"
            >
              <RefreshCw className={`w-4 h-4 ${loadingPlayers ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="p-2 rounded-xl bg-slate-800 hover:bg-rose-950/80 hover:text-rose-300 text-slate-300 border border-slate-700 transition cursor-pointer"
              title="تسجيل الخروج"
              aria-label="تسجيل الخروج"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-5 space-y-5">
        {/* Toast Banner */}
        {toast && (
          <div
            className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-2xl border shadow-2xl flex items-center gap-2 text-xs font-black max-w-[92vw] ${
              toast.kind === 'success'
                ? 'bg-emerald-950 border-emerald-500/60 text-emerald-200'
                : 'bg-rose-950 border-rose-500/60 text-rose-200'
            }`}
          >
            {toast.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="mr-1 opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="إغلاق التنبيه"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Site Status / Maintenance Mode Card */}
        <section
          className={`rounded-3xl border p-4 sm:p-5 transition ${
            siteConfig.isClosed
              ? 'bg-rose-950/30 border-rose-500/50'
              : 'bg-slate-900 border-slate-800'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  siteConfig.isClosed
                    ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                    : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                }`}
              >
                {siteConfig.isClosed ? <Lock className="w-5 h-5" /> : <Unlock className="w-5 h-5" />}
              </div>
              <div>
                <h2 className="text-sm font-black text-white">حالة الموقع (فتح / إغلاق)</h2>
                <p
                  className={`text-xs font-bold mt-0.5 ${
                    siteConfig.isClosed ? 'text-rose-300' : 'text-emerald-300'
                  }`}
                >
                  {siteConfig.isClosed
                    ? 'الموقع مغلق حالياً أمام اللاعبين (وضع الصيانة مفعل)'
                    : 'الموقع مفتوح ويعمل بشكل طبيعي للجميع'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={savingConfig}
                onClick={() => void handleSaveSiteConfig(false)}
                className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 ${
                  !siteConfig.isClosed
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 hover:bg-emerald-600/30 text-slate-200 border border-slate-700'
                }`}
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>الموقع مفتوح</span>
              </button>
              <button
                type="button"
                disabled={savingConfig}
                onClick={() => void handleSaveSiteConfig(true)}
                className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 ${
                  siteConfig.isClosed
                    ? 'bg-rose-500 text-white'
                    : 'bg-slate-800 hover:bg-rose-600/30 text-slate-200 border border-slate-700'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>إغلاق الموقع</span>
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="block text-[11px] font-bold text-slate-400">
              رسالة الإغلاق / الصيانة التي تظهر للاعبين (حتى 300 حرف)
            </label>
            <textarea
              value={messageDraft}
              onChange={(e) => setMessageDraft(e.target.value.slice(0, 300))}
              rows={2}
              placeholder={DEFAULT_MAINTENANCE_MESSAGE}
              className="w-full rounded-2xl bg-slate-950 border border-slate-700 focus:border-amber-400 px-3.5 py-2.5 text-xs text-slate-100 outline-none resize-none"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono text-slate-500">
                {messageDraft.length}/300
              </span>
              <button
                type="button"
                disabled={savingConfig}
                onClick={() => void handleSaveSiteConfig(isClosedDraft)}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition"
              >
                {savingConfig && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>حفظ الرسالة</span>
              </button>
            </div>
          </div>
        </section>

        {/* KPI Summary Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <div className="flex items-center justify-between text-slate-400 text-[11px] font-bold mb-1.5">
              <span>إجمالي الحسابات</span>
              <Users className="w-4 h-4 text-sky-400" />
            </div>
            <div className="text-2xl font-black font-mono text-white">{stats.totalAccounts}</div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <div className="flex items-center justify-between text-slate-400 text-[11px] font-bold mb-1.5">
              <span>مشتركين التلقائي</span>
              <Zap className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-black font-mono text-amber-300">{stats.subscribed}</div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <div className="flex items-center justify-between text-slate-400 text-[11px] font-bold mb-1.5">
              <span>محظورو الشات</span>
              <Ban className="w-4 h-4 text-rose-400" />
            </div>
            <div className="text-2xl font-black font-mono text-rose-300">{stats.banned}</div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <div className="flex items-center justify-between text-slate-400 text-[11px] font-bold mb-1.5">
              <span>إجمالي الكاش</span>
              <DollarSign className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-black font-mono text-emerald-300 truncate">
              ${stats.totalCash.toLocaleString()}
            </div>
          </div>
        </section>

        {/* Executive Private STARK ID (4-Digit) Full Info Lookup Card */}
        <section className="bg-slate-900 border border-rose-500/40 rounded-3xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-300 flex items-center justify-center shrink-0">
                <KeyRound className="w-4.5 h-4.5" />
              </div>
              <div>
                <h2 className="text-sm font-black text-white">
                  كشف كامل معلومات اللاعب عبر STARK ID (4 أرقام)
                </h2>
                <p className="text-[11px] text-slate-400 font-semibold">
                  اكتب STARK ID السري (4 أرقام) أو Infinite Tap ID (6 أرقام) أو الإيميل لإظهار جميع بيانات الحساب فوراً
                </p>
              </div>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleLookupDossier();
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              value={lookupQuery}
              onChange={(e) => {
                setLookupQuery(e.target.value);
                if (lookupError) setLookupError(null);
              }}
              placeholder="مثال: 4821 (STARK ID الخاص) أو 123456 (ايدي اللعبة) أو البريد الإلكتروني..."
              className="flex-1 rounded-2xl bg-slate-950 border border-slate-700 focus:border-rose-400 px-3.5 py-2.5 text-xs font-mono text-white outline-none"
            />
            <button
              type="submit"
              disabled={lookupLoading}
              className="px-5 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
            >
              {lookupLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
              <span>عرض جميع المعلومات</span>
            </button>
          </form>

          {lookupError && (
            <div className="rounded-xl bg-rose-950/60 border border-rose-500/40 px-3 py-2 text-xs font-bold text-rose-200">
              {lookupError}
            </div>
          )}
        </section>

        {/* Support Tickets & Staff Replies Card (Real-time) */}
        <section className="bg-slate-900 border border-indigo-500/35 rounded-3xl p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-400/40 text-indigo-300 flex items-center justify-center shrink-0">
                <Headphones className="w-4.5 h-4.5" />
              </div>
              <div>
                <h2 className="text-sm font-black text-white flex items-center gap-2">
                  <span>تذاكر الدعم والرد على اللاعبين</span>
                  {tickets.filter((t) => t.status === 'pending').length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                      {tickets.filter((t) => t.status === 'pending').length} بانتظار الرد
                    </span>
                  )}
                </h2>
                <p className="text-[11px] text-slate-400 font-semibold">
                  الطلبات المحوّلة من الدعم الفني للموظف المختص — تصل تلقائياً ويظهر ردّك فوراً لدى اللاعب
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={loadingPlayers}
              onClick={() => void loadPlayers()}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingPlayers ? 'animate-spin' : ''}`} />
              <span>تحديث التذاكر</span>
            </button>
          </div>

          {ticketLoadError && (
            <div className="rounded-2xl bg-rose-950/60 border border-rose-500/40 px-3.5 py-2.5 text-xs font-bold text-rose-200">
              {ticketLoadError}
            </div>
          )}

          {tickets.length === 0 ? (
            <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-6 text-center">
              <MessageSquare className="w-6 h-6 text-slate-600 mx-auto mb-1.5" />
              <p className="text-xs font-bold text-slate-400">
                لا توجد طلبات دعم فني بانتظار الموظف المختص حالياً.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {tickets.map((ticket) => {
                const isTicketBusy = busyKey === `ticket_${ticket.id}`;
                const draftVal = ticketReplyDrafts[ticket.id] ?? '';
                const ticketPlayer = players.find((p) => p.uid === ticket.uid) ?? null;
                const ticketPlayerLvl = ticketPlayer
                  ? getLevelInfo(ticketPlayer.totalPointsEarned).level
                  : null;
                return (
                  <div
                    key={ticket.id}
                    className={`rounded-2xl border p-3.5 space-y-2.5 ${
                      ticket.status === 'pending'
                        ? 'bg-amber-950/20 border-amber-500/40'
                        : ticket.status === 'replied'
                          ? 'bg-emerald-950/15 border-emerald-500/35'
                          : 'bg-slate-950/70 border-slate-800 opacity-80'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-black text-white">{ticket.name}</span>
                          {(ticket.privateStarkId || ticketPlayer?.privateStarkId) && (
                            <span
                              dir="ltr"
                              className="text-[10px] font-mono font-black px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-200 border border-rose-400/40"
                            >
                              STARK #{ticket.privateStarkId || ticketPlayer?.privateStarkId}
                            </span>
                          )}
                          {(ticket.starkId || ticketPlayer?.starkId) && (
                            <span
                              dir="ltr"
                              className="text-[10px] font-mono font-black px-2 py-0.5 rounded-lg bg-sky-500/20 text-sky-200 border border-sky-400/40"
                            >
                              Game #{ticket.starkId || ticketPlayer?.starkId}
                            </span>
                          )}
                          {ticketPlayerLvl !== null && (
                            <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded-lg bg-slate-800 text-amber-300 border border-slate-700">
                              Lv.{ticketPlayerLvl}
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                              ticket.status === 'pending'
                                ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                                : ticket.status === 'replied'
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : 'bg-slate-700 text-slate-300'
                            }`}
                          >
                            {ticket.status === 'pending'
                              ? 'بانتظار الموظف المختص'
                              : ticket.status === 'replied'
                                ? 'تم الرد'
                                : 'مغلقة'}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-slate-400 mt-0.5" dir="ltr">
                          {ticket.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleLookupDossier(ticket.uid)}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10.5px] font-black text-amber-300 flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>كشف الحساب</span>
                      </button>
                    </div>

                    {ticketPlayer && (
                      <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                        <span className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800 text-emerald-300 font-mono">
                          كاش: ${ticketPlayer.cash.toLocaleString()}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800 text-amber-300 font-mono">
                          نقاط: {Math.floor(ticketPlayer.points).toLocaleString()}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800 text-sky-300 font-mono">
                          Pets: {ticketPlayer.petsCount} (مجهّز {ticketPlayer.equippedPetIds.length})
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-200">
                          {ticketPlayer.autoTapEnabled ? 'التلقائي: مفعّل' : 'التلقائي: غير مفعّل'}
                        </span>
                        {ticketPlayer.banned && (
                          <span className="px-2 py-0.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-300">
                            محظور{ticketPlayer.banReason ? `: ${ticketPlayer.banReason}` : ''}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 text-xs text-slate-100 leading-relaxed">
                      <span className="text-[10px] font-black text-indigo-300 block mb-1">
                        رسالة اللاعب:
                      </span>
                      <p className="whitespace-pre-wrap">{ticket.message}</p>
                    </div>

                    {ticket.adminReply && (
                      <div className="rounded-xl bg-emerald-950/40 border border-emerald-500/30 p-2.5 text-xs text-emerald-100 leading-relaxed">
                        <span className="text-[10px] font-black text-emerald-300 block mb-1">
                          رد الإدارة الحالي:
                        </span>
                        <p className="whitespace-pre-wrap">{ticket.adminReply}</p>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={draftVal}
                        onChange={(e) =>
                          setTicketReplyDrafts((prev) => ({
                            ...prev,
                            [ticket.id]: e.target.value.slice(0, 1000),
                          }))
                        }
                        placeholder="اكتب رد الموظف باللغة العربية هنا..."
                        className="flex-1 rounded-xl bg-slate-950 border border-slate-700 focus:border-indigo-400 px-3 py-2 text-xs text-white outline-none"
                      />
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isTicketBusy}
                          onClick={() => void handleReplyTicket(ticket, 'replied')}
                          className="px-3.5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>إرسال الرد</span>
                        </button>
                        {ticket.status !== 'closed' && (
                          <button
                            type="button"
                            disabled={isTicketBusy}
                            onClick={() => void handleReplyTicket(ticket, 'closed')}
                            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            إغلاق
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Quick Actions by Email */}
        <section className="bg-slate-900 border border-amber-500/30 rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-400 flex items-center justify-center shrink-0">
              <Mail className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-black text-white">إجراءات سريعة عبر الإيميل</h2>
              <p className="text-[11px] text-slate-400 font-semibold">
                أهدِ اشتراك التكبيس التلقائي أو الكاش أو النقاط أو احظر أي لاعب مباشرة عبر بريده
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                البريد الإلكتروني للاعب
              </label>
              <input
                type="email"
                dir="ltr"
                value={quickEmail}
                onChange={(e) => setQuickEmail(e.target.value)}
                placeholder="player@example.com"
                className="w-full rounded-2xl bg-slate-950 border border-slate-700 focus:border-amber-400 px-3.5 py-2.5 text-xs text-white font-mono outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">مبلغ الكاش ($)</label>
              <input
                type="number"
                min="0"
                value={quickCash}
                onChange={(e) => setQuickCash(e.target.value)}
                className="w-full rounded-2xl bg-slate-950 border border-slate-700 focus:border-emerald-400 px-3.5 py-2 text-xs text-emerald-300 font-mono outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">عدد النقاط</label>
              <input
                type="number"
                min="0"
                value={quickPoints}
                onChange={(e) => setQuickPoints(e.target.value)}
                className="w-full rounded-2xl bg-slate-950 border border-slate-700 focus:border-amber-400 px-3.5 py-2 text-xs text-amber-300 font-mono outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                مدة اشتراك {INFINITY_TAB_ONE_NAME} عند الإهداء (صوت الشات + تلقائي + $1,000)
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'month', label: 'شهر واحد ($2,000 · 30 يوم)' },
                    { id: 'unlimited', label: 'مفتوح لا نهائي' },
                  ] as { id: SubscriptionDurationKey; label: string }[]
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setGiftDuration(d.id)}
                    className={`py-2 px-2 rounded-xl text-[10.5px] font-black border cursor-pointer transition ${
                      giftDuration === d.id
                        ? 'bg-amber-400 border-amber-300 text-slate-950'
                        : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-amber-400/60'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                سبب الحظر (اختياري)
              </label>
              <input
                type="text"
                value={quickBanReason}
                onChange={(e) => setQuickBanReason(e.target.value.slice(0, 200))}
                placeholder="مثال: مخالفة شروط اللعبة"
                className="w-full rounded-2xl bg-slate-950 border border-slate-700 focus:border-rose-400 px-3.5 py-2 text-xs text-slate-100 outline-none"
              />
            </div>

            <div className="md:col-span-2 rounded-2xl bg-slate-950/70 border border-purple-500/30 p-3 space-y-2">
              <label className="block text-[11px] font-bold text-purple-300">
                إهداء Pet محدد للاعب (بما فيها بتات ماين كرافت والمتجر)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={quickPetId}
                  onChange={(e) => setQuickPetId(e.target.value)}
                  className="flex-1 min-w-[200px] rounded-xl bg-slate-900 border border-slate-700 focus:border-purple-400 px-3 py-2 text-xs text-white font-bold outline-none"
                >
                  {PET_DEFINITIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.emoji} {p.nameAr} (قوة ×{p.tapMultiplier})
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-[11px] font-bold text-amber-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={quickPetGolden}
                    onChange={(e) => setQuickPetGolden(e.target.checked)}
                    className="accent-amber-400"
                  />
                  <span>ذهبي ⭐ (×3)</span>
                </label>
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={() => void handleQuickGiftPet()}
                  className="py-2 px-3.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Gift className="w-3.5 h-3.5" />
                  <span>إهداء Pet بالإيميل</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() => void handleQuickAutoTap(true)}
              className="py-2.5 px-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span>إهداء تلقائي</span>
            </button>
            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() => void handleQuickAutoTap(false)}
              className="py-2.5 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <X className="w-3.5 h-3.5 shrink-0" />
              <span>إلغاء الاشتراك</span>
            </button>
            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() => void handleQuickCurrency('cash')}
              className="py-2.5 px-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <DollarSign className="w-3.5 h-3.5 shrink-0" />
              <span>إهداء كاش</span>
            </button>
            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() => void handleQuickCurrency('points')}
              className="py-2.5 px-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Coins className="w-3.5 h-3.5 shrink-0" />
              <span>إهداء نقاط</span>
            </button>
            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() => void handleQuickBan(true)}
              className="py-2.5 px-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <ShieldBan className="w-3.5 h-3.5 shrink-0" />
              <span>حظر</span>
            </button>
            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() => void handleQuickBan(false)}
              className="py-2.5 px-2 rounded-xl bg-slate-800 hover:bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>فك الحظر</span>
            </button>
          </div>
        </section>

        {/* Global Resets Card */}
        <section className="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-black text-white flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-rose-400" />
              <span>التصفير الجماعي لجميع اللاعبين</span>
            </h2>
            <p className="text-[11px] text-slate-400 font-semibold mt-0.5">
              إجراءات حساسة تُطبَّق على جميع الحسابات الظاهرة في اللوحة ({players.length} حساب)
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={players.length === 0 || busyKey !== null}
              onClick={() => setPendingConfirm({ type: 'global_keep_pets' })}
              className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-black cursor-pointer disabled:opacity-40"
            >
              تصفير الفلوس والنقاط والمستوى (مع بقاء Pets)
            </button>
            <button
              type="button"
              disabled={players.length === 0 || busyKey !== null}
              onClick={() => setPendingConfirm({ type: 'global_full_reset' })}
              className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-xs font-black cursor-pointer disabled:opacity-40"
            >
              تصفير كل شيء لجميع اللاعبين
            </button>
          </div>
        </section>

        {/* Search & Filter + Players Grid */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث بالاسم أو STARK ID (4 أرقام) أو Infinite Tap ID (6 أرقام) أو الإيميل..."
                className="w-full rounded-2xl bg-slate-900 border border-slate-800 focus:border-amber-400 pr-10 pl-3.5 py-2.5 text-xs text-white outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 p-1 rounded-2xl">
              {(
                [
                  { id: 'all', label: `الكل (${players.length})` },
                  { id: 'subscribed', label: `مشتركين (${stats.subscribed})` },
                  { id: 'banned', label: `محظورين (${stats.banned})` },
                ] as { id: PlayerFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black transition cursor-pointer ${
                    filter === tab.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {loadingPlayers && players.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-10 text-center">
              <Loader2 className="w-6 h-6 text-amber-400 animate-spin mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-400">جاري تحميل الحسابات المسجلة...</p>
            </div>
          ) : filteredPlayers.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-10 text-center">
              <Users className="w-8 h-8 text-slate-600 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-400">لا توجد حسابات مطابقة للعرض حالياً.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredPlayers.map((player) => {
                const lvl = getLevelInfo(player.totalPointsEarned).level;
                const isBusy =
                  busyKey === `grant_${player.uid}` ||
                  busyKey === `auto_${player.uid}` ||
                  busyKey === `ban_${player.uid}` ||
                  busyKey === `pets_${player.uid}` ||
                  busyKey === `reset_${player.uid}`;

                return (
                  <article
                    key={player.uid}
                    className={`rounded-3xl border p-4 space-y-3 transition ${
                      player.banned
                        ? 'bg-rose-950/20 border-rose-500/40'
                        : 'bg-slate-900 border-slate-800'
                    }`}
                  >
                    {/* Player Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-black text-white truncate">
                            {player.displayName}
                          </h3>
                          {player.privateStarkId && (
                            <span
                              className="text-[10px] font-mono font-black px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-200 border border-rose-400/40"
                              dir="ltr"
                            >
                              STARK #{player.privateStarkId}
                            </span>
                          )}
                          {player.starkId && (
                            <span
                              className="text-[10px] font-mono font-black px-2 py-0.5 rounded-lg bg-sky-500/20 text-sky-300 border border-sky-400/40"
                              dir="ltr"
                            >
                              Game #{player.starkId}
                            </span>
                          )}
                          <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded-lg bg-slate-800 text-amber-300 border border-slate-700">
                            Lv.{lvl}
                          </span>
                          {player.autoTapEnabled && (() => {
                            const sub = getAutoTapSubscriptionInfo(true, player.autoTapExpiresAt);
                            return (
                              <span
                                className={`text-[10px] font-black px-2 py-0.5 rounded-lg border flex items-center gap-1 ${
                                  sub.isActive
                                    ? 'bg-amber-400/20 text-amber-300 border-amber-400/40'
                                    : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                }`}
                              >
                                <Zap className="w-3 h-3" />
                                <span>{sub.isActive ? `تلقائي (${sub.formattedShort})` : 'تلقائي منتهي'}</span>
                              </span>
                            );
                          })()}
                          {player.banned && (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40 flex items-center gap-1">
                              <Ban className="w-3 h-3" />
                              <span>محظور شات</span>
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5" dir="ltr">
                          {player.email || 'بدون إيميل مسجل'}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleLookupDossier(player.uid)}
                        title="عرض جميع معلومات اللاعب"
                        className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 text-[10.5px] font-black flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>التفاصيل</span>
                      </button>
                    </div>

                    {player.banned && player.banReason && (
                      <div className="rounded-xl bg-rose-950/60 border border-rose-500/30 px-3 py-1.5 text-[11px] text-rose-200 font-semibold">
                        سبب الحظر: {player.banReason}
                      </div>
                    )}

                    {/* Stats Strip */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-xl bg-slate-950 border border-slate-800 p-2 text-center">
                        <div className="text-[10px] text-slate-500 font-bold">الكاش</div>
                        <div className="text-xs font-black font-mono text-emerald-400 truncate">
                          ${player.cash.toLocaleString()}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-950 border border-slate-800 p-2 text-center">
                        <div className="text-[10px] text-slate-500 font-bold">النقاط</div>
                        <div className="text-xs font-black font-mono text-amber-300 truncate">
                          {Math.floor(player.points).toLocaleString()}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-950 border border-slate-800 p-2 text-center">
                        <div className="text-[10px] text-slate-500 font-bold">Pets</div>
                        <div className="text-xs font-black font-mono text-sky-300">
                          {player.petsCount}
                        </div>
                      </div>
                    </div>

                    {/* Quick Grant Chips */}
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handlePlayerGrant(player, 500, 0)}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[10.5px] font-black cursor-pointer disabled:opacity-50"
                      >
                        +$500
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handlePlayerGrant(player, 5000, 0)}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[10.5px] font-black cursor-pointer disabled:opacity-50"
                      >
                        +$5,000
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handlePlayerGrant(player, 0, 10000)}
                        className="px-2.5 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-[10.5px] font-black cursor-pointer disabled:opacity-50"
                      >
                        +10,000 نقطة
                      </button>
                    </div>

                    {/* Custom Grant Row */}
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        placeholder="كاش $"
                        value={playerCashInputs[player.uid] ?? ''}
                        onChange={(e) =>
                          setPlayerCashInputs((prev) => ({
                            ...prev,
                            [player.uid]: e.target.value,
                          }))
                        }
                        className="flex-1 min-w-0 rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-[11px] text-emerald-300 font-mono outline-none focus:border-emerald-400"
                      />
                      <input
                        type="number"
                        min="0"
                        placeholder="نقاط"
                        value={playerPointsInputs[player.uid] ?? ''}
                        onChange={(e) =>
                          setPlayerPointsInputs((prev) => ({
                            ...prev,
                            [player.uid]: e.target.value,
                          }))
                        }
                        className="flex-1 min-w-0 rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-[11px] text-amber-300 font-mono outline-none focus:border-amber-400"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          const c = parseAmount(playerCashInputs[player.uid] ?? '', 100000000);
                          const pts = parseAmount(
                            playerPointsInputs[player.uid] ?? '',
                            10000000000
                          );
                          void handlePlayerGrant(player, c, pts);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        منح
                      </button>
                    </div>

                    {/* Inline Pet Gift Row */}
                    <div className="flex items-center gap-1.5">
                      <select
                        value={playerPetInputs[player.uid] || quickPetId}
                        onChange={(e) =>
                          setPlayerPetInputs((prev) => ({
                            ...prev,
                            [player.uid]: e.target.value,
                          }))
                        }
                        className="flex-1 min-w-0 rounded-xl bg-slate-950 border border-slate-700 focus:border-purple-400 px-2.5 py-1.5 text-[11px] text-purple-200 font-bold outline-none"
                      >
                        {PET_DEFINITIONS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.emoji} {p.nameAr} (×{p.tapMultiplier})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handlePlayerGiftPet(player)}
                        className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-black shrink-0 cursor-pointer disabled:opacity-50 flex items-center gap-1"
                      >
                        <Gift className="w-3 h-3" />
                        <span>إهداء Pet</span>
                      </button>
                    </div>

                    {/* Inline Ban Reason Editor */}
                    {banEditorUid === player.uid && (
                      <div className="rounded-2xl bg-rose-950/50 border border-rose-500/40 p-2.5 space-y-2">
                        <input
                          type="text"
                          value={banEditorReason}
                          onChange={(e) => setBanEditorReason(e.target.value.slice(0, 200))}
                          placeholder="اكتب سبب الحظر (اختياري)..."
                          className="w-full rounded-xl bg-slate-950 border border-rose-500/40 px-2.5 py-1.5 text-[11px] text-white outline-none"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void handleConfirmBan(player)}
                            disabled={isBusy}
                            className="flex-1 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black cursor-pointer disabled:opacity-50"
                          >
                            تأكيد الحظر
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setBanEditorUid(null);
                              setBanEditorReason('');
                            }}
                            className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-200 text-[11px] font-bold cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Action Row */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1 border-t border-slate-800">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleAutoTap(player)}
                        className={`py-2 px-2 rounded-xl text-[10.5px] font-black flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50 transition ${
                          player.autoTapEnabled
                            ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                            : 'bg-slate-800 text-amber-300 hover:bg-slate-700 border border-slate-700'
                        }`}
                      >
                        <Zap className="w-3 h-3 shrink-0" />
                        <span>{player.autoTapEnabled ? 'إلغاء تلقائي' : 'إهداء تلقائي'}</span>
                      </button>

                      {player.banned ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleUnban(player)}
                          className="py-2 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-black flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3 h-3 shrink-0" />
                          <span>فك الحظر</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setBanEditorUid(player.uid);
                            setBanEditorReason('');
                          }}
                          className="py-2 px-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-[10.5px] font-black flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Ban className="w-3 h-3 shrink-0" />
                          <span>حظر</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setPendingConfirm({ type: 'player_reset_pets', player })}
                        className="py-2 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[10.5px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Sparkles className="w-3 h-3 shrink-0" />
                        <span>تصفير Pets</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setPendingConfirm({ type: 'player_full_reset', player })}
                        className="py-2 px-2 rounded-xl bg-slate-800 hover:bg-rose-950 border border-slate-700 text-rose-300 text-[10.5px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3 h-3 shrink-0" />
                        <span>تصفير شامل</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Inline Confirm Modal (no window.confirm) */}
      {pendingConfirm && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-rose-500/50 rounded-3xl p-5 text-center shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-400 flex items-center justify-center mx-auto mb-3">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-black text-white mb-1.5">تأكيد العملية</h3>
            <p className="text-xs text-slate-300 leading-relaxed mb-5">
              {pendingConfirm.type === 'global_keep_pets' &&
                `سيتم تصفير الكاش والنقاط والمستوى لجميع اللاعبين (${players.length}) مع إبقاء Pets محفوظة لديهم.`}
              {pendingConfirm.type === 'global_full_reset' &&
                `سيتم تصفير جميع الحسابات (${players.length}) بالكامل بما في ذلك الكاش والنقاط و Pets.`}
              {pendingConfirm.type === 'player_reset_pets' &&
                `سيتم حذف جميع Pets من حساب ${pendingConfirm.player.displayName}.`}
              {pendingConfirm.type === 'player_full_reset' &&
                `سيتم تصفير حساب ${pendingConfirm.player.displayName} بالكامل.`}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => void executePendingConfirm()}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black cursor-pointer"
              >
                تأكيد
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Player Account Dossier Inspector Modal */}
      {inspectedDossier && (() => {
        const lvlInfo = getLevelInfo(inspectedDossier.totalPointsEarned);
        const subInfo = getAutoTapSubscriptionInfo(
          Boolean(inspectedDossier.infinityTabOneEnabled || inspectedDossier.autoTapEnabled),
          inspectedDossier.infinityTabOneExpiresAt ?? inspectedDossier.autoTapExpiresAt
        );
        const equippedSet = new Set(inspectedDossier.equippedPetIds);
        const formatDt = (ms: number) =>
          ms > 0 ? new Date(ms).toLocaleString('ar-IQ') : 'غير متوفر';

        return (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
            onClick={() => setInspectedDossier(null)}
          >
            <div
              className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="px-5 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-600 to-amber-500 text-white flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-black text-white truncate">
                      ملف اللاعب الكامل: {inspectedDossier.displayName}
                    </h3>
                    <p className="text-[11px] font-mono text-slate-400 truncate" dir="ltr">
                      {inspectedDossier.email || 'بدون إيميل'} · UID: {inspectedDossier.uid}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedDossier(null)}
                  className="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Dossier Body */}
              <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
                {/* Dual IDs Banner */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-rose-950/40 border border-rose-500/40 p-3.5">
                    <div className="text-[10.5px] font-black text-rose-300">
                      STARK ID الخاص (سري · 4 أرقام)
                    </div>
                    <div className="text-2xl font-mono font-black text-white mt-1 tracking-widest" dir="ltr">
                      {inspectedDossier.privateStarkId
                        ? `#${inspectedDossier.privateStarkId}`
                        : 'غير مخصص بعد'}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-sky-950/40 border border-sky-500/40 p-3.5">
                    <div className="text-[10.5px] font-black text-sky-300">
                      Infinite Tap ID (ايدي اللعبة · 6 أرقام)
                    </div>
                    <div className="text-2xl font-mono font-black text-white mt-1 tracking-widest" dir="ltr">
                      {inspectedDossier.starkId
                        ? `#${inspectedDossier.starkId}`
                        : 'غير مخصص بعد'}
                    </div>
                  </div>
                </div>

                {/* Economy & Rank */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-2xl bg-slate-950 border border-slate-800 p-3">
                    <div className="text-[10px] text-slate-400 font-bold">المستوى والدوري</div>
                    <div className="text-sm font-black text-amber-300 mt-1">
                      Lv.{lvlInfo.level} · {lvlInfo.league.badge} {lvlInfo.league.name}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-slate-950 border border-slate-800 p-3">
                    <div className="text-[10px] text-slate-400 font-bold">الكاش</div>
                    <div className="text-sm font-black font-mono text-emerald-400 mt-1">
                      ${inspectedDossier.cash.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-slate-950 border border-slate-800 p-3">
                    <div className="text-[10px] text-slate-400 font-bold">النقاط الحالية</div>
                    <div className="text-sm font-black font-mono text-amber-200 mt-1">
                      {Math.floor(inspectedDossier.points).toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-slate-950 border border-slate-800 p-3">
                    <div className="text-[10px] text-slate-400 font-bold">إجمالي النقاط المكتسبة</div>
                    <div className="text-sm font-black font-mono text-sky-300 mt-1">
                      {Math.floor(inspectedDossier.totalPointsEarned).toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* Detailed Lifetime Stats */}
                <div className="rounded-2xl bg-slate-950 border border-slate-800 p-3.5 space-y-2">
                  <div className="text-xs font-black text-white flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-amber-400" />
                    <span>إحصائيات الحساب التفصيلية</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                    <div className="bg-slate-900 rounded-xl px-2.5 py-2 flex justify-between">
                      <span className="text-slate-400">مجموع النقرات</span>
                      <span className="font-mono font-black text-white">{inspectedDossier.totalClicks.toLocaleString()}</span>
                    </div>
                    <div className="bg-slate-900 rounded-xl px-2.5 py-2 flex justify-between">
                      <span className="text-slate-400">البيض المفتوح</span>
                      <span className="font-mono font-black text-white">{inspectedDossier.eggsHatched.toLocaleString()}</span>
                    </div>
                    <div className="bg-slate-900 rounded-xl px-2.5 py-2 flex justify-between">
                      <span className="text-slate-400">دمج البتات</span>
                      <span className="font-mono font-black text-white">{inspectedDossier.petsFused.toLocaleString()}</span>
                    </div>
                    <div className="bg-slate-900 rounded-xl px-2.5 py-2 flex justify-between">
                      <span className="text-slate-400">البتات المباعة</span>
                      <span className="font-mono font-black text-white">{inspectedDossier.petsSold.toLocaleString()}</span>
                    </div>
                    <div className="bg-slate-900 rounded-xl px-2.5 py-2 flex justify-between">
                      <span className="text-slate-400">الكاش المصروف</span>
                      <span className="font-mono font-black text-emerald-300">${inspectedDossier.cashSpent.toLocaleString()}</span>
                    </div>
                    <div className="bg-slate-900 rounded-xl px-2.5 py-2 flex justify-between">
                      <span className="text-slate-400">المهام المكتملة</span>
                      <span className="font-mono font-black text-white">
                        {inspectedDossier.questsCompletedCount}/{inspectedDossier.questsTotalCount}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Subscription, Clan, Ban & Timestamps */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-2xl bg-slate-950 border border-slate-800 p-3.5 space-y-1.5">
                    <div className="font-black text-amber-300 flex items-center gap-1.5">
                      <Zap className="w-4 h-4" />
                      <span>الاشتراك والكلان</span>
                    </div>
                    <p className="text-slate-300 font-bold">
                      {INFINITY_TAB_ONE_NAME}:{' '}
                      <span className={subInfo.isActive ? 'text-emerald-400' : 'text-slate-400'}>
                        {subInfo.isActive ? `مفعّل (${subInfo.formattedShort})` : 'غير مفعّل'}
                      </span>
                    </p>
                    <p className="text-slate-300 font-bold">
                      الكلان: <span className="text-white">{inspectedDossier.clanName || 'لا ينتمي لكلان'}</span>
                    </p>
                  </div>

                  <div className="rounded-2xl bg-slate-950 border border-slate-800 p-3.5 space-y-1.5">
                    <div className="font-black text-rose-300 flex items-center gap-1.5">
                      <ShieldBan className="w-4 h-4" />
                      <span>الحماية والسجل</span>
                    </div>
                    <p className="text-slate-300 font-bold">
                      حالة الشات:{' '}
                      <span className={inspectedDossier.banned ? 'text-rose-400' : 'text-emerald-400'}>
                        {inspectedDossier.banned
                          ? `محظور (${inspectedDossier.banReason || 'مخالفة'})`
                          : `سليم (تحذيرات: ${inspectedDossier.warnings})`}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>آخر حفظ: {formatDt(inspectedDossier.updatedAtMs)}</span>
                    </p>
                  </div>
                </div>

                {/* Owned Pets Inventory */}
                <div className="rounded-2xl bg-slate-950 border border-slate-800 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-white">
                      حقيبة البتات ({inspectedDossier.pets.length}) · المجهّز ({inspectedDossier.equippedPetIds.length})
                    </span>
                  </div>
                  {inspectedDossier.pets.length === 0 ? (
                    <p className="text-xs text-slate-500 font-semibold">لا يملك اللاعب أي بتات حالياً.</p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto">
                      {inspectedDossier.pets.map((inst) => {
                        const def = PET_DEFINITIONS.find((d) => d.id === inst.petId);
                        const isEquipped = equippedSet.has(inst.instanceId);
                        return (
                          <div
                            key={inst.instanceId}
                            className={`rounded-xl px-2.5 py-2 border text-[11px] flex items-center justify-between gap-1.5 ${
                              isEquipped
                                ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                                : 'bg-slate-900 border-slate-800 text-slate-200'
                            }`}
                          >
                            <span className="truncate font-bold">
                              {def?.emoji || '🐾'} {inst.isGolden ? 'ذهبي ' : ''}
                              {def?.nameAr || inst.petId}
                            </span>
                            {isEquipped && (
                              <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 shrink-0">
                                مجهّز
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
