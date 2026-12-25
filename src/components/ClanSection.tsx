import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Eye,
  Flame,
  Gem,
  Loader2,
  Lock,
  LogOut,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Swords,
  Trash2,
  Unlock,
  UserMinus,
  UserPlus,
  Users,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  CLAN_EMBLEM_COLORS,
  CLAN_EMBLEM_IDS,
  ClanEmblemColor,
  ClanEmblemId,
  ClanInviteRecord,
  ClanJoinType,
  ClanMemberRecord,
  ClanMessageRecord,
  ClanRecord,
  ClanRole,
  acceptClanInvite,
  clearMyOrphanClan,
  createClan,
  declineClanInvite,
  deleteClanMessage,
  findClanByIdOrTag,
  getClanRoleLabel,
  joinClan,
  kickClanMember,
  leaveClan,
  listPublicClans,
  sanitizeClanTag,
  sendClanInvite,
  sendClanMessage,
  setClanMemberRole,
  subscribeClan,
  subscribeClanMembers,
  subscribeClanMessages,
  subscribeMyClanInvites,
  subscribeMyClanMembership,
  syncMyClanMemberStats,
  updateClanSettings,
} from '../utils/clans';
import { ADMIN_EMAIL, applyMagicAiStrike, isValidStarkId, lookupFriendByStarkId } from '../utils/cloudSave';
import { soundManager } from '../utils/audio';
import { ClanEmblemBadge } from './ClanEmblemBadge';

export interface ClanFriendOption {
  uid: string;
  starkId: string;
  displayName: string;
  level: number;
}

interface ClanSectionProps {
  currentUid: string | null;
  currentDisplayName: string;
  currentEmail: string | null;
  currentLevel: number;
  currentTotalPoints: number;
  clanId: string | null;
  clanName: string | null;
  savedFriends?: ClanFriendOption[];
  isAdmin: boolean;
  hasVoiceSubscription: boolean;
  voicePlayingId: string | null;
  voiceLoadingId: string | null;
  onToggleVoice: (msgId: string, text: string, senderName: string) => void;
  isBanned: boolean;
  banReason: string;
  chatWarnings: number;
  soundEnabled: boolean;
  onOpenAccount: () => void;
  onClanUpdated: (clanId: string | null, clanName: string | null) => void;
  onWarningIssued?: (reason: string, offendingMessage: string, warnings: number) => void;
  onChatMuted?: (reason: string, offendingMessage: string) => void;
}

const COLOR_SWATCHES: { id: ClanEmblemColor; label: string; bg: string }[] = [
  { id: 'amber', label: 'ذهبي', bg: 'bg-amber-500' },
  { id: 'sky', label: 'سماوي', bg: 'bg-sky-500' },
  { id: 'emerald', label: 'زمردي', bg: 'bg-emerald-500' },
  { id: 'rose', label: 'ياقوتي', bg: 'bg-rose-500' },
  { id: 'violet', label: 'ملكي', bg: 'bg-violet-600' },
  { id: 'slate', label: 'داكن', bg: 'bg-slate-800' },
];

const EMBLEM_ICON_BUTTON = (id: ClanEmblemId) => {
  switch (id) {
    case 'crown':
      return <Crown className="w-4 h-4" />;
    case 'flame':
      return <Flame className="w-4 h-4" />;
    case 'sword':
      return <Swords className="w-4 h-4" />;
    case 'gem':
      return <Gem className="w-4 h-4" />;
    case 'star':
      return <Sparkles className="w-4 h-4" />;
    case 'bolt':
      return <Zap className="w-4 h-4" />;
    case 'trophy':
      return <Award className="w-4 h-4" />;
    case 'shield':
    default:
      return <Shield className="w-4 h-4" />;
  }
};

function extractErrText(err: unknown): string {
  if (!err) return 'حدث خطأ غير متوقع.';
  if (err instanceof Error) {
    if (/[\u0600-\u06FF]/.test(err.message)) return err.message;
    try {
      const parsed = JSON.parse(err.message) as { error?: string };
      if (parsed?.error) return parsed.error.slice(0, 120);
    } catch {
      // Plain error message
    }
    return err.message.slice(0, 120);
  }
  return String(err).slice(0, 120);
}

