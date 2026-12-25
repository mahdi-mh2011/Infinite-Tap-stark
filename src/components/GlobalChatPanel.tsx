import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Ban,
  Bot,
  CheckCircle2,
  Crown,
  Loader2,
  Lock,
  MessageCircle,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  ChatMessageRecord,
  CloudPlayerRecord,
  PlayerBanRecord,
  adminDeleteChatMessage,
  adminSetPlayerBan,
  adminSubscribeAllBans,
  applyMagicAiBan,
  listAllCloudPlayersForAdmin,
  sendGlobalChatMessage,
  subscribeGlobalChat,
} from '../utils/cloudSave';
import { soundManager } from '../utils/audio';

interface MagicAiLogEntry {
  id: string;
  role: 'admin' | 'ai';
  text: string;
  status?: 'ok' | 'error';
  time: number;
}

const MAGIC_AI_QUICK_COMMANDS = [
  'اعرض المحظورين',
  'اعرض اللاعبين',
  'احظر آخر مرسل',
  'احذف آخر رسالة',
];

function extractErrorDetail(err: unknown): string {
  if (!err || typeof err !== 'object') return '';
  const maybeErr = err as { code?: string; message?: string };
  if (typeof maybeErr.code === 'string' && maybeErr.code) return maybeErr.code;
  if (typeof maybeErr.message === 'string' && maybeErr.message) {
    try {
      const parsed = JSON.parse(maybeErr.message) as { error?: string };
      if (parsed && typeof parsed.error === 'string' && parsed.error) {
        return parsed.error.slice(0, 120);
      }
    } catch {
      // Plain error string
    }
    return maybeErr.message.slice(0, 120);
  }
  return '';
}

function normalizeLookup(raw: string): string {
  return raw.trim().toLowerCase().replace(/^#+/, '').replace(/^@+/, '');
}

interface GlobalChatPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onUnreadCountChange?: (count: number) => void;
  currentUid: string | null;
  currentDisplayName: string;
  currentEmail: string | null;
  currentLevel: number;
  isAdmin: boolean;
  isBanned: boolean;
  soundEnabled: boolean;
  onOpenAccount: () => void;
  onAutoBanned: (reason: string, offendingMessage: string) => void;
}

const SEND_COOLDOWN_MS = 2000;