export const ClanSection: React.FC<ClanSectionProps> = ({
  currentUid,
  currentDisplayName,
  currentEmail,
  currentLevel,
  currentTotalPoints,
  clanId,
  clanName,
  savedFriends = [],
  isAdmin,
  hasVoiceSubscription,
  voicePlayingId,
  voiceLoadingId,
  onToggleVoice,
  isBanned,
  banReason,
  chatWarnings,
  soundEnabled,
  onOpenAccount,
  onClanUpdated,
  onWarningIssued,
  onChatMuted,
}) => {
  // Lobby state when user has no clan
  const [lobbyMode, setLobbyMode] = useState<'browse' | 'create'>('browse');
  const [publicClans, setPublicClans] = useState<ClanRecord[]>([]);
  const [clansLoading, setClansLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [directSearchClan, setDirectSearchClan] = useState<ClanRecord | null>(null);
  const [directSearching, setDirectSearching] = useState(false);
  const [directSearchNotFound, setDirectSearchNotFound] = useState(false);
  const [joiningClanId, setJoiningClanId] = useState<string | null>(null);
  const [incomingInvites, setIncomingInvites] = useState<ClanInviteRecord[]>([]);
  const [busyInviteId, setBusyInviteId] = useState<string | null>(null);
  const [copiedClanId, setCopiedClanId] = useState<string | null>(null);

  // Invite friends inside active clan
  const [inviteStarkIdInput, setInviteStarkIdInput] = useState('');
  const [invitingUid, setInvitingUid] = useState<string | null>(null);
  const [invitingByStarkId, setInvitingByStarkId] = useState(false);

  // Create Clan form state
  const [createName, setCreateName] = useState('');
  const [createTag, setCreateTag] = useState('');
  const [createDesc, setCreateDesc] = useState('');
  const [createEmblem, setCreateEmblem] = useState<ClanEmblemId>('shield');
  const [createColor, setCreateColor] = useState<ClanEmblemColor>('amber');
  const [createJoinType, setCreateJoinType] = useState<ClanJoinType>('open');
  const [createMinLevel, setCreateMinLevel] = useState(1);
  const [creating, setCreating] = useState(false);

  // Active Clan state
  const [inClanView, setInClanView] = useState<'chat' | 'roster' | 'settings'>('chat');
  const [clanDoc, setClanDoc] = useState<ClanRecord | null>(null);
  const [myMembership, setMyMembership] = useState<ClanMemberRecord | null>(null);
  const [membershipResolved, setMembershipResolved] = useState(false);
  const [members, setMembers] = useState<ClanMemberRecord[]>([]);
  const [messages, setMessages] = useState<ClanMessageRecord[]>([]);
  const [clanInput, setClanInput] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);

  // Roster / Settings actions
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [confirmKickUid, setConfirmKickUid] = useState<string | null>(null);
  const [busyMemberUid, setBusyMemberUid] = useState<string | null>(null);

  // Leader Settings form
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editEmblem, setEditEmblem] = useState<ClanEmblemId>('shield');
  const [editColor, setEditColor] = useState<ClanEmblemColor>('amber');
  const [editJoinType, setEditJoinType] = useState<ClanJoinType>('open');
  const [editMinLevel, setEditMinLevel] = useState(1);
  const [savingSettings, setSavingSettings] = useState(false);

  const [notice, setNotice] = useState<{
    kind: 'error' | 'warning' | 'success';
    text: string;
  } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const sendingRef = useRef(false);
  const statsSyncedForClanRef = useRef<string | null>(null);

  const showNotice = useCallback(
    (kind: 'error' | 'warning' | 'success', text: string, durationMs = 5000) => {
      setNotice({ kind, text });
      window.setTimeout(() => {
        setNotice((prev) => (prev?.text === text ? null : prev));
      }, durationMs);
    },
    []
  );

  const loadPublicClans = useCallback(async () => {
    if (!currentUid) return;
    setClansLoading(true);
    try {
      const list = await listPublicClans();
      setPublicClans(list);
    } catch (err) {
      showNotice('error', `تعذر تحميل قائمة الكلانات: ${extractErrText(err)}`);
    } finally {
      setClansLoading(false);
    }
  }, [currentUid, showNotice]);

  // Fetch public clans & listen to incoming clan invites when user isn't in a clan
  useEffect(() => {
    if (!currentUid || clanId) {
      setIncomingInvites([]);
      return;
    }
    void loadPublicClans();
    const unsubInvites = subscribeMyClanInvites(
      currentUid,
      (list) => setIncomingInvites(list),
      () => {}
    );
    return () => unsubInvites();
  }, [currentUid, clanId, loadPublicClans]);

  // Subscribe to current Clan, My Membership, Members, and Clan Messages
  useEffect(() => {
    if (!currentUid || !clanId) {
      setClanDoc(null);
      setMyMembership(null);
      setMembershipResolved(false);
      setMembers([]);
      setMessages([]);
      statsSyncedForClanRef.current = null;
      return;
    }

    setMembershipResolved(false);

    const unsubClan = subscribeClan(
      clanId,
      (docData) => {
        setClanDoc(docData);
        if (docData && docData.name !== clanName) {
          onClanUpdated(clanId, docData.name);
        }
      },
      (err) => {
        console.error('Clan subscribe error:', err);
      }
    );

    const unsubMe = subscribeMyClanMembership(
      clanId,
      currentUid,
      (me) => {
        setMyMembership(me);
        setMembershipResolved(true);
        if (!me) {
          // Player was kicked or clan was disbanded — clean up orphan clanId on player profile
          void clearMyOrphanClan(currentUid)
            .catch(() => {})
            .finally(() => {
              onClanUpdated(null, null);
              showNotice('warning', 'لم تعد عضواً في هذا الكلان (ربما تم إخراجك أو حل الكلان).');
            });
        }
      },
      (err) => {
        console.error('My clan membership subscribe error:', err);
      }
    );

    const unsubMembers = subscribeClanMembers(
      clanId,
      (list) => setMembers(list),
      (err) => console.error('Clan members subscribe error:', err)
    );

    return () => {
      unsubClan();
      unsubMe();
      unsubMembers();
    };
  }, [currentUid, clanId, clanName, onClanUpdated, showNotice]);

  // Subscribe to private Clan Messages ONLY once active membership is confirmed
  useEffect(() => {
    if (!currentUid || !clanId || (!myMembership && !isAdmin)) {
      setMessages([]);
      return;
    }
    const unsub = subscribeClanMessages(
      clanId,
      (list) => setMessages(list),
      (err) => {
        console.error('Clan messages error:', err);
      }
    );
    return unsub;
  }, [currentUid, clanId, myMembership, isAdmin]);

  // Sync player's current displayName/level/totalPoints to their Clan member doc once per clan open
  useEffect(() => {
    if (!currentUid || !clanId || !myMembership) return;
    const syncKey = `${clanId}_${currentLevel}`;
    if (statsSyncedForClanRef.current === syncKey) return;
    statsSyncedForClanRef.current = syncKey;
    void syncMyClanMemberStats({
      clanId,
      uid: currentUid,
      displayName: currentDisplayName,
      level: currentLevel,
      totalPointsEarned: currentTotalPoints,
    });
  }, [currentUid, clanId, myMembership, currentDisplayName, currentLevel, currentTotalPoints]);

  // Populate settings fields when clanDoc updates or settings tab opens
  useEffect(() => {
    if (clanDoc && inClanView === 'settings') {
      setEditName(clanDoc.name);
      setEditDesc(clanDoc.description);
      setEditEmblem(clanDoc.emblemId);
      setEditColor(clanDoc.emblemColor);
      setEditJoinType(clanDoc.joinType);
      setEditMinLevel(clanDoc.minLevel);
    }
  }, [clanDoc, inClanView]);

  // Smooth scroll chat to bottom
  useEffect(() => {
    if (clanId && inClanView === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [clanId, inClanView, messages.length]);

  const filteredPublicClans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^#+/, '');
    const merged =
      directSearchClan && !publicClans.some((c) => c.id === directSearchClan.id)
        ? [directSearchClan, ...publicClans]
        : publicClans;
    if (!q) return merged;
    return merged.filter(
      (c) =>
        c.id.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.tag.toLowerCase().includes(q) ||
        c.leaderName.toLowerCase().includes(q)
    );
  }, [publicClans, directSearchClan, searchQuery]);

  const handleCopyClanIdValue = async (idToCopy: string) => {
    if (!idToCopy) return;
    try {
      await navigator.clipboard.writeText(idToCopy);
      soundManager.playClick(soundEnabled);
      setCopiedClanId(idToCopy);
      window.setTimeout(() => {
        setCopiedClanId((prev) => (prev === idToCopy ? null : prev));
      }, 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleRunClanIdSearch = async () => {
    const clean = searchQuery.trim();
    if (!clean) {
      setDirectSearchClan(null);
      setDirectSearchNotFound(false);
      return;
    }
    setDirectSearching(true);
    setDirectSearchNotFound(false);
    try {
      const found = await findClanByIdOrTag(clean);
      setDirectSearchClan(found);
      setDirectSearchNotFound(!found);
      if (found) {
        soundManager.playClick(soundEnabled);
      }
    } catch {
      setDirectSearchNotFound(true);
    } finally {
      setDirectSearching(false);
    }
  };

  const handleAcceptInvite = async (invite: ClanInviteRecord) => {
    if (!currentUid || busyInviteId) return;
    setBusyInviteId(invite.id);
    soundManager.playClick(soundEnabled);
    try {
      const res = await acceptClanInvite({
        inviteId: invite.id,
        clanId: invite.clanId,
        uid: currentUid,
        displayName: currentDisplayName,
        level: currentLevel,
        totalPointsEarned: currentTotalPoints,
      });
      onClanUpdated(res.clanId, res.clanName);
      setInClanView('chat');
      showNotice('success', `تم قبول الدعوة والانضمام إلى كلان «${res.clanName}» ✓`);
    } catch (err) {
      showNotice('error', extractErrText(err));
    } finally {
      setBusyInviteId(null);
    }
  };

  const handleDeclineInvite = async (invite: ClanInviteRecord) => {
    if (busyInviteId) return;
    setBusyInviteId(invite.id);
    try {
      await declineClanInvite(invite.id);
      showNotice('success', 'تم رفض الدعوة.');
    } catch (err) {
      showNotice('error', extractErrText(err));
    } finally {
      setBusyInviteId(null);
    }
  };

  const handleInviteFriendToClan = async (friend: ClanFriendOption) => {
    if (!currentUid || !clanDoc || invitingUid) return;
    setInvitingUid(friend.uid);
    soundManager.playClick(soundEnabled);
    try {
      await sendClanInvite({
        clan: clanDoc,
        inviterUid: currentUid,
        inviterName: currentDisplayName,
        inviteeUid: friend.uid,
        inviteeStarkId: friend.starkId,
        inviteeName: friend.displayName,
      });
      showNotice('success', `تم إرسال دعوة الكلان إلى ${friend.displayName} ✓`);
    } catch (err) {
      showNotice('error', extractErrText(err));
    } finally {
      setInvitingUid(null);
    }
  };

  const handleInviteByStarkId = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUid || !clanDoc || invitingByStarkId) return;
    const cleanCode = inviteStarkIdInput.replace(/\D/g, '').slice(0, 6);
    if (!isValidStarkId(cleanCode)) {
      showNotice('error', 'أدخل رقم STARK ID الصحيح المكون من 6 أرقام.');
      return;
    }
    setInvitingByStarkId(true);
    try {
      const profile = await lookupFriendByStarkId(cleanCode);
      if (!profile) {
        showNotice('error', `لم يتم العثور على لاعب بمعرف #${cleanCode}.`);
        return;
      }
      if (profile.uid === currentUid) {
        showNotice('error', 'لا يمكنك دعوة حسابك الشخصي.');
        return;
      }
      await sendClanInvite({
        clan: clanDoc,
        inviterUid: currentUid,
        inviterName: currentDisplayName,
        inviteeUid: profile.uid,
        inviteeStarkId: profile.starkId,
        inviteeName: profile.displayName,
      });
      setInviteStarkIdInput('');
      soundManager.playClick(soundEnabled);
      showNotice('success', `تمت دعوة ${profile.displayName} (#${profile.starkId}) للانضمام إلى الكلان ✓`);
    } catch (err) {
      showNotice('error', extractErrText(err));
    } finally {
      setInvitingByStarkId(false);
    }
  };

  const formatTime = (ms: number) => {
    try {
      return new Intl.DateTimeFormat('ar-IQ', {
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(ms));
    } catch {
      return '';
    }
  };

  if (!currentUid) {
    return (
      <div className="flex-1 min-h-0 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border-2 border-amber-300 rounded-3xl p-6 text-center space-y-4 shadow-md">
          <div className="w-16 h-16 rounded-2xl bg-amber-100 border-2 border-amber-300 flex items-center justify-center mx-auto">
            <Shield className="w-8 h-8 text-amber-600" />
          </div>
          <h2 className="text-lg font-black text-slate-900">نظام الكلانات والدردشة الخاصة</h2>
          <p className="text-xs font-bold text-slate-600 leading-relaxed">
            سجّل الدخول بحسابك لإنشاء كلان باسمك وشعارك الخاص أو الانضمام لكلانات اللاعبين والدردشة معهم مثل Clash of Clans وHay Day!
          </p>
          <button
            type="button"
            onClick={onOpenAccount}
            className="w-full min-h-[46px] rounded-2xl bg-sky-600 hover:bg-sky-500 text-white font-black text-sm shadow-sm cursor-pointer transition"
          >
            تسجيل الدخول الآن
          </button>
        </div>
      </div>
    );
  }

  const handleCreateClan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUid || creating) return;
    setCreating(true);
    setNotice(null);
    soundManager.playClick(soundEnabled);
    try {
      const res = await createClan({
        uid: currentUid,
        displayName: currentDisplayName,
        level: currentLevel,
        totalPointsEarned: currentTotalPoints,
        name: createName,
        tag: createTag,
        description: createDesc,
        emblemId: createEmblem,
        emblemColor: createColor,
        joinType: createJoinType,
        minLevel: createMinLevel,
      });
      onClanUpdated(res.clanId, res.clanName);
      setCreateName('');
      setCreateTag('');
      setCreateDesc('');
      setInClanView('chat');
      showNotice('success', `مبروك! تم تأسيس كلان «${res.clanName}» بنجاح 🎉`);
    } catch (err) {
      showNotice('error', extractErrText(err));
    } finally {
      setCreating(false);
    }
  };

  const handleJoinClan = async (targetClan: ClanRecord) => {
    if (!currentUid || joiningClanId) return;
    setJoiningClanId(targetClan.id);
    setNotice(null);
    soundManager.playClick(soundEnabled);
    try {
      const res = await joinClan({
        clanId: targetClan.id,
        uid: currentUid,
        displayName: currentDisplayName,
        level: currentLevel,
        totalPointsEarned: currentTotalPoints,
      });
      onClanUpdated(res.clanId, res.clanName);
      setInClanView('chat');
      showNotice('success', `انضممت إلى كلان «${res.clanName}» بنجاح!`);
    } catch (err) {
      showNotice('error', extractErrText(err));
    } finally {
      setJoiningClanId(null);
    }
  };

  const submitClanMessage = async () => {
    if (!currentUid || !clanId || !myMembership || sendingRef.current || (isBanned && !isAdmin)) {
      return;
    }
    const trimmed = clanInput.trim().slice(0, 300);
    if (!trimmed) return;

    const now = Date.now();
    if (now < cooldownUntil) {
      const waitSec = Math.ceil((cooldownUntil - now) / 1000);
      showNotice('error', `انتظر ${waitSec} ثوانٍ قبل إرسال رسالة أخرى.`);
      return;
    }

    sendingRef.current = true;
    setSendingMsg(true);
    setNotice(null);

    try {
      const modRes = await fetch('/api/moderate-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed }),
      });

      const modData = (await modRes.json().catch(() => ({}))) as {
        allowed?: boolean;
        abusive?: boolean;
        reason?: string;
        error?: string;
      };

      if (!modRes.ok) {
        showNotice('error', modData.error || 'تعذر إرسال الرسالة الآن. حاول مرة أخرى.');
        return;
      }

      if (modData.abusive || modData.allowed === false) {
        const reason =
          (modData.reason || '').trim() || 'مخالفة قوانين الاحترام في شات Infinite Tap.';

        if (isAdmin) {
          showNotice('error', `تم إيقاف هذه الرسالة: ${reason}`);
          setClanInput('');
          return;
        }

        setClanInput('');
        try {
          const strike = await applyMagicAiStrike({
            uid: currentUid,
            displayName: currentDisplayName,
            email: currentEmail,
            reason,
            offendingMessage: trimmed,
          });
          if (strike.outcome === 'warning') {
            showNotice(
              'warning',
              `تحذير أول (1/2): لم يتم إرسال رسالتك (${reason}). المخالفة التالية ستمنعك من الكتابة (مشاهدة فقط).`,
              7000
            );
            onWarningIssued?.(reason, trimmed, strike.warnings);
          } else {
            showNotice(
              'error',
              'تم حظرك من الكتابة في الشات (مشاهدة فقط). يمكنك قراءة الرسائل والاستمرار باللعب بشكل طبيعي.',
              7000
            );
            onChatMuted?.(reason, trimmed);
          }
        } catch {
          if (chatWarnings >= 1) {
            onChatMuted?.(reason, trimmed);
          } else {
            showNotice(
              'warning',
              'تحذير أول (1/2): يرجى الالتزام باحترام الجميع. المخالفة التالية ستمنعك من الكتابة.',
              7000
            );
            onWarningIssued?.(reason, trimmed, 1);
          }
        }
        return;
      }

      await sendClanMessage({
        clanId,
        uid: currentUid,
        senderName: currentDisplayName,
        senderLevel: currentLevel,
        senderRole: myMembership.role,
        text: trimmed,
      });

      setClanInput('');
      setCooldownUntil(Date.now() + 1500);
      soundManager.playClick(soundEnabled);
    } catch (err) {
      showNotice('error', `تعذر إرسال الرسالة: ${extractErrText(err)}`);
    } finally {
      sendingRef.current = false;
      setSendingMsg(false);
      window.setTimeout(() => {
        if (
          typeof window !== 'undefined' &&
          window.matchMedia &&
          window.matchMedia('(pointer: fine)').matches
        ) {
          inputRef.current?.focus();
        }
      }, 10);
    }
  };

  const handleLeaveClan = async () => {
    if (!currentUid || !clanId || leaving) return;
    setLeaving(true);
    soundManager.playClick(soundEnabled);
    try {
      await leaveClan({
        clanId,
        uid: currentUid,
        displayName: currentDisplayName,
        level: currentLevel,
      });
      setConfirmLeave(false);
      onClanUpdated(null, null);
      setInClanView('chat');
      showNotice('success', 'غادرت الكلان بنجاح.');
    } catch (err) {
      showNotice('error', extractErrText(err));
    } finally {
      setLeaving(false);
    }
  };

  const handleToggleRole = async (member: ClanMemberRecord) => {
    if (!currentUid || !clanId || !myMembership || busyMemberUid) return;
    const newRole: 'coleader' | 'member' = member.role === 'coleader' ? 'member' : 'coleader';
    setBusyMemberUid(member.uid);
    soundManager.playClick(soundEnabled);
    try {
      await setClanMemberRole({
        clanId,
        targetUid: member.uid,
        targetName: member.displayName,
        newRole,
        actorUid: currentUid,
        actorName: currentDisplayName,
        actorLevel: currentLevel,
        actorRole: myMembership.role,
      });
      showNotice(
        'success',
        newRole === 'coleader'
          ? `تمت ترقية ${member.displayName} إلى نائب القائد ✓`
          : `أعيدت رتبة ${member.displayName} إلى عضو.`
      );
    } catch (err) {
      showNotice('error', extractErrText(err));
    } finally {
      setBusyMemberUid(null);
    }
  };

  const handleConfirmKick = async (member: ClanMemberRecord) => {
    if (!currentUid || !clanId || !myMembership || busyMemberUid) return;
    setBusyMemberUid(member.uid);
    soundManager.playClick(soundEnabled);
    try {
      await kickClanMember({
        clanId,
        targetUid: member.uid,
        targetName: member.displayName,
        actorUid: currentUid,
        actorName: currentDisplayName,
        actorLevel: currentLevel,
        actorRole: myMembership.role,
      });
      setConfirmKickUid(null);
      showNotice('success', `تم إخراج ${member.displayName} من الكلان.`);
    } catch (err) {
      showNotice('error', extractErrText(err));
    } finally {
      setBusyMemberUid(null);
    }
  };

  const handleSaveClanSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUid || !clanId || savingSettings) return;
    setSavingSettings(true);
    soundManager.playClick(soundEnabled);
    try {
      await updateClanSettings({
        clanId,
        leaderUid: currentUid,
        name: editName,
        description: editDesc,
        emblemId: editEmblem,
        emblemColor: editColor,
        joinType: editJoinType,
        minLevel: editMinLevel,
      });
      onClanUpdated(clanId, editName.trim().slice(0, 30));
      setInClanView('roster');
      showNotice('success', 'تم حفظ إعدادات الكلان بنجاح ✓');
    } catch (err) {
      showNotice('error', extractErrText(err));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleDeleteClanMsg = async (msgId: string) => {
    if (!clanId) return;
    try {
      await deleteClanMessage(clanId, msgId);
      showNotice('success', 'تم حذف الرسالة.');
    } catch (err) {
      showNotice('error', extractErrText(err));
    }
  };

  // =========================================================================
  // VIEW 1: NO CLAN YET -> CLASH / HAY DAY CLAN LOBBY (BROWSE OR CREATE)
  // =========================================================================
  if (!clanId) {
    return (
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {notice && (
          <div
            className={`mx-3 sm:mx-4 mt-3 px-3.5 py-2.5 rounded-2xl text-xs font-black flex items-center gap-2 border shrink-0 ${
              notice.kind === 'success'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : notice.kind === 'warning'
                  ? 'bg-amber-50 border-amber-400 text-amber-950'
                  : 'bg-rose-50 border-rose-300 text-rose-900'
            }`}
          >
            {notice.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : notice.kind === 'warning' ? (
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
            ) : (
              <ShieldAlert className="w-4 h-4 shrink-0" />
            )}
            <span className="leading-snug">{notice.text}</span>
          </div>
        )}

        {/* Lobby Header Toggle: Browse vs Create */}
        <div className="shrink-0 px-3 sm:px-5 pt-3 pb-2">
          <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-amber-100/80 border-2 border-amber-300/80">
            <button
              type="button"
              onClick={() => {
                soundManager.playClick(soundEnabled);
                setLobbyMode('browse');
              }}
              className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer transition ${
                lobbyMode === 'browse'
                  ? 'bg-white text-slate-950 shadow-sm border border-amber-300'
                  : 'text-amber-950/75 hover:text-slate-950'
              }`}
            >
              <Search className="w-4 h-4" />
              <span>تصفح الكلانات ({publicClans.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundManager.playClick(soundEnabled);
                setLobbyMode('create');
              }}
              className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer transition ${
                lobbyMode === 'create'
                  ? 'bg-gradient-to-l from-amber-500 to-yellow-400 text-slate-950 shadow-sm border border-amber-600'
                  : 'text-amber-950/75 hover:text-slate-950'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>إنشاء كلان جديد</span>
            </button>
          </div>
        </div>

        {lobbyMode === 'browse' ? (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Search by Clan ID / Tag / Name & Refresh Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleRunClanIdSearch();
              }}
              className="shrink-0 px-3 sm:px-5 pb-3 flex items-center gap-2"
            >
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  dir="auto"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (!e.target.value.trim()) {
                      setDirectSearchClan(null);
                      setDirectSearchNotFound(false);
                    }
                  }}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder="ابحث بـ ايدي الكلان (Clan ID) أو الاسم أو #TAG..."
                  className="w-full min-h-[42px] bg-slate-100 border-2 border-slate-200 focus:border-amber-400 rounded-2xl pr-10 pl-3 py-2 text-xs sm:text-sm font-bold text-slate-900 placeholder-slate-400 outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={directSearching || !searchQuery.trim()}
                className="h-[42px] px-3 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0 transition"
              >
                {directSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                <span>بحث</span>
              </button>
              <button
                type="button"
                disabled={clansLoading}
                onClick={() => void loadPublicClans()}
                aria-label="تحديث الكلانات"
                className="w-[42px] h-[42px] rounded-2xl bg-amber-100 hover:bg-amber-200 border-2 border-amber-300 text-amber-900 flex items-center justify-center cursor-pointer disabled:opacity-50 shrink-0 transition"
              >
                <RefreshCw className={`w-4 h-4 ${clansLoading ? 'animate-spin' : ''}`} />
              </button>
            </form>

            {directSearchNotFound && searchQuery.trim() && filteredPublicClans.length === 0 && (
              <div className="mx-3 sm:mx-5 mb-2.5 px-3 py-2 rounded-2xl bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-800">
                لم يتم العثور على كلان يطابق «{searchQuery.trim()}». تأكد من ايدي الكلان الكامل.
              </div>
            )}

            {/* Clans Grid + Incoming Invites */}
            <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 pb-5 space-y-3">
              {incomingInvites.length > 0 && (
                <div className="bg-gradient-to-l from-sky-50 via-amber-50 to-sky-50 border-2 border-sky-400 rounded-2xl p-3 space-y-2 shadow-sm">
                  <div className="text-xs font-black text-sky-950 flex items-center gap-1.5">
                    <UserPlus className="w-4 h-4 text-sky-600" />
                    <span>دعوات الكلان الواردة إليك ({incomingInvites.length})</span>
                  </div>
                  <div className="space-y-2">
                    {incomingInvites.map((invite) => {
                      const isBusy = busyInviteId === invite.id;
                      return (
                        <div
                          key={invite.id}
                          className="bg-white border border-sky-200 rounded-2xl p-2.5 flex items-center justify-between gap-2 flex-wrap"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ClanEmblemBadge
                              emblemId={invite.emblemId}
                              emblemColor={invite.emblemColor}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-black text-slate-950 truncate">
                                  {invite.clanName}
                                </span>
                                <span dir="ltr" className="text-[10px] font-mono font-black bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded">
                                  #{invite.clanTag}
                                </span>
                              </div>
                              <p className="text-[10.5px] font-bold text-slate-600 truncate">
                                دعاك الصديق: <span className="text-slate-900 font-black">{invite.inviterName}</span>
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleAcceptInvite(invite)}
                              className="min-h-[34px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                              <span>قبول والانضمام</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeclineInvite(invite)}
                              className="min-h-[34px] px-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-black cursor-pointer disabled:opacity-50"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {clansLoading && publicClans.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500">
                  <Loader2 className="w-7 h-7 animate-spin text-amber-500" />
                  <p className="text-xs font-bold">جاري تحميل الكلانات...</p>
                </div>
              ) : filteredPublicClans.length === 0 ? (
                <div className="bg-amber-50/70 border-2 border-dashed border-amber-300 rounded-3xl p-8 text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-amber-100 border border-amber-300 flex items-center justify-center mx-auto">
                    <Shield className="w-7 h-7 text-amber-600" />
                  </div>
                  <p className="text-sm font-black text-slate-900">
                    {searchQuery.trim()
                      ? 'لا توجد كلانات مطابقة لبحثك'
                      : 'لا توجد كلانات متاحة حالياً'}
                  </p>
                  <p className="text-xs font-bold text-slate-500">
                    كن أنت الأول وأسّس كلاناً جديداً لدعوة أصدقائك أو شاركهم ايدي الكلان!
                  </p>
                  <button
                    type="button"
                    onClick={() => setLobbyMode('create')}
                    className="px-5 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer transition shadow-sm"
                  >
                    + إنشاء كلان الآن
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredPublicClans.map((clan) => {
                    const isClosed = clan.joinType === 'closed';
                    const isFull = clan.memberCount >= clan.maxMembers;
                    const levelTooLow = currentLevel < clan.minLevel;
                    const canJoin = !isClosed && !isFull && !levelTooLow;

                    return (
                      <div
                        key={clan.id}
                        className="bg-white border-2 border-amber-200 hover:border-amber-400 rounded-2xl p-3.5 shadow-sm flex flex-col justify-between gap-2.5 transition"
                      >
                        <div className="flex items-start gap-3">
                          <ClanEmblemBadge
                            emblemId={clan.emblemId}
                            emblemColor={clan.emblemColor}
                            size="md"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-sm font-black text-slate-950 truncate">
                                {clan.name}
                              </h3>
                              <span
                                dir="ltr"
                                className="text-[10.5px] font-mono font-black text-amber-800 bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded-md shrink-0"
                              >
                                #{clan.tag}
                              </span>
                            </div>
                            <p className="text-[11px] font-bold text-slate-600">
                              {clan.memberCount}/{clan.maxMembers} عضو · Lv.{clan.minLevel}+ ·{' '}
                              {isClosed ? 'مغلق' : 'مفتوح'}
                            </p>
                            {clan.description && (
                              <p className="text-[11px] font-bold text-slate-500 line-clamp-2 leading-snug">
                                {clan.description}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Copyable Clan ID Bar */}
                        <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1">
                          <span className="text-[10px] font-mono font-bold text-slate-600 truncate" dir="ltr">
                            ID: {clan.id}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyClanIdValue(clan.id)}
                            className="text-[10px] font-black text-sky-700 hover:text-sky-900 flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {copiedClanId === clan.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedClanId === clan.id ? 'نُسخ' : 'نسخ ID'}</span>
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                          <span className="text-[10.5px] font-bold text-slate-500 truncate">
                            القائد: <span className="text-slate-800 font-black">{clan.leaderName}</span>
                          </span>
                          <button
                            type="button"
                            disabled={!canJoin || joiningClanId === clan.id}
                            onClick={() => void handleJoinClan(clan)}
                            className={`min-h-[36px] px-4 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition shrink-0 ${
                              canJoin
                                ? 'bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white shadow-sm'
                                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {joiningClanId === clan.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : isClosed ? (
                              <>
                                <Lock className="w-3.5 h-3.5" />
                                <span>مغلق</span>
                              </>
                            ) : isFull ? (
                              <span>ممتلئ</span>
                            ) : levelTooLow ? (
                              <span>يتطلب Lv.{clan.minLevel}</span>
                            ) : (
                              <>
                                <UserPlus className="w-3.5 h-3.5" />
                                <span>انضمام</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* CREATE CLAN FORM (Clash of Clans Shield Builder) */
          <form
            onSubmit={handleCreateClan}
            className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 pb-6 space-y-4"
          >
            {/* Live Preview Card */}
            <div className="bg-gradient-to-l from-slate-950 via-sky-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-4 text-white flex items-center gap-3.5 shadow-md">
              <ClanEmblemBadge emblemId={createEmblem} emblemColor={createColor} size="lg" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-base font-black text-white truncate">
                    {createName.trim() || 'اسم كلانك الجديد'}
                  </span>
                  <span
                    dir="ltr"
                    className="text-[11px] font-mono font-black px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950"
                  >
                    #{sanitizeClanTag(createTag) || 'TAG'}
                  </span>
                </div>
                <p className="text-[11px] font-bold text-sky-200">
                  1/50 عضو · {createJoinType === 'open' ? 'مفتوح للجميع' : 'مغلق'} · Lv.{createMinLevel}+
                </p>
                {createDesc.trim() && (
                  <p className="text-[11px] font-bold text-slate-300 truncate">{createDesc.trim()}</p>
                )}
              </div>
            </div>

            {/* Name & Tag */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-black text-slate-800 block">اسم الكلان</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={30}
                  dir="auto"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder="مثال: أبطال القمة"
                  className="w-full min-h-[44px] bg-slate-50 border-2 border-slate-200 focus:border-amber-400 rounded-2xl px-3.5 py-2 text-sm font-bold text-slate-900 outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-black text-slate-800 block">وسم الكلان (#TAG)</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={8}
                  dir="ltr"
                  value={createTag}
                  onChange={(e) => setCreateTag(sanitizeClanTag(e.target.value))}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder="APEX"
                  className="w-full min-h-[44px] bg-slate-50 border-2 border-slate-200 focus:border-amber-400 rounded-2xl px-3.5 py-2 text-sm font-mono font-black uppercase text-slate-900 outline-none"
                />
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1">
              <label className="text-xs font-black text-slate-800 block">وصف الكلان (اختياري)</label>
              <input
                type="text"
                maxLength={160}
                dir="auto"
                value={createDesc}
                onChange={(e) => setCreateDesc(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder="كلان متعاون للدردشة والتحديات اليومية..."
                className="w-full min-h-[44px] bg-slate-50 border-2 border-slate-200 focus:border-amber-400 rounded-2xl px-3.5 py-2 text-sm font-bold text-slate-900 outline-none"
              />
            </div>

            {/* Shield Emblem Icon & Color Picker */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
                <div className="text-xs font-black text-slate-800">أيقونة الدرع</div>
                <div className="grid grid-cols-4 gap-2">
                  {CLAN_EMBLEM_IDS.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCreateEmblem(id)}
                      className={`h-10 rounded-xl border-2 flex items-center justify-center cursor-pointer transition ${
                        createEmblem === id
                          ? 'bg-amber-400 border-amber-600 text-slate-950 shadow-sm'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-amber-50'
                      }`}
                    >
                      {EMBLEM_ICON_BUTTON(id)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
                <div className="text-xs font-black text-slate-800">لون الشعار</div>
                <div className="grid grid-cols-3 gap-2">
                  {COLOR_SWATCHES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCreateColor(c.id)}
                      className={`h-10 rounded-xl border-2 px-2 flex items-center justify-center gap-1.5 text-[11px] font-black cursor-pointer transition ${
                        createColor === c.id
                          ? 'bg-white border-slate-900 text-slate-950 shadow-sm'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <span className={`w-3.5 h-3.5 rounded-full ${c.bg} shrink-0`} />
                      <span>{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Join Type & Min Level */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
                <div className="text-xs font-black text-slate-800">سياسة الانضمام</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCreateJoinType('open')}
                    className={`min-h-[40px] rounded-xl border-2 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition ${
                      createJoinType === 'open'
                        ? 'bg-emerald-600 border-emerald-700 text-white'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>مفتوح للجميع</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateJoinType('closed')}
                    className={`min-h-[40px] rounded-xl border-2 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition ${
                      createJoinType === 'closed'
                        ? 'bg-rose-600 border-rose-700 text-white'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>مغلق</span>
                  </button>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
                <div className="text-xs font-black text-slate-800">أقل مستوى مطلوب</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[1, 5, 10, 20].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setCreateMinLevel(lvl)}
                      className={`min-h-[40px] rounded-xl border-2 font-mono text-xs font-black cursor-pointer transition ${
                        createMinLevel === lvl
                          ? 'bg-sky-600 border-sky-700 text-white'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      Lv.{lvl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={creating || createName.trim().length < 2 || sanitizeClanTag(createTag).length < 2}
              className="w-full min-h-[48px] rounded-2xl bg-gradient-to-l from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 active:scale-[0.99] text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50 transition"
            >
              {creating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Shield className="w-5 h-5" />}
              <span>تأسيس الكلان مجاناً</span>
            </button>
          </form>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: IN A CLAN -> BANNER HEADER + CLAN CHAT / ROSTER / SETTINGS
  // =========================================================================
  const myRole: ClanRole = myMembership?.role || 'member';
  const isClanLeaderRole = myRole === 'leader';
  const canManageMembers = myRole === 'leader' || myRole === 'coleader' || isAdmin;

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Clash-style Clan Banner Header */}
      <div className="shrink-0 bg-gradient-to-l from-slate-900 via-sky-950 to-slate-900 text-white px-3 sm:px-5 py-3 border-b-2 border-amber-400/70">
        <div className="flex items-center justify-between gap-2.5 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <ClanEmblemBadge
              emblemId={clanDoc?.emblemId || 'shield'}
              emblemColor={clanDoc?.emblemColor || 'amber'}
              size="sm"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="text-sm sm:text-base font-black text-white truncate">
                  {clanDoc?.name || clanName || 'كلان'}
                </h2>
                {clanDoc?.tag && (
                  <span
                    dir="ltr"
                    className="text-[10px] font-mono font-black px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 leading-none"
                  >
                    #{clanDoc.tag}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                <p className="text-[11px] font-bold text-sky-200/90 truncate">
                  {clanDoc ? `${clanDoc.memberCount}/${clanDoc.maxMembers} عضو` : '...'} · رتبتك:{' '}
                  <span className="text-amber-300 font-black">{getClanRoleLabel(myRole)}</span>
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopyClanIdValue(clanId)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-[10px] font-mono font-black text-amber-200 cursor-pointer transition"
                  title="انسخ ايدي الكلان لإرساله لأصدقائك"
                >
                  {copiedClanId === clanId ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                  <span dir="ltr">ID: {clanId}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundManager.playClick(soundEnabled);
                setInClanView('chat');
              }}
              className={`h-9 px-3 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition ${
                inClanView === 'chat'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>الدردشة</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundManager.playClick(soundEnabled);
                setInClanView('roster');
              }}
              className={`h-9 px-3 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition ${
                inClanView === 'roster'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>الأعضاء ({members.length || clanDoc?.memberCount || 1})</span>
            </button>
            {(isClanLeaderRole || isAdmin) && (
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick(soundEnabled);
                  setInClanView(inClanView === 'settings' ? 'roster' : 'settings');
                }}
                aria-label="إعدادات الكلان"
                title="إعدادات الكلان"
                className={`w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer transition ${
                  inClanView === 'settings'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
              >
                <Settings2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {notice && (
        <div
          className={`mx-3 sm:mx-4 mt-2.5 px-3.5 py-2.5 rounded-2xl text-xs font-black flex items-center gap-2 border shrink-0 ${
            notice.kind === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : notice.kind === 'warning'
                ? 'bg-amber-50 border-amber-400 text-amber-950'
                : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}
        >
          {notice.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : notice.kind === 'warning' ? (
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
          ) : (
            <ShieldAlert className="w-4 h-4 shrink-0" />
          )}
          <span className="leading-snug">{notice.text}</span>
        </div>
      )}

      {inClanView === 'chat' ? (
        <>
          {/* Live Clan Messages Feed */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-4 space-y-2.5">
            {!membershipResolved ? (
              <div className="py-12 flex items-center justify-center gap-2 text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin text-amber-500" />
                <span className="text-xs font-bold">جاري فتح دردشة الكلان...</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-500 space-y-2">
                <ClanEmblemBadge
                  emblemId={clanDoc?.emblemId || 'shield'}
                  emblemColor={clanDoc?.emblemColor || 'amber'}
                  size="lg"
                />
                <p className="text-sm font-black text-slate-900">
                  مرحباً بكم في دردشة «{clanDoc?.name || clanName}»
                </p>
                <p className="text-xs font-bold text-slate-500">
                  هذه الدردشة خاصة بأعضاء كلانك فقط. أرسل أول رسالة لأصدقائك!
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                if (msg.kind === 'system') {
                  return (
                    <div key={msg.id} className="flex justify-center my-1">
                      <div className="px-3.5 py-1.5 rounded-full bg-amber-100/80 border border-amber-300/80 text-amber-950 text-[11px] font-black text-center">
                        {msg.text}
                      </div>
                    </div>
                  );
                }

                const isMine = msg.uid === currentUid;
                const voiceKey = `clan_${msg.id}`;
                const isThisPlaying = voicePlayingId === voiceKey;
                const isThisLoading = voiceLoadingId === voiceKey;
                const isLeaderSender = msg.senderRole === 'leader';
                const isCoLeaderSender = msg.senderRole === 'coleader';

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[88%] sm:max-w-[72%] rounded-2xl px-3.5 py-2.5 shadow-sm border ${
                        isLeaderSender
                          ? 'bg-gradient-to-l from-amber-950 to-slate-900 text-white border-amber-400'
                          : isMine
                            ? 'bg-emerald-600 text-white border-emerald-700'
                            : 'bg-white text-slate-900 border-amber-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 mb-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {isLeaderSender && (
                            <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          )}
                          {isCoLeaderSender && (
                            <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          )}
                          <span
                            className={`text-[11px] font-black truncate ${
                              isLeaderSender
                                ? 'text-amber-300'
                                : isMine
                                  ? 'text-emerald-50'
                                  : 'text-slate-900'
                            }`}
                          >
                            {msg.senderName}
                          </span>
                          <span
                            className={`text-[9.5px] font-bold shrink-0 ${
                              isLeaderSender || isMine ? 'text-white/75' : 'text-slate-500'
                            }`}
                          >
                            · {getClanRoleLabel(msg.senderRole)} · Lv.{msg.senderLevel}
                          </span>
                        </div>
                        <span
                          className={`text-[9.5px] font-mono shrink-0 ${
                            isLeaderSender || isMine ? 'text-white/70' : 'text-slate-400'
                          }`}
                        >
                          {formatTime(msg.createdAtMs)}
                        </span>
                      </div>

                      <p
                        dir="auto"
                        className="text-[13.5px] font-bold leading-relaxed break-words whitespace-pre-wrap"
                      >
                        {msg.text}
                      </p>

                      {/* Footer: Infinity Tab One Voice + Leader/Co-Leader Delete */}
                      <div
                        className={`flex items-center justify-between gap-2 mt-2 pt-1.5 border-t flex-wrap ${
                          isLeaderSender || isMine ? 'border-white/20' : 'border-slate-200/90'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onToggleVoice(voiceKey, msg.text, msg.senderName)}
                          className={`px-2.5 py-1 rounded-xl text-[10.5px] font-black flex items-center gap-1.5 cursor-pointer active:scale-95 transition ${
                            !hasVoiceSubscription
                              ? isLeaderSender || isMine
                                ? 'bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 border border-amber-300/40'
                                : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300'
                              : isThisPlaying
                                ? 'bg-amber-400 text-slate-950 shadow-sm'
                                : isThisLoading
                                  ? 'bg-indigo-500 text-white'
                                  : isLeaderSender || isMine
                                    ? 'bg-white/15 hover:bg-white/25 text-white'
                                    : 'bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200'
                          }`}
                        >
                          {!hasVoiceSubscription ? (
                            <>
                              <Lock className="w-3 h-3 shrink-0" />
                              <span>صوت ·</span>
                              <span dir="ltr">Infinity Tab One</span>
                            </>
                          ) : isThisLoading ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                              <span>جاري التجهيز...</span>
                            </>
                          ) : isThisPlaying ? (
                            <>
                              <Square className="w-3 h-3 fill-slate-950 shrink-0" />
                              <span>إيقاف</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3.5 h-3.5 shrink-0" />
                              <span>استماع</span>
                            </>
                          )}
                        </button>

                        {canManageMembers && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteClanMsg(msg.id)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer ${
                              isLeaderSender || isMine
                                ? 'bg-white/15 hover:bg-white/25 text-white'
                                : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                            }`}
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>حذف</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Clan Chat Bottom Composer */}
          {isBanned && !isAdmin ? (
            <div className="shrink-0 bg-rose-950 text-white border-t-2 border-rose-500 px-3 sm:px-5 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))]">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-rose-500/25 border border-rose-400/50 text-rose-200 flex items-center justify-center shrink-0">
                  <Eye className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-black text-white">
                    تم حظرك من الكتابة في الشات — مشاهدة فقط
                  </div>
                  <p className="text-[11px] font-bold text-rose-200 leading-snug">
                    {banReason ? `السبب: ${banReason} · ` : ''}
                    يُفتح الحظر بأمر من{' '}
                    <span className="font-mono text-amber-300" dir="ltr">
                      {ADMIN_EMAIL}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="shrink-0 bg-white border-t-2 border-amber-200 px-3 sm:px-5 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              {!isAdmin && chatWarnings > 0 && (
                <div className="mb-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-400 text-amber-950 text-[11px] font-black flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>
                    تحذير ({chatWarnings}/2): التزم بالاحترام داخل الكلان لتجنب منع الكتابة.
                  </span>
                </div>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submitClanMessage();
                }}
                className="flex items-center gap-2.5"
              >
                <input
                  ref={inputRef}
                  type="text"
                  dir="auto"
                  autoComplete="off"
                  maxLength={300}
                  value={clanInput}
                  readOnly={sendingMsg}
                  onChange={(e) => setClanInput(e.target.value)}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      void submitClanMessage();
                    }
                  }}
                  placeholder={`اكتب رسالة لكلان ${clanDoc?.name || clanName || ''}...`}
                  className="flex-1 min-h-[46px] bg-slate-100 border-2 border-slate-200 focus:border-amber-400 rounded-2xl px-4 py-2.5 text-sm font-bold text-slate-900 placeholder-slate-400 outline-none"
                />
                <button
                  type="submit"
                  disabled={sendingMsg || !clanInput.trim() || !myMembership}
                  aria-label="إرسال إلى الكلان"
                  className="min-w-[52px] min-h-[46px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white flex items-center justify-center shadow-sm cursor-pointer disabled:opacity-50 transition shrink-0"
                >
                  {sendingMsg ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Send className="w-5 h-5" />
                  )}
                </button>
              </form>
            </div>
          )}
        </>
      ) : inClanView === 'settings' && (isClanLeaderRole || isAdmin) ? (
        /* CLAN SETTINGS (LEADER / ADMIN) */
        <form
          onSubmit={handleSaveClanSettings}
          className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-4 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-black text-slate-900">تعديل هوية وإعدادات الكلان</h3>
            <button
              type="button"
              onClick={() => setInClanView('roster')}
              className="text-xs font-black text-sky-700 hover:underline cursor-pointer"
            >
              عودة للأعضاء
            </button>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-black text-slate-800 block">اسم الكلان</label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={30}
              dir="auto"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              className="w-full min-h-[44px] bg-slate-50 border-2 border-slate-200 focus:border-amber-400 rounded-2xl px-3.5 py-2 text-sm font-bold text-slate-900 outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-black text-slate-800 block">وصف الكلان</label>
            <input
              type="text"
              maxLength={160}
              dir="auto"
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              className="w-full min-h-[44px] bg-slate-50 border-2 border-slate-200 focus:border-amber-400 rounded-2xl px-3.5 py-2 text-sm font-bold text-slate-900 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
              <div className="text-xs font-black text-slate-800">أيقونة الدرع</div>
              <div className="grid grid-cols-4 gap-2">
                {CLAN_EMBLEM_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setEditEmblem(id)}
                    className={`h-10 rounded-xl border-2 flex items-center justify-center cursor-pointer transition ${
                      editEmblem === id
                        ? 'bg-amber-400 border-amber-600 text-slate-950'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    {EMBLEM_ICON_BUTTON(id)}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
              <div className="text-xs font-black text-slate-800">لون الشعار</div>
              <div className="grid grid-cols-3 gap-2">
                {COLOR_SWATCHES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setEditColor(c.id)}
                    className={`h-10 rounded-xl border-2 px-2 flex items-center justify-center gap-1.5 text-[11px] font-black cursor-pointer transition ${
                      editColor === c.id
                        ? 'bg-white border-slate-900 text-slate-950'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <span className={`w-3.5 h-3.5 rounded-full ${c.bg} shrink-0`} />
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
              <div className="text-xs font-black text-slate-800">سياسة الانضمام</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEditJoinType('open')}
                  className={`min-h-[40px] rounded-xl border-2 text-xs font-black cursor-pointer ${
                    editJoinType === 'open'
                      ? 'bg-emerald-600 border-emerald-700 text-white'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  مفتوح
                </button>
                <button
                  type="button"
                  onClick={() => setEditJoinType('closed')}
                  className={`min-h-[40px] rounded-xl border-2 text-xs font-black cursor-pointer ${
                    editJoinType === 'closed'
                      ? 'bg-rose-600 border-rose-700 text-white'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  مغلق
                </button>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
              <div className="text-xs font-black text-slate-800">أقل مستوى مطلوب</div>
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 5, 10, 20].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setEditMinLevel(lvl)}
                    className={`min-h-[40px] rounded-xl border-2 font-mono text-xs font-black cursor-pointer ${
                      editMinLevel === lvl
                        ? 'bg-sky-600 border-sky-700 text-white'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    Lv.{lvl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingSettings || editName.trim().length < 2}
            className="w-full min-h-[46px] rounded-2xl bg-sky-600 hover:bg-sky-500 text-white font-black text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition"
          >
            {savingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            <span>حفظ التعديلات</span>
          </button>
        </form>
      ) : (
        /* CLAN ROSTER, INVITE FRIENDS & MEMBERSHIP MANAGEMENT */
        <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-4 space-y-3">
          {clanDoc?.description && (
            <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-3 text-xs font-bold text-amber-950">
              {clanDoc.description}
            </div>
          )}

          {/* Share Clan ID & Invite Friends Panel */}
          {clanDoc && (
            <div className="bg-sky-50/90 border-2 border-sky-300 rounded-2xl p-3 space-y-2.5 shadow-sm">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-xs font-black text-sky-950 flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-sky-600" />
                  <span>إضافة ودعوة أصدقاء للكلان</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyClanIdValue(clanId)}
                  className="px-2.5 py-1 rounded-xl bg-white hover:bg-sky-100 border border-sky-300 text-[10.5px] font-mono font-black text-sky-900 flex items-center gap-1 cursor-pointer"
                >
                  {copiedClanId === clanId ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  <span dir="ltr">ID: {clanId}</span>
                </button>
              </div>

              <form onSubmit={handleInviteByStarkId} className="flex items-center gap-1.5">
                <input
                  type="text"
                  dir="ltr"
                  inputMode="numeric"
                  maxLength={6}
                  value={inviteStarkIdInput}
                  onChange={(e) => setInviteStarkIdInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder="STARK ID (6 أرقام)"
                  className="flex-1 min-w-0 min-h-[38px] bg-white border border-sky-300 rounded-xl px-3 text-center text-xs font-mono font-black tracking-[0.2em] text-slate-900 outline-none tabular-nums"
                />
                <button
                  type="submit"
                  disabled={invitingByStarkId || inviteStarkIdInput.length !== 6}
                  className="min-h-[38px] px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {invitingByStarkId ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5" />}
                  <span>دعوة</span>
                </button>
              </form>

              {savedFriends.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10.5px] font-black text-slate-600">
                    دعوة سريعة من أصدقائك:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {savedFriends
                      .filter((f) => !members.some((m) => m.uid === f.uid))
                      .map((friend) => (
                        <button
                          key={friend.uid}
                          type="button"
                          disabled={invitingUid === friend.uid}
                          onClick={() => void handleInviteFriendToClan(friend)}
                          className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-emerald-50 border border-sky-200 hover:border-emerald-400 text-[11px] font-black text-slate-900 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {invitingUid === friend.uid ? (
                            <Loader2 className="w-3 h-3 animate-spin text-emerald-600" />
                          ) : (
                            <UserPlus className="w-3 h-3 text-emerald-600" />
                          )}
                          <span>{friend.displayName}</span>
                          <span dir="ltr" className="text-[9.5px] font-mono text-slate-500">
                            #{friend.starkId}
                          </span>
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            {members.map((m, idx) => {
              const isMe = m.uid === currentUid;
              const isBusy = busyMemberUid === m.uid;
              const canLeaderPromote =
                (isClanLeaderRole || isAdmin) && !isMe && m.role !== 'leader';
              const canKickTarget =
                !isMe &&
                m.role !== 'leader' &&
                (isClanLeaderRole || isAdmin || (myRole === 'coleader' && m.role === 'member'));

              return (
                <div
                  key={m.uid}
                  className={`rounded-2xl border-2 p-3 flex items-center justify-between gap-2 flex-wrap ${
                    isMe
                      ? 'bg-sky-50/70 border-sky-300'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-xl bg-slate-900 text-amber-300 font-mono text-xs font-black flex items-center justify-center shrink-0">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {m.role === 'leader' && (
                          <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        )}
                        {m.role === 'coleader' && (
                          <ShieldCheck className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                        )}
                        <span className="text-xs sm:text-sm font-black text-slate-950 truncate">
                          {m.displayName} {isMe ? '(أنت)' : ''}
                        </span>
                      </div>
                      <p className="text-[11px] font-bold text-slate-600">
                        {getClanRoleLabel(m.role)} · Lv.{m.level} ·{' '}
                        {m.totalPointsEarned.toLocaleString()} نقطة
                      </p>
                    </div>
                  </div>

                  {(canLeaderPromote || canKickTarget) && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {canLeaderPromote && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleRole(m)}
                          className="px-2.5 py-1.5 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 text-[11px] font-black cursor-pointer disabled:opacity-50"
                        >
                          {m.role === 'coleader' ? 'تخفيض لعضو' : 'ترقية لنائب'}
                        </button>
                      )}
                      {canKickTarget &&
                        (confirmKickUid === m.uid ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleConfirmKick(m)}
                              className="px-2.5 py-1.5 rounded-xl bg-rose-600 text-white text-[11px] font-black cursor-pointer"
                            >
                              تأكيد الطرد
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmKickUid(null)}
                              className="px-2 py-1.5 rounded-xl bg-slate-200 text-slate-700 text-[11px] font-black cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmKickUid(m.uid)}
                            className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-black flex items-center gap-1 cursor-pointer"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                            <span>طرد</span>
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Leave / Disband Clan Control */}
          <div className="pt-3 border-t border-slate-200">
            {!confirmLeave ? (
              <button
                type="button"
                onClick={() => setConfirmLeave(true)}
                className="w-full min-h-[44px] rounded-2xl bg-rose-50 hover:bg-rose-100 border-2 border-rose-300 text-rose-800 text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <LogOut className="w-4 h-4" />
                <span>
                  {clanDoc && clanDoc.memberCount <= 1 && isClanLeaderRole
                    ? 'حل الكلان ومغادرته'
                    : 'مغادرة الكلان'}
                </span>
              </button>
            ) : (
              <div className="bg-rose-50 border-2 border-rose-400 rounded-2xl p-3 space-y-2.5">
                <p className="text-xs font-black text-rose-950 text-center">
                  {clanDoc && clanDoc.memberCount <= 1 && isClanLeaderRole
                    ? 'أنت آخر عضو؛ مغادرتك ستحذف الكلان نهائياً. هل تريد المتابعة؟'
                    : isClanLeaderRole
                      ? 'أنت القائد؛ عند مغادرتك ستنتقل القيادة تلقائياً إلى نائب القائد أو أقدم عضو. هل تريد المتابعة؟'
                      : 'هل أنت متأكد أنك تريد مغادرة هذا الكلان؟'}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={leaving}
                    onClick={() => void handleLeaveClan()}
                    className="min-h-[40px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {leaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>تأكيد المغادرة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmLeave(false)}
                    className="min-h-[40px] rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-black cursor-pointer"
                  >
                    تراجع
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