export const GlobalChatPanel: React.FC<GlobalChatPanelProps> = ({
  isOpen,
  onClose,
  onUnreadCountChange,
  currentUid,
  currentDisplayName,
  currentEmail,
  currentLevel,
  isAdmin,
  isBanned,
  soundEnabled,
  onOpenAccount,
  onAutoBanned,
}) => {
  const [activeView, setActiveView] = useState<'chat' | 'magic_ai' | 'bans'>('chat');
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [chatError, setChatError] = useState<string | null>(null);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [statusNotice, setStatusNotice] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const [confirmBanTarget, setConfirmBanTarget] = useState<ChatMessageRecord | null>(null);
  const [banReasonInput, setBanReasonInput] = useState('مخالفة قوانين الشات');
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [bansList, setBansList] = useState<PlayerBanRecord[]>([]);
  const [playersList, setPlayersList] = useState<CloudPlayerRecord[]>([]);
  const [playersLoading, setPlayersLoading] = useState(false);

  // Admin-only Magic AI command console state
  const [magicInput, setMagicInput] = useState('');
  const [magicBusy, setMagicBusy] = useState(false);
  const [magicLogs, setMagicLogs] = useState<MagicAiLogEntry[]>([
    {
      id: 'welcome',
      role: 'ai',
      text: 'أهلاً بك يا مدير STARK. اكتب أي أمر باللغة العربية أو الإنجليزية وسأنفذه فوراً — مثل: «احظر فلان بسبب السب»، «افتح الحظر عن فلان»، «افتح الحظر عن الجميع»، «اعرض المحظورين»، أو «احذف آخر رسالة».',
      status: 'ok',
      time: Date.now(),
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const magicEndRef = useRef<HTMLDivElement | null>(null);
  const lastSeenCountRef = useRef<number>(0);
  const unreadRef = useRef<number>(0);
  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;

  const isSignedIn = Boolean(currentUid);

  // Ensure non-admins can never stay on any admin-only view
  useEffect(() => {
    if (!isAdmin && activeView !== 'chat') {
      setActiveView('chat');
    }
  }, [isAdmin, activeView]);

  // Single live listener for chat messages (keeps unread badge live & opening instant)
  useEffect(() => {
    if (!currentUid || isBanned) {
      setMessages([]);
      lastSeenCountRef.current = 0;
      unreadRef.current = 0;
      onUnreadCountChange?.(0);
      return;
    }
    setChatError(null);
    const unsub = subscribeGlobalChat(
      (list) => {
        setMessages(list);
        if (!isOpenRef.current) {
          const added = Math.max(0, list.length - lastSeenCountRef.current);
          if (lastSeenCountRef.current > 0 && added > 0) {
            unreadRef.current = Math.min(99, unreadRef.current + added);
            onUnreadCountChange?.(unreadRef.current);
          }
        } else {
          unreadRef.current = 0;
          onUnreadCountChange?.(0);
        }
        lastSeenCountRef.current = list.length;
      },
      (err) => {
        console.error('Global chat error:', err);
        const detail = extractErrorDetail(err);
        setChatError(
          detail
            ? `تعذر تحميل الرسائل (${detail}).`
            : 'تعذر تحميل الرسائل الآن. تأكد من اتصالك بالإنترنت.'
        );
      }
    );
    return unsub;
  }, [currentUid, isBanned, onUnreadCountChange]);

  // Clear unread count whenever chat opens
  useEffect(() => {
    if (isOpen) {
      unreadRef.current = 0;
      onUnreadCountChange?.(0);
    }
  }, [isOpen, onUnreadCountChange]);

  // Admin-only live bans listener & player directory (never attached for non-admin accounts)
  useEffect(() => {
    if (!isAdmin || !isOpen) {
      if (!isAdmin) {
        setBansList([]);
        setPlayersList([]);
      }
      return;
    }
    const unsub = adminSubscribeAllBans(
      (list) => setBansList(list),
      (err) => {
        console.error('Admin bans subscribe error:', err);
        setStatusNotice({ kind: 'error', text: 'تعذر تحميل قائمة المحظورين.' });
      }
    );

    let cancelled = false;
    setPlayersLoading(true);
    void listAllCloudPlayersForAdmin()
      .then((list) => {
        if (!cancelled) setPlayersList(list);
      })
      .catch((err) => {
        console.error('Admin players list error:', err);
      })
      .finally(() => {
        if (!cancelled) setPlayersLoading(false);
      });

    return () => {
      cancelled = true;
      unsub();
    };
  }, [isAdmin, isOpen]);

  // Smooth scroll to latest message or Magic AI reply when open
  useEffect(() => {
    if (isOpen && activeView === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    } else if (isOpen && activeView === 'magic_ai') {
      magicEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [isOpen, activeView, messages.length, magicLogs.length]);

  // Support Escape key to go back to the game
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmBanTarget) {
          setConfirmBanTarget(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, confirmBanTarget, onClose]);

  const activeBans = useMemo(
    () => (isAdmin ? bansList.filter((b) => b.banned) : []),
    [bansList, isAdmin]
  );

  if (!isOpen) return null;

  const showNotice = (kind: 'error' | 'success', text: string) => {
    setStatusNotice({ kind, text });
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev?.text === text ? null : prev));
    }, 4000);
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

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUid || sending || isBanned) return;
    const trimmed = inputText.trim().slice(0, 300);
    if (!trimmed) return;

    const now = Date.now();
    if (now < cooldownUntil) {
      const waitSec = Math.ceil((cooldownUntil - now) / 1000);
      showNotice('error', `انتظر ${waitSec} ثوانٍ قبل إرسال رسالة أخرى.`);
      return;
    }

    setSending(true);
    setStatusNotice(null);

    try {
      // Silent server-side screening runs behind the scenes before every message posts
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
        setSending(false);
        return;
      }

      if (modData.abusive || modData.allowed === false) {
        const reason =
          (modData.reason || '').trim() ||
          'مخالفة قوانين الشات العام في Infinite Tap · STARK.';

        if (isAdmin) {
          showNotice('error', `تم إيقاف هذه الرسالة: ${reason}`);
          setInputText('');
          setSending(false);
          return;
        }

        // Permanent hard ban until jafarmhmd04@gmail.com unbans
        setInputText('');
        try {
          await applyMagicAiBan({
            uid: currentUid,
            displayName: currentDisplayName,
            email: currentEmail,
            reason,
            offendingMessage: trimmed,
          });
        } catch {
          // Lock locally even if the network drops right after flagging
        }
        onAutoBanned(reason, trimmed);
        setSending(false);
        return;
      }

      await sendGlobalChatMessage({
        uid: currentUid,
        senderName: currentDisplayName,
        senderLevel: currentLevel,
        isAdmin,
        text: trimmed,
      });

      setInputText('');
      setCooldownUntil(Date.now() + SEND_COOLDOWN_MS);
      soundManager.playClick(soundEnabled);
    } catch (err) {
      console.error('Send chat message error:', err);
      const detail = extractErrorDetail(err);
      showNotice(
        'error',
        detail
          ? `تعذر إرسال الرسالة (${detail}).`
          : 'تعذر إرسال الرسالة الآن. تأكد من اتصالك بالإنترنت.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleConfirmAdminBan = async () => {
    if (!isAdmin || !confirmBanTarget) return;
    const target = confirmBanTarget;
    const reason = (banReasonInput.trim() || 'مخالفة قوانين الشات').slice(0, 200);
    setBusyActionId(`ban_${target.id}`);
    try {
      await adminSetPlayerBan(target.uid, true, reason, {
        displayName: target.senderName,
        offendingMessage: target.text,
      });
      try {
        await adminDeleteChatMessage(target.id);
      } catch {
        // Ignore if already deleted
      }
      setConfirmBanTarget(null);
      setBanReasonInput('مخالفة قوانين الشات');
      showNotice('success', `تم حظر ${target.senderName} من اللعبة وحذف رسالته.`);
    } catch {
      showNotice('error', 'تعذر تنفيذ الحظر الآن.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleAdminDeleteMessage = async (msg: ChatMessageRecord) => {
    if (!isAdmin) return;
    setBusyActionId(`del_${msg.id}`);
    try {
      await adminDeleteChatMessage(msg.id);
      showNotice('success', 'تم حذف الرسالة.');
    } catch {
      showNotice('error', 'تعذر حذف الرسالة.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleAdminUnban = async (ban: PlayerBanRecord) => {
    if (!isAdmin) return;
    setBusyActionId(`unban_${ban.uid}`);
    try {
      await adminSetPlayerBan(ban.uid, false, '', {
        displayName: ban.displayName,
        email: ban.email,
      });
      showNotice('success', `تم فتح الحظر عن ${ban.displayName} بنجاح ✓`);
    } catch {
      showNotice('error', 'تعذر فتح الحظر الآن.');
    } finally {
      setBusyActionId(null);
    }
  };

  const pushMagicLog = (role: 'admin' | 'ai', text: string, status?: 'ok' | 'error') => {
    setMagicLogs((prev) => [
      ...prev.slice(-80),
      {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        role,
        text,
        status,
        time: Date.now(),
      },
    ]);
  };

  const refreshPlayersForAdmin = async (): Promise<CloudPlayerRecord[]> => {
    if (!isAdmin) return [];
    try {
      const fresh = await listAllCloudPlayersForAdmin();
      setPlayersList(fresh);
      return fresh;
    } catch {
      return playersList;
    }
  };

  const resolveBanTarget = (
    rawTarget: string,
    latestPlayers: CloudPlayerRecord[]
  ): { uid: string; displayName: string; email?: string; isProtectedAdmin: boolean } | null => {
    const trimmed = rawTarget.trim();
    if (!trimmed) return null;

    if (trimmed === '__LAST_SENDER__') {
      for (let i = messages.length - 1; i >= 0; i--) {
        const m = messages[i];
        if (!m.isAdmin && m.uid && m.uid !== currentUid) {
          const matchedPlayer = latestPlayers.find((p) => p.uid === m.uid);
          const email = matchedPlayer?.email || '';
          return {
            uid: m.uid,
            displayName: matchedPlayer?.displayName || m.senderName,
            email,
            isProtectedAdmin: email.toLowerCase() === ADMIN_EMAIL,
          };
        }
      }
      return null;
    }

    const q = normalizeLookup(trimmed);
    if (!q) return null;

    // 1. Exact match in player directory first
    const exactPlayer = latestPlayers.find(
      (p) =>
        p.uid.toLowerCase() === q ||
        (p.email && p.email.toLowerCase() === q) ||
        (p.starkId && p.starkId.toLowerCase() === q) ||
        p.displayName.trim().toLowerCase() === q
    );
    if (exactPlayer) {
      return {
        uid: exactPlayer.uid,
        displayName: exactPlayer.displayName,
        email: exactPlayer.email,
        isProtectedAdmin:
          exactPlayer.uid === currentUid ||
          (exactPlayer.email || '').toLowerCase() === ADMIN_EMAIL,
      };
    }

    // 2. Exact match in recent chat messages
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.uid.toLowerCase() === q || m.senderName.trim().toLowerCase() === q) {
        return {
          uid: m.uid,
          displayName: m.senderName,
          isProtectedAdmin: m.uid === currentUid || m.isAdmin,
        };
      }
    }

    // 3. Unique partial match fallback (only if query is >= 2 chars)
    if (q.length >= 2) {
      const partialPlayers = latestPlayers.filter((p) =>
        p.displayName.trim().toLowerCase().includes(q)
      );
      if (partialPlayers.length === 1) {
        const p = partialPlayers[0];
        return {
          uid: p.uid,
          displayName: p.displayName,
          email: p.email,
          isProtectedAdmin:
            p.uid === currentUid || (p.email || '').toLowerCase() === ADMIN_EMAIL,
        };
      }
      for (let i = messages.length - 1; i >= 0; i--) {
        const m = messages[i];
        if (m.senderName.trim().toLowerCase().includes(q)) {
          return {
            uid: m.uid,
            displayName: m.senderName,
            isProtectedAdmin: m.uid === currentUid || m.isAdmin,
          };
        }
      }
    }
    return null;
  };

  const resolveUnbanTarget = (
    rawTarget: string,
    latestPlayers: CloudPlayerRecord[]
  ): { uid: string; displayName: string; email?: string } | null => {
    const q = normalizeLookup(rawTarget);
    if (!q) return null;

    // 1. Exact match in active bans
    const exactBan = activeBans.find(
      (b) =>
        b.uid.toLowerCase() === q ||
        (b.email && b.email.toLowerCase() === q) ||
        b.displayName.trim().toLowerCase() === q
    );
    if (exactBan) {
      return {
        uid: exactBan.uid,
        displayName: exactBan.displayName,
        email: exactBan.email,
      };
    }

    // 2. Exact match in players directory
    const exactPlayer = latestPlayers.find(
      (p) =>
        p.uid.toLowerCase() === q ||
        (p.email && p.email.toLowerCase() === q) ||
        (p.starkId && p.starkId.toLowerCase() === q) ||
        p.displayName.trim().toLowerCase() === q
    );
    if (exactPlayer) {
      return {
        uid: exactPlayer.uid,
        displayName: exactPlayer.displayName,
        email: exactPlayer.email,
      };
    }

    // 3. Partial match fallback (>= 2 chars)
    if (q.length >= 2) {
      const partialBan = activeBans.find((b) =>
        b.displayName.trim().toLowerCase().includes(q)
      );
      if (partialBan) {
        return {
          uid: partialBan.uid,
          displayName: partialBan.displayName,
          email: partialBan.email,
        };
      }
      const partialPlayers = latestPlayers.filter((p) =>
        p.displayName.trim().toLowerCase().includes(q)
      );
      if (partialPlayers.length === 1) {
        const p = partialPlayers[0];
        return {
          uid: p.uid,
          displayName: p.displayName,
          email: p.email,
        };
      }
    }
    return null;
  };

  const runMagicAiCommand = async (rawCommand: string) => {
    if (!isAdmin || magicBusy) return;
    const command = rawCommand.trim().slice(0, 400);
    if (!command) return;

    setMagicInput('');
    pushMagicLog('admin', command);
    setMagicBusy(true);
    soundManager.playClick(soundEnabled);

    try {
      const latestPlayers =
        playersList.length > 0 ? playersList : await refreshPlayersForAdmin();

      const playersHint = latestPlayers.slice(0, 40).map(
        (p) =>
          `${p.displayName} | STARK:${p.starkId || '—'} | ${p.email || ''} | banned:${p.banned ? 'yes' : 'no'}`
      );
      const bansHint = activeBans.slice(0, 40).map(
        (b) => `${b.displayName} | ${b.email || ''} | reason:${b.reason || ''}`
      );

      const res = await fetch('/api/magic-ai-command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command, playersHint, bansHint }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        action?: 'ban' | 'unban' | 'list_bans' | 'list_players' | 'delete_last_message' | 'reply';
        target?: string;
        reason?: string;
        reply?: string;
        error?: string;
      };

      if (!res.ok) {
        pushMagicLog('ai', data.error || 'تعذر تنفيذ الأمر عبر Magic AI حالياً.', 'error');
        return;
      }

      const action = data.action || 'reply';
      const target = (data.target || '').trim();
      const reason = (data.reason || '').trim() || 'مخالفة قوانين Infinite Tap · STARK';
      const reply = (data.reply || '').trim();

      if (action === 'ban') {
        const refreshed = latestPlayers.length > 0 ? latestPlayers : await refreshPlayersForAdmin();
        const found = resolveBanTarget(target, refreshed);
        if (!found) {
          pushMagicLog(
            'ai',
            `لم أجد لاعباً يطابق «${target || 'الاسم المطلوب'}». جرّب كتابة اسمه أو بريده الإلكتروني أو STARK ID من 6 أرقام.`,
            'error'
          );
          return;
        }
        if (found.isProtectedAdmin) {
          pushMagicLog('ai', 'لا يمكن حظر حساب المدير الرسمي (STARK Admin).', 'error');
          return;
        }
        await adminSetPlayerBan(found.uid, true, reason, {
          displayName: found.displayName,
          email: found.email,
        });
        setPlayersList((prev) =>
          prev.map((p) => (p.uid === found.uid ? { ...p, banned: true, banReason: reason } : p))
        );
        pushMagicLog(
          'ai',
          `تم حظر اللاعب «${found.displayName}» من اللعبة نهائياً.\nالسبب: ${reason}`,
          'ok'
        );
        return;
      }

      if (action === 'unban') {
        if (target === '__ALL__') {
          if (activeBans.length === 0) {
            pushMagicLog('ai', 'لا يوجد أي لاعب محظور حالياً لفتح الحظر عنه.', 'ok');
            return;
          }
          let count = 0;
          for (const ban of activeBans) {
            await adminSetPlayerBan(ban.uid, false, '', {
              displayName: ban.displayName,
              email: ban.email,
            });
            count += 1;
          }
          setPlayersList((prev) => prev.map((p) => ({ ...p, banned: false, banReason: '' })));
          pushMagicLog('ai', `تم فتح الحظر عن جميع المحظورين بنجاح (${count} لاعب) ✓`, 'ok');
          return;
        }

        const found = resolveUnbanTarget(target, latestPlayers);
        if (!found) {
          pushMagicLog(
            'ai',
            `لم أجد لاعباً محظوراً يطابق «${target || 'الاسم المطلوب'}». اكتب «اعرض المحظورين» لمعرفة الأسماء الدقيقة.`,
            'error'
          );
          return;
        }
        await adminSetPlayerBan(found.uid, false, '', {
          displayName: found.displayName,
          email: found.email,
        });
        setPlayersList((prev) =>
          prev.map((p) => (p.uid === found.uid ? { ...p, banned: false, banReason: '' } : p))
        );
        pushMagicLog('ai', `تم فتح الحظر عن «${found.displayName}» بنجاح ✓`, 'ok');
        return;
      }

      if (action === 'list_bans') {
        if (activeBans.length === 0) {
          pushMagicLog('ai', 'لا يوجد أي لاعب محظور حالياً ✓', 'ok');
        } else {
          const lines = activeBans.map((b, idx) => {
            const src = b.source === 'magic_ai' ? 'تلقائي' : 'إداري';
            return `${idx + 1}. ${b.displayName}${b.email ? ` (${b.email})` : ''} — ${src} · ${b.reason || 'مخالفة قوانين'}`;
          });
          pushMagicLog('ai', `قائمة المحظورين (${activeBans.length}):\n${lines.join('\n')}`, 'ok');
        }
        return;
      }

      if (action === 'list_players') {
        const refreshed = await refreshPlayersForAdmin();
        if (refreshed.length === 0) {
          pushMagicLog('ai', 'لا يوجد لاعبون مسجّلون حالياً.', 'ok');
        } else {
          const lines = refreshed.slice(0, 30).map((p, idx) => {
            const state = p.banned ? 'محظور' : 'نشط';
            return `${idx + 1}. ${p.displayName} · ID: ${p.starkId || '—'} · ${state}`;
          });
          pushMagicLog(
            'ai',
            `اللاعبون المسجّلون (${refreshed.length}):\n${lines.join('\n')}${
              refreshed.length > 30 ? `\n...و${refreshed.length - 30} لاعب إضافي` : ''
            }`,
            'ok'
          );
        }
        return;
      }

      if (action === 'delete_last_message') {
        const lastMsg = messages[messages.length - 1];
        if (!lastMsg) {
          pushMagicLog('ai', 'لا توجد رسائل في الدردشة لحذفها.', 'ok');
          return;
        }
        await adminDeleteChatMessage(lastMsg.id);
        pushMagicLog(
          'ai',
          `تم حذف آخر رسالة في الدردشة من «${lastMsg.senderName}»: «${lastMsg.text.slice(0, 80)}» ✓`,
          'ok'
        );
        return;
      }

      pushMagicLog('ai', reply || 'تم استلام الأمر.', 'ok');
    } catch (err) {
      console.error('Magic AI execute error:', err);
      const detail = extractErrorDetail(err);
      pushMagicLog(
        'ai',
        detail
          ? `حدث خطأ أثناء تنفيذ الأمر (${detail}).`
          : 'حدث خطأ أثناء تنفيذ الأمر. تأكد من اتصالك بالإنترنت وحاول مجدداً.',
        'error'
      );
    } finally {
      setMagicBusy(false);
    }
  };

  const handleMagicAiSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runMagicAiCommand(magicInput);
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 w-full h-[100dvh] flex flex-col bg-gradient-to-b from-sky-100 via-sky-50 to-amber-50 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="شات Infinite Tap · STARK"
    >
      {/* Full-Width Top Navigation Bar with Back Button + Game Name + STARK */}
      <header className="shrink-0 bg-gradient-to-l from-slate-950 via-sky-950 to-slate-950 text-white border-b-2 border-amber-400/80 px-3 sm:px-5 pt-[max(0.6rem,env(safe-area-inset-top))] pb-3 shadow-md">
        <div className="w-full max-w-[900px] mx-auto flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Prominent Back Button */}
            <button
              type="button"
              onClick={() => {
                soundManager.playClick(soundEnabled);
                onClose();
              }}
              className="h-10 px-3 rounded-2xl bg-white/15 hover:bg-white/25 active:scale-95 border border-white/25 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer transition shrink-0"
              aria-label="رجوع إلى اللعبة"
            >
              <ArrowRight className="w-4 h-4 shrink-0" />
              <span>رجوع</span>
            </button>

            {/* Chat + Game Name + English Company Name STARK */}
            <div className="min-w-0 flex items-center gap-2 flex-wrap">
              <div className="w-9 h-9 rounded-xl bg-sky-500/25 border border-sky-400/60 text-sky-200 hidden min-[380px]:flex items-center justify-center shrink-0">
                <MessageCircle className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h1 className="text-sm sm:text-base font-black text-white leading-tight truncate">
                    شات Infinite Tap
                  </h1>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 text-[10.5px] font-black tracking-wide leading-none shrink-0">
                    <Shield className="w-3 h-3 fill-slate-950 text-amber-200" />
                    STARK
                  </span>
                </div>
                <p className="text-[10.5px] font-bold text-sky-200/85 truncate leading-tight mt-0.5">
                  تواصل مباشر مع جميع لاعبي Infinite Tap
                </p>
              </div>
            </div>
          </div>

          {isAdmin && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-400/20 border border-amber-300/60 text-amber-200 text-[11px] font-black shrink-0">
              <Crown className="w-3.5 h-3.5" />
              <span>إداري</span>
            </span>
          )}
        </div>
      </header>

      {/* Admin-Only Tabs (strictly hidden for non-admin accounts) */}
      {isAdmin && (
        <div className="shrink-0 bg-slate-200/90 border-b border-slate-300 px-3 sm:px-5 py-2">
          <div className="w-full max-w-[900px] mx-auto grid grid-cols-3 gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setActiveView('chat')}
              className={`min-h-[42px] px-1.5 rounded-2xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 cursor-pointer transition ${
                activeView === 'chat'
                  ? 'bg-white text-slate-950 shadow-sm border border-slate-300'
                  : 'text-slate-700 hover:bg-white/60'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="truncate">الدردشة ({messages.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('magic_ai')}
              className={`min-h-[42px] px-1.5 rounded-2xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 cursor-pointer transition ${
                activeView === 'magic_ai'
                  ? 'bg-gradient-to-l from-indigo-600 to-violet-600 text-white shadow-sm'
                  : 'bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="truncate">أوامر Magic AI</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('bans')}
              className={`min-h-[42px] px-1.5 rounded-2xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 cursor-pointer transition ${
                activeView === 'bans'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100'
              }`}
            >
              <Ban className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="truncate">المحظورين ({activeBans.length})</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Full-Screen Content Container */}
      <main className="flex-1 min-h-0 flex flex-col w-full max-w-[900px] mx-auto bg-white/80 sm:border-x-2 sm:border-sky-200/80 shadow-sm">
        {/* Status Toast */}
        {statusNotice && (
          <div
            className={`mx-3 sm:mx-4 mt-3 px-3.5 py-2.5 rounded-2xl text-xs font-black flex items-center gap-2 border shrink-0 ${
              statusNotice.kind === 'success'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-rose-50 border-rose-300 text-rose-900'
            }`}
          >
            {statusNotice.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <ShieldAlert className="w-4 h-4 shrink-0" />
            )}
            <span className="leading-snug">{statusNotice.text}</span>
          </div>
        )}

        {/* Admin-Only Confirm Ban Box */}
        {isAdmin && confirmBanTarget && (
          <div className="mx-3 sm:mx-4 mt-3 p-3.5 rounded-2xl bg-rose-50 border-2 border-rose-400 space-y-2.5 shrink-0 shadow-sm">
            <div className="text-xs font-black text-rose-950 flex items-center justify-between gap-2">
              <span>حظر اللاعب من اللعبة: {confirmBanTarget.senderName}</span>
              <button
                type="button"
                onClick={() => setConfirmBanTarget(null)}
                className="text-rose-700 hover:text-rose-950 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              maxLength={200}
              value={banReasonInput}
              onChange={(e) => setBanReasonInput(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder="اكتب سبب الحظر..."
              className="w-full min-h-[42px] bg-white border border-rose-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 outline-none"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busyActionId === `ban_${confirmBanTarget.id}`}
                onClick={() => void handleConfirmAdminBan()}
                className="flex-1 min-h-[40px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {busyActionId === `ban_${confirmBanTarget.id}` ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Ban className="w-4 h-4" />
                )}
                <span>تأكيد الحظر</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmBanTarget(null)}
                className="min-h-[40px] px-4 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-black cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        )}

        {/* Signed-Out Prompt */}
        {!isSignedIn ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-sky-100 border-2 border-sky-300 text-sky-700 flex items-center justify-center shadow-sm">
              <Lock className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-black text-slate-900">سجّل الدخول لدخول شات Infinite Tap · STARK</h2>
              <p className="text-xs font-bold text-slate-600 max-w-[300px] leading-relaxed mx-auto">
                تواصل مع جميع اللاعبين مباشرة بعد تسجيل الدخول بحساب STARK ID الخاص بك.
              </p>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap justify-center">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAccount();
                }}
                className="min-h-[46px] px-6 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs border-2 border-amber-500 shadow-sm cursor-pointer"
              >
                تسجيل الدخول بـ STARK ID
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] px-5 rounded-2xl bg-white hover:bg-slate-50 text-slate-700 font-black text-xs border-2 border-slate-300 cursor-pointer"
              >
                رجوع للعبة
              </button>
            </div>
          </div>
        ) : isAdmin && activeView === 'magic_ai' ? (
          /* Admin-Only Dedicated Magic AI Commands Page */
          <div className="flex-1 min-h-0 flex flex-col bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-950 text-white">
            {/* Compact Admin Info Strip */}
            <div className="shrink-0 px-3 sm:px-5 py-2.5 border-b border-indigo-400/25 bg-white/5 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-amber-400 flex items-center justify-center text-slate-950 shrink-0 shadow-sm">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-black text-white flex items-center gap-1.5">
                    <span>Magic AI</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 border border-amber-300/40">
                      ADMIN ONLY
                    </span>
                  </div>
                  <p className="text-[10.5px] font-bold text-indigo-200/85 truncate" dir="ltr">
                    {ADMIN_EMAIL}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-[10.5px] font-black">
                <span className="px-2 py-1 rounded-lg bg-white/10 border border-white/15 text-sky-200">
                  لاعبون: {playersLoading ? '...' : playersList.length}
                </span>
                <span className="px-2 py-1 rounded-lg bg-rose-500/20 border border-rose-400/35 text-rose-200">
                  محظورون: {activeBans.length}
                </span>
              </div>
            </div>

            {/* Quick Command Chips */}
            <div className="shrink-0 px-3 sm:px-5 py-2 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto">
              {MAGIC_AI_QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  disabled={magicBusy}
                  onClick={() => void runMagicAiCommand(cmd)}
                  className="shrink-0 px-3 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/35 active:scale-95 border border-indigo-300/35 text-indigo-100 text-[11px] font-black cursor-pointer transition disabled:opacity-50"
                >
                  {cmd}
                </button>
              ))}
            </div>

            {/* Command Conversation Stream */}
            <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-4 space-y-3">
              {magicLogs.map((entry) => {
                const isAdminCmd = entry.role === 'admin';
                return (
                  <div
                    key={entry.id}
                    className={`flex flex-col ${isAdminCmd ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[90%] sm:max-w-[78%] rounded-2xl px-3.5 py-2.5 border shadow-sm ${
                        isAdminCmd
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : entry.status === 'error'
                            ? 'bg-rose-950/90 text-rose-100 border-rose-400/60'
                            : 'bg-white/10 text-white border-indigo-300/35'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 mb-1">
                        <span
                          className={`text-[10.5px] font-black flex items-center gap-1 ${
                            isAdminCmd
                              ? 'text-slate-900'
                              : entry.status === 'error'
                                ? 'text-rose-300'
                                : 'text-indigo-200'
                          }`}
                        >
                          {isAdminCmd ? (
                            <Crown className="w-3 h-3" />
                          ) : (
                            <Bot className="w-3.5 h-3.5" />
                          )}
                          <span>{isAdminCmd ? 'أمر إداري' : 'Magic AI'}</span>
                        </span>
                        <span
                          className={`text-[9.5px] font-mono ${
                            isAdminCmd ? 'text-slate-800/75' : 'text-white/60'
                          }`}
                        >
                          {formatTime(entry.time)}
                        </span>
                      </div>
                      <p className="text-[12.5px] font-bold leading-relaxed whitespace-pre-wrap break-words">
                        {entry.text}
                      </p>
                    </div>
                  </div>
                );
              })}

              {magicBusy && (
                <div className="flex justify-end">
                  <div className="px-3.5 py-2 rounded-2xl bg-indigo-500/25 border border-indigo-300/40 text-indigo-100 text-xs font-black flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Magic AI ينفّذ الأمر...</span>
                  </div>
                </div>
              )}
              <div ref={magicEndRef} />
            </div>
          </div>
        ) : isAdmin && activeView === 'bans' ? (
          /* Admin-Only Banned Users Panel */
          <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 space-y-2.5">
            {activeBans.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-500 space-y-2">
                <ShieldCheck className="w-12 h-12 text-emerald-500" />
                <p className="text-sm font-black text-slate-800">لا يوجد لاعبون محظورون حالياً</p>
              </div>
            ) : (
              activeBans.map((ban) => (
                <div
                  key={ban.uid}
                  className="bg-white border-2 border-rose-200 rounded-2xl p-3.5 space-y-2 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-black text-slate-900">{ban.displayName}</span>
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                            ban.source === 'magic_ai'
                              ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                              : 'bg-rose-100 text-rose-800 border border-rose-200'
                          }`}
                        >
                          {ban.source === 'magic_ai' ? 'تلقائي (Magic AI)' : 'إداري'}
                        </span>
                      </div>
                      {ban.email && (
                        <div className="text-[11px] font-mono text-slate-500 truncate mt-0.5" dir="ltr">
                          {ban.email}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={busyActionId === `unban_${ban.uid}`}
                      onClick={() => void handleAdminUnban(ban)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      {busyActionId === `unban_${ban.uid}` ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Unlock className="w-3.5 h-3.5" />
                      )}
                      <span>فتح الحظر</span>
                    </button>
                  </div>
                  <p className="text-xs font-bold text-rose-800 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">
                    السبب: {ban.reason || 'مخالفة قوانين اللعبة'}
                  </p>
                  {ban.offendingMessage && (
                    <p className="text-[11px] font-bold text-slate-600 bg-slate-100 rounded-xl px-3 py-2 break-words">
                      الرسالة: «{ban.offendingMessage}»
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        ) : (
          /* Full-Screen Clean Chat Messages List */
          <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-4 space-y-3">
            {chatError && (
              <div className="bg-rose-50 border border-rose-300 rounded-2xl p-3 text-xs font-bold text-rose-800 text-center">
                {chatError}
              </div>
            )}

            {messages.length === 0 && !chatError && (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-500 space-y-2.5">
                <div className="w-14 h-14 rounded-2xl bg-sky-100 border border-sky-200 flex items-center justify-center text-sky-600">
                  <MessageCircle className="w-7 h-7" />
                </div>
                <p className="text-sm font-black text-slate-800">ابدأ المحادثة مع لاعبي Infinite Tap · STARK</p>
                <p className="text-xs font-bold text-slate-500">اكتب أول رسالة بالأسفل للتواصل مع الجميع!</p>
              </div>
            )}

            {messages.map((msg) => {
              const isMine = msg.uid === currentUid;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
                >
                  <div
                    className={`max-w-[85%] sm:max-w-[70%] rounded-2xl px-3.5 py-2.5 shadow-sm border ${
                      msg.isAdmin
                        ? 'bg-gradient-to-l from-slate-900 to-slate-800 text-white border-amber-400'
                        : isMine
                          ? 'bg-sky-600 text-white border-sky-700'
                          : 'bg-white text-slate-900 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {msg.isAdmin && <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                        <span
                          className={`text-[11px] font-black truncate ${
                            msg.isAdmin
                              ? 'text-amber-300'
                              : isMine
                                ? 'text-sky-100'
                                : 'text-slate-800'
                          }`}
                        >
                          {msg.senderName}
                        </span>
                        <span
                          className={`text-[9.5px] font-mono font-black px-1.5 py-0.5 rounded leading-none shrink-0 ${
                            msg.isAdmin
                              ? 'bg-amber-400/20 text-amber-200'
                              : isMine
                                ? 'bg-white/20 text-white'
                                : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          Lv.{msg.senderLevel}
                        </span>
                      </div>
                      <span
                        className={`text-[9.5px] font-mono shrink-0 ${
                          msg.isAdmin || isMine ? 'text-white/75' : 'text-slate-400'
                        }`}
                      >
                        {formatTime(msg.createdAtMs)}
                      </span>
                    </div>

                    <p className="text-[13px] font-bold leading-relaxed break-words whitespace-pre-wrap">
                      {msg.text}
                    </p>

                    {isAdmin && (
                      <div className="flex items-center justify-end gap-1.5 mt-2 pt-1.5 border-t border-black/15">
                        {!msg.isAdmin && !isMine && (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmBanTarget(msg);
                              setBanReasonInput('مخالفة قوانين الشات');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black flex items-center gap-1 cursor-pointer"
                          >
                            <Ban className="w-3 h-3" />
                            <span>حظر</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyActionId === `del_${msg.id}`}
                          onClick={() => void handleAdminDeleteMessage(msg)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer ${
                            msg.isAdmin || isMine
                              ? 'bg-white/15 hover:bg-white/25 text-white'
                              : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                          }`}
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>حذف</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        )}
      </main>

      {/* Bottom Sticky Composer (Public Chat OR Admin Magic AI Command Bar) */}
      {isSignedIn && isAdmin && activeView === 'magic_ai' ? (
        <footer className="shrink-0 bg-slate-950 border-t-2 border-indigo-500/60 px-3 sm:px-5 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <form
            onSubmit={handleMagicAiSubmit}
            className="w-full max-w-[900px] mx-auto flex items-center gap-2.5"
          >
            <input
              type="text"
              maxLength={400}
              value={magicInput}
              disabled={magicBusy}
              onChange={(e) => setMagicInput(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
              }}
              placeholder="اكتب أمر Magic AI: احظر / افتح الحظر عن..."
              className="flex-1 min-h-[46px] bg-white/10 border-2 border-indigo-400/45 focus:border-amber-400 rounded-2xl px-4 py-2.5 text-sm font-bold text-white placeholder-indigo-200/65 outline-none"
            />
            <button
              type="submit"
              disabled={magicBusy || !magicInput.trim()}
              aria-label="تنفيذ أمر Magic AI"
              className="min-w-[52px] min-h-[46px] rounded-2xl bg-gradient-to-l from-indigo-500 to-violet-500 hover:from-indigo-400 hover:to-violet-400 active:scale-95 text-white flex items-center justify-center shadow-sm cursor-pointer disabled:opacity-50 transition shrink-0"
            >
              {magicBusy ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Sparkles className="w-5 h-5" />
              )}
            </button>
          </form>
        </footer>
      ) : (
        isSignedIn &&
        !(isAdmin && activeView === 'bans') && (
          <footer className="shrink-0 bg-white border-t-2 border-sky-200 px-3 sm:px-5 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(14,165,233,0.08)]">
            <form
              onSubmit={(e) => void handleSendMessage(e)}
              className="w-full max-w-[900px] mx-auto flex items-center gap-2.5"
            >
              <input
                type="text"
                maxLength={300}
                value={inputText}
                disabled={sending}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                }}
                placeholder="اكتب رسالة للجميع..."
                className="flex-1 min-h-[46px] bg-slate-100 border-2 border-slate-200 focus:border-sky-500 rounded-2xl px-4 py-2.5 text-sm font-bold text-slate-900 placeholder-slate-400 outline-none"
              />
              <button
                type="submit"
                disabled={sending || !inputText.trim()}
                aria-label="إرسال"
                className="min-w-[52px] min-h-[46px] rounded-2xl bg-sky-600 hover:bg-sky-500 active:scale-95 text-white flex items-center justify-center shadow-sm cursor-pointer disabled:opacity-50 transition shrink-0"
              >
                {sending ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Send className="w-5 h-5" />
                )}
              </button>
            </form>
          </footer>
        )
      )}
    </div>
  );
};
