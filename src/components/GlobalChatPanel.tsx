import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Ban,
  Bot,
  CheckCircle2,
  Crown,
  Loader2,
  Lock,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Unlock,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { ClanFriendOption, ClanSection } from './ClanSection';
import {
  ADMIN_EMAIL,
  CloudPlayerRecord,
  PlayerBanRecord,
  adminSetPlayerBan,
  adminSubscribeAllBans,
  adminWarnPlayerChat,
  listAllCloudPlayersForAdmin,
} from '../utils/cloudSave';
import { soundManager } from '../utils/audio';

interface MagicAiLogEntry {
  id: string;
  role: 'admin' | 'ai';
  text: string;
  status?: 'ok' | 'error';
  time: number;
}

const MAGIC_AI_QUICK_COMMANDS = ['اعرض المحظورين', 'اعرض اللاعبين', 'افتح الحظر عن الجميع'];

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

function isArabicText(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

interface GlobalChatPanelProps {
  isOpen: boolean;
  onClose: () => void;
  currentUid: string | null;
  currentDisplayName: string;
  currentEmail: string | null;
  currentLevel: number;
  currentTotalPoints?: number;
  clanId?: string | null;
  clanName?: string | null;
  savedFriends?: ClanFriendOption[];
  onClanUpdated?: (clanId: string | null, clanName: string | null) => void;
  isAdmin: boolean;
  hasVoiceSubscription?: boolean;
  isBanned: boolean;
  banReason?: string;
  chatWarnings?: number;
  soundEnabled: boolean;
  onOpenAccount: () => void;
  onGoToInfinityStore?: () => void;
  onWarningIssued?: (reason: string, offendingMessage: string, warnings: number) => void;
  onChatMuted?: (reason: string, offendingMessage: string) => void;
}

export const GlobalChatPanel: React.FC<GlobalChatPanelProps> = ({
  isOpen,
  onClose,
  currentUid,
  currentDisplayName,
  currentEmail,
  currentLevel,
  currentTotalPoints = 0,
  clanId = null,
  clanName = null,
  savedFriends = [],
  onClanUpdated,
  isAdmin,
  hasVoiceSubscription = false,
  isBanned,
  banReason = '',
  chatWarnings = 0,
  soundEnabled,
  onOpenAccount,
  onGoToInfinityStore,
  onWarningIssued,
  onChatMuted,
}) => {
  const [activeView, setActiveView] = useState<'clan' | 'magic_ai' | 'bans'>('clan');
  const [statusNotice, setStatusNotice] = useState<{
    kind: 'error' | 'warning' | 'success';
    text: string;
  } | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [bansList, setBansList] = useState<PlayerBanRecord[]>([]);
  const [playersList, setPlayersList] = useState<CloudPlayerRecord[]>([]);
  const [playersLoading, setPlayersLoading] = useState(false);

  // On-demand high-clarity message voice state (STRICTLY button-triggered + requires Infinity Tab One)
  const [voiceLoadingId, setVoiceLoadingId] = useState<string | null>(null);
  const [voicePlayingId, setVoicePlayingId] = useState<string | null>(null);
  const [voiceUpsellOpen, setVoiceUpsellOpen] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const voiceRequestTokenRef = useRef<number>(0);

  // Admin-only Magic AI command console state
  const [magicInput, setMagicInput] = useState('');
  const [magicBusy, setMagicBusy] = useState(false);
  const [magicLogs, setMagicLogs] = useState<MagicAiLogEntry[]>([
    {
      id: 'welcome',
      role: 'ai',
      text: 'أهلاً بك يا مدير STARK. اكتب أوامرك بالاسم أو البريد أو STARK ID من 6 أرقام مثل: «احظر فلان»، «حذر فلان»، «افتح الحظر عن فلان»، «افتح الحظر عن الجميع»، «اعرض المحظورين»، أو «اعرض اللاعبين».',
      status: 'ok',
      time: Date.now(),
    },
  ]);

  const magicEndRef = useRef<HTMLDivElement | null>(null);
  const isSignedIn = Boolean(currentUid);

  const stopVoicePlayback = useCallback(() => {
    voiceRequestTokenRef.current += 1;
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {
        // Ignore audio stop errors
      }
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore synthesis cancel errors
      }
    }
    setVoiceLoadingId(null);
    setVoicePlayingId(null);
  }, []);

  // Stop any playing voice message when modal closes or unmounts
  useEffect(() => {
    if (!isOpen) {
      stopVoicePlayback();
      setVoiceUpsellOpen(false);
    }
  }, [isOpen, stopVoicePlayback]);

  useEffect(() => {
    if (hasVoiceSubscription) {
      setVoiceUpsellOpen(false);
    }
  }, [hasVoiceSubscription]);

  useEffect(() => {
    return () => {
      stopVoicePlayback();
    };
  }, [stopVoicePlayback]);

  // Ensure non-admins can never stay on any admin-only view
  useEffect(() => {
    if (!isAdmin && (activeView === 'magic_ai' || activeView === 'bans')) {
      setActiveView('clan');
    }
  }, [isAdmin, activeView]);

  // Admin-only live bans/warnings listener & player directory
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
        setStatusNotice({ kind: 'error', text: 'تعذر تحميل قائمة محظوري الدردشة.' });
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

  // Smooth scroll to latest Magic AI reply when open
  useEffect(() => {
    if (isOpen && activeView === 'magic_ai') {
      magicEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [isOpen, activeView, magicLogs.length]);

  // Support Escape key to go back to the game
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const activeBans = useMemo(
    () => (isAdmin ? bansList.filter((b) => b.banned) : []),
    [bansList, isAdmin]
  );

  const activeWarnings = useMemo(
    () => (isAdmin ? bansList.filter((b) => !b.banned && b.warnings > 0) : []),
    [bansList, isAdmin]
  );

  const showNotice = useCallback(
    (kind: 'error' | 'warning' | 'success', text: string, durationMs = 4500) => {
      setStatusNotice({ kind, text });
      window.setTimeout(() => {
        setStatusNotice((prev) => (prev?.text === text ? null : prev));
      }, durationMs);
    },
    []
  );

  const speakWithBrowserFallback = useCallback(
    (msgId: string, text: string, senderName: string, token: number) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        if (voiceRequestTokenRef.current === token) {
          setVoiceLoadingId(null);
          setVoicePlayingId(null);
          showNotice('error', 'متصفحك لا يدعم تشغيل الصوت حالياً.');
        }
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const speakText = senderName ? `${senderName}: ${text}` : text;
        const utter = new SpeechSynthesisUtterance(speakText);
        const arabic = isArabicText(speakText);
        const voices = window.speechSynthesis.getVoices();
        if (arabic) {
          const arVoice =
            voices.find((v) => v.lang.toLowerCase().startsWith('ar-iq')) ||
            voices.find((v) => v.lang.toLowerCase().startsWith('ar-sa')) ||
            voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
          if (arVoice) utter.voice = arVoice;
          utter.lang = arVoice?.lang || 'ar-SA';
        } else {
          const enVoice = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
          if (enVoice) utter.voice = enVoice;
          utter.lang = enVoice?.lang || 'en-US';
        }
        utter.rate = 0.92;
        utter.pitch = 1.0;
        utter.volume = 1.0;
        utter.onstart = () => {
          if (voiceRequestTokenRef.current === token) {
            setVoiceLoadingId(null);
            setVoicePlayingId(msgId);
          }
        };
        utter.onend = () => {
          if (voiceRequestTokenRef.current === token) {
            setVoiceLoadingId(null);
            setVoicePlayingId(null);
          }
        };
        utter.onerror = () => {
          if (voiceRequestTokenRef.current === token) {
            setVoiceLoadingId(null);
            setVoicePlayingId(null);
            showNotice('error', 'تعذر تشغيل صوت هذه الرسالة الآن.');
          }
        };
        window.speechSynthesis.speak(utter);
      } catch {
        if (voiceRequestTokenRef.current === token) {
          setVoiceLoadingId(null);
          setVoicePlayingId(null);
          showNotice('error', 'تعذر تشغيل صوت هذه الرسالة الآن.');
        }
      }
    },
    [showNotice]
  );

  // Strictly manual button-click voice playback (requires active Infinity Tab One or Admin)
  const playVoiceByParams = useCallback(
    async (voiceKey: string, text: string, senderName: string) => {
      if (!hasVoiceSubscription) {
        stopVoicePlayback();
        soundManager.playClick(soundEnabled);
        setVoiceUpsellOpen(true);
        return;
      }

      if (voicePlayingId === voiceKey || voiceLoadingId === voiceKey) {
        stopVoicePlayback();
        return;
      }

      stopVoicePlayback();
      const token = voiceRequestTokenRef.current;
      setVoiceLoadingId(voiceKey);

      const playDataUrl = (dataUrl: string) => {
        if (voiceRequestTokenRef.current !== token) return;
        const audio = new Audio(dataUrl);
        audio.volume = 1.0;
        audio.preload = 'auto';
        audioRef.current = audio;

        audio.onended = () => {
          if (voiceRequestTokenRef.current === token) {
            audioRef.current = null;
            setVoicePlayingId(null);
            setVoiceLoadingId(null);
          }
        };
        audio.onerror = () => {
          if (voiceRequestTokenRef.current === token) {
            audioRef.current = null;
            speakWithBrowserFallback(voiceKey, text, senderName, token);
          }
        };

        void audio
          .play()
          .then(() => {
            if (voiceRequestTokenRef.current === token) {
              setVoiceLoadingId(null);
              setVoicePlayingId(voiceKey);
            }
          })
          .catch(() => {
            if (voiceRequestTokenRef.current === token) {
              audioRef.current = null;
              speakWithBrowserFallback(voiceKey, text, senderName, token);
            }
          });
      };

      const cached = audioCacheRef.current.get(voiceKey);
      if (cached) {
        playDataUrl(cached);
        return;
      }

      try {
        const res = await fetch('/api/chat-tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: text.slice(0, 300),
            senderName: senderName.slice(0, 32),
          }),
        });
        if (!res.ok) {
          throw new Error('tts_http_error');
        }
        const data = (await res.json()) as {
          audioBase64?: string;
          mimeType?: string;
        };
        if (!data.audioBase64) {
          throw new Error('tts_empty');
        }
        const mime = data.mimeType || 'audio/wav';
        const dataUrl = `data:${mime};base64,${data.audioBase64}`;
        if (audioCacheRef.current.size >= 40) {
          const oldestKey = audioCacheRef.current.keys().next().value;
          if (oldestKey) audioCacheRef.current.delete(oldestKey);
        }
        audioCacheRef.current.set(voiceKey, dataUrl);
        playDataUrl(dataUrl);
      } catch {
        if (voiceRequestTokenRef.current === token) {
          speakWithBrowserFallback(voiceKey, text, senderName, token);
        }
      }
    },
    [
      hasVoiceSubscription,
      soundEnabled,
      voicePlayingId,
      voiceLoadingId,
      stopVoicePlayback,
      speakWithBrowserFallback,
    ]
  );

  if (!isOpen) return null;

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

  const handleAdminUnban = async (ban: PlayerBanRecord) => {
    if (!isAdmin) return;
    setBusyActionId(`unban_${ban.uid}`);
    try {
      await adminSetPlayerBan(ban.uid, false, '', {
        displayName: ban.displayName,
        email: ban.email,
      });
      showNotice(
        'success',
        ban.banned
          ? `تم فتح حظر الدردشة عن ${ban.displayName} بنجاح ✓`
          : `تم مسح التحذير عن ${ban.displayName} بنجاح ✓`
      );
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
    if (!trimmed || trimmed === '__LAST_SENDER__') return null;

    const q = normalizeLookup(trimmed);
    if (!q) return null;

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
    }
    return null;
  };

  const resolveUnbanTarget = (
    rawTarget: string,
    latestPlayers: CloudPlayerRecord[]
  ): { uid: string; displayName: string; email?: string } | null => {
    const q = normalizeLookup(rawTarget);
    if (!q) return null;

    const exactBan = bansList.find(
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

    if (q.length >= 2) {
      const partialBan = bansList.find((b) =>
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
        (p) => `${p.displayName} | STARK:${p.starkId || '—'} | ${p.email || ''}`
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
        action?: 'ban' | 'warn' | 'unban' | 'list_bans' | 'list_players' | 'delete_last_message' | 'reply';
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
      const reason = (data.reason || '').trim() || 'مخالفة قوانين الدردشة في Infinite Tap · STARK';
      const reply = (data.reply || '').trim();

      if (action === 'ban') {
        if (target === '__LAST_SENDER__') {
          pushMagicLog(
            'ai',
            'تم إلغاء الشات العام؛ اكتب اسم اللاعب أو معرّف STARK ID من 6 أرقام لتنفيذ الحظر.',
            'error'
          );
          return;
        }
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
        pushMagicLog(
          'ai',
          `تم حظر اللاعب «${found.displayName}» من الكتابة في الدردشة (مشاهدة فقط — يبقى اللعب متاحاً).\nالسبب: ${reason}`,
          'ok'
        );
        return;
      }

      if (action === 'warn') {
        const refreshed = latestPlayers.length > 0 ? latestPlayers : await refreshPlayersForAdmin();
        const found = resolveBanTarget(target, refreshed);
        if (!found) {
          pushMagicLog(
            'ai',
            `لم أجد لاعباً يطابق «${target || 'الاسم المطلوب'}» لتوجيه التحذير.`,
            'error'
          );
          return;
        }
        if (found.isProtectedAdmin) {
          pushMagicLog('ai', 'لا يمكن تحذير حساب المدير الرسمي.', 'error');
          return;
        }
        const resWarn = await adminWarnPlayerChat(found.uid, reason, {
          displayName: found.displayName,
          email: found.email,
        });
        pushMagicLog(
          'ai',
          resWarn.banned
            ? `وصل «${found.displayName}» إلى المخالفة الثانية وتم حظره من الكتابة (مشاهدة فقط).`
            : `تم توجيه تحذير أول (1/2) للاعب «${found.displayName}».\nالسبب: ${reason}`,
          'ok'
        );
        return;
      }

      if (action === 'unban') {
        if (target === '__ALL__') {
          const allTargets = bansList.filter((b) => b.banned || b.warnings > 0);
          if (allTargets.length === 0) {
            pushMagicLog('ai', 'لا يوجد أي لاعب محظور أو محذّر حالياً.', 'ok');
            return;
          }
          let count = 0;
          for (const ban of allTargets) {
            await adminSetPlayerBan(ban.uid, false, '', {
              displayName: ban.displayName,
              email: ban.email,
            });
            count += 1;
          }
          pushMagicLog('ai', `تم فتح حظر الدردشة ومسح التحذيرات عن الجميع (${count} لاعب) ✓`, 'ok');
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
        pushMagicLog('ai', `تم فتح الحظر عن «${found.displayName}» ومسح تحذيراته بنجاح ✓`, 'ok');
        return;
      }

      if (action === 'list_bans') {
        if (activeBans.length === 0 && activeWarnings.length === 0) {
          pushMagicLog('ai', 'لا يوجد أي لاعب محظور أو محذّر حالياً ✓', 'ok');
        } else {
          const parts: string[] = [];
          if (activeBans.length > 0) {
            const lines = activeBans.map((b, idx) => {
              const src = b.source === 'magic_ai' ? 'تلقائي' : 'إداري';
              return `${idx + 1}. ${b.displayName}${b.email ? ` (${b.email})` : ''} — ${src} · ${b.reason || 'مخالفة قوانين'}`;
            });
            parts.push(`محظورون من الدردشة (${activeBans.length}):\n${lines.join('\n')}`);
          }
          if (activeWarnings.length > 0) {
            const wLines = activeWarnings.map(
              (b, idx) => `${idx + 1}. ${b.displayName} — تحذير (${b.warnings}/2)`
            );
            parts.push(`لديهم تحذير (${activeWarnings.length}):\n${wLines.join('\n')}`);
          }
          pushMagicLog('ai', parts.join('\n\n'), 'ok');
        }
        return;
      }

      if (action === 'list_players') {
        const refreshed = await refreshPlayersForAdmin();
        if (refreshed.length === 0) {
          pushMagicLog('ai', 'لا يوجد لاعبون مسجّلون حالياً.', 'ok');
        } else {
          const bannedSet = new Set(activeBans.map((b) => b.uid));
          const warnMap = new Map(activeWarnings.map((b) => [b.uid, b.warnings]));
          const lines = refreshed.slice(0, 30).map((p, idx) => {
            const state = bannedSet.has(p.uid)
              ? 'محظور دردشة'
              : warnMap.has(p.uid)
                ? `تحذير ${warnMap.get(p.uid)}/2`
                : 'نشط';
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
        pushMagicLog(
          'ai',
          'تم إلغاء الشات العام؛ يمكنك حذف الرسائل من داخل دردشة الكلان مباشرة.',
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

  const clanHubOverlay = (
    <div
      dir="rtl"
      className="fixed inset-0 z-[100] w-full h-[100dvh] flex flex-col bg-gradient-to-b from-sky-100 via-sky-50 to-amber-50 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="كلانات Infinite Tap · STARK"
    >
      {/* Top Navigation Bar */}
      <header className="shrink-0 bg-gradient-to-l from-slate-950 via-sky-950 to-slate-950 text-white border-b-2 border-amber-400/80 px-3 sm:px-5 pt-[max(0.6rem,env(safe-area-inset-top))] pb-3 shadow-md">
        <div className="w-full max-w-[900px] mx-auto flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                soundManager.playClick(soundEnabled);
                stopVoicePlayback();
                onClose();
              }}
              className="h-10 px-3 rounded-2xl bg-white/15 hover:bg-white/25 active:scale-95 border border-white/25 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer transition shrink-0"
              aria-label="رجوع إلى اللعبة"
            >
              <ArrowRight className="w-4 h-4 shrink-0" />
              <span>رجوع</span>
            </button>

            <div className="min-w-0 flex items-center gap-2 flex-wrap">
              <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/60 text-amber-300 hidden min-[380px]:flex items-center justify-center shrink-0">
                <Users className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h1 className="text-sm sm:text-base font-black text-white leading-tight truncate">
                    {clanName ? `كلان ${clanName}` : 'كلانات Infinite Tap'}
                  </h1>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 text-[10.5px] font-black tracking-wide leading-none shrink-0">
                    <Shield className="w-3 h-3 fill-slate-950 text-amber-200" />
                    STARK
                  </span>
                </div>
                <p className="text-[10.5px] font-bold text-sky-200/85 truncate leading-tight mt-0.5">
                  اصنع كلانك أو ابحث بـ ID الكلان وأضف أصدقاءك للدردشة
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {(voicePlayingId || voiceLoadingId) && (
              <button
                type="button"
                onClick={stopVoicePlayback}
                className="h-9 px-2.5 rounded-xl bg-rose-500/90 hover:bg-rose-500 text-white text-[11px] font-black flex items-center gap-1.5 cursor-pointer transition"
                aria-label="إيقاف الصوت"
              >
                <Square className="w-3 h-3 fill-white" />
                <span>إيقاف الصوت</span>
              </button>
            )}
            {hasVoiceSubscription && !isAdmin && (
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-400/20 border border-amber-300/60 text-amber-200 text-[10.5px] font-black shrink-0">
                <Sparkles className="w-3 h-3" />
                <span dir="ltr">Infinity Tab One ✓</span>
              </span>
            )}
            {isAdmin && (
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-400/20 border border-amber-300/60 text-amber-200 text-[11px] font-black shrink-0">
                <Crown className="w-3.5 h-3.5" />
                <span>إداري</span>
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Admin-only Multi-Tab Switcher (Clans | Magic AI | Bans) */}
      {isAdmin && (
        <div className="shrink-0 bg-slate-200/90 border-b border-slate-300 px-3 sm:px-5 py-2">
          <div className="w-full max-w-[900px] mx-auto grid grid-cols-3 gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                soundManager.playClick(soundEnabled);
                setActiveView('clan');
              }}
              className={`min-h-[42px] px-2 rounded-2xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition ${
                activeView === 'clan'
                  ? 'bg-gradient-to-l from-amber-500 to-yellow-400 text-slate-950 shadow-sm border border-amber-500'
                  : 'bg-amber-50 text-amber-950 border border-amber-300 hover:bg-amber-100'
              }`}
            >
              <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="truncate">{clanName ? `الكلان · ${clanName}` : 'الكلانات'}</span>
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
              <span className="truncate">
                المحظورين ({activeBans.length}
                {activeWarnings.length > 0 ? ` · ${activeWarnings.length}!` : ''})
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="flex-1 min-h-0 flex flex-col w-full max-w-[900px] mx-auto bg-white/85 sm:border-x-2 sm:border-sky-200/80 shadow-sm">
        {statusNotice && (
          <div
            className={`mx-3 sm:mx-4 mt-3 px-3.5 py-2.5 rounded-2xl text-xs font-black flex items-center gap-2 border shrink-0 ${
              statusNotice.kind === 'success'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : statusNotice.kind === 'warning'
                  ? 'bg-amber-50 border-amber-400 text-amber-950'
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

        {activeView === 'clan' ? (
          <ClanSection
            currentUid={currentUid}
            currentDisplayName={currentDisplayName}
            currentEmail={currentEmail}
            currentLevel={currentLevel}
            currentTotalPoints={currentTotalPoints}
            clanId={clanId}
            clanName={clanName}
            savedFriends={savedFriends}
            isAdmin={isAdmin}
            hasVoiceSubscription={hasVoiceSubscription}
            voicePlayingId={voicePlayingId}
            voiceLoadingId={voiceLoadingId}
            onToggleVoice={(id, text, senderName) => void playVoiceByParams(id, text, senderName)}
            isBanned={isBanned}
            banReason={banReason}
            chatWarnings={chatWarnings}
            soundEnabled={soundEnabled}
            onOpenAccount={() => {
              onClose();
              onOpenAccount();
            }}
            onClanUpdated={(nextClanId, nextClanName) => onClanUpdated?.(nextClanId, nextClanName)}
            onWarningIssued={onWarningIssued}
            onChatMuted={onChatMuted}
          />
        ) : !isSignedIn ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-sky-100 border-2 border-sky-300 text-sky-700 flex items-center justify-center shadow-sm">
              <Lock className="w-8 h-8" />
            </div>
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
          </div>
        ) : isAdmin && activeView === 'magic_ai' ? (
          /* Admin-Only Dedicated Magic AI Commands Page */
          <div className="flex-1 min-h-0 flex flex-col bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-950 text-white">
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
                <span className="px-2 py-1 rounded-lg bg-amber-500/20 border border-amber-400/35 text-amber-200">
                  تحذيرات: {activeWarnings.length}
                </span>
                <span className="px-2 py-1 rounded-lg bg-rose-500/20 border border-rose-400/35 text-rose-200">
                  محظورون: {activeBans.length}
                </span>
              </div>
            </div>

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
        ) : (
          /* Admin-Only Chat Bans & Warnings List */
          <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 space-y-3">
            {activeBans.length === 0 && activeWarnings.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-500 space-y-2">
                <ShieldCheck className="w-12 h-12 text-emerald-500" />
                <p className="text-sm font-black text-slate-800">
                  لا يوجد محظورون أو تحذيرات في الدردشة حالياً
                </p>
              </div>
            ) : (
              <>
                {activeBans.map((ban) => (
                  <div
                    key={ban.uid}
                    className="bg-white border-2 border-rose-200 rounded-2xl p-3.5 space-y-2 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-black text-slate-900">
                            {ban.displayName}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-rose-600 text-white">
                            محظور دردشة (مشاهدة فقط)
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                              ban.source === 'magic_ai'
                                ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                                : 'bg-rose-100 text-rose-800 border border-rose-200'
                            }`}
                          >
                            {ban.source === 'magic_ai' ? 'تلقائي' : 'إداري'}
                          </span>
                        </div>
                        {ban.email && (
                          <div
                            className="text-[11px] font-mono text-slate-500 truncate mt-0.5"
                            dir="ltr"
                          >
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
                      السبب: {ban.reason || 'مخالفة قوانين الدردشة'}
                    </p>
                    {ban.offendingMessage && (
                      <p className="text-[11px] font-bold text-slate-600 bg-slate-100 rounded-xl px-3 py-2 break-words">
                        الرسالة: «{ban.offendingMessage}»
                      </p>
                    )}
                  </div>
                ))}

                {activeWarnings.map((warn) => (
                  <div
                    key={warn.uid}
                    className="bg-white border-2 border-amber-300 rounded-2xl p-3.5 space-y-2 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-black text-slate-900">
                            {warn.displayName}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-amber-400 text-slate-950">
                            تحذير ({warn.warnings}/2)
                          </span>
                        </div>
                        {warn.email && (
                          <div
                            className="text-[11px] font-mono text-slate-500 truncate mt-0.5"
                            dir="ltr"
                          >
                            {warn.email}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={busyActionId === `unban_${warn.uid}`}
                        onClick={() => void handleAdminUnban(warn)}
                        className="min-h-[38px] px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
                      >
                        {busyActionId === `unban_${warn.uid}` ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        <span>مسح التحذير</span>
                      </button>
                    </div>
                    <p className="text-xs font-bold text-amber-950 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                      السبب: {warn.reason || 'تحذير أول'}
                    </p>
                  </div>
                ))}
              </>
            )}
          </div>
        )}

        {/* Infinity Tab One Voice Upsell Banner (shown when clicking locked voice button inside Clan chat) */}
        {isSignedIn &&
          !hasVoiceSubscription &&
          voiceUpsellOpen &&
          activeView === 'clan' && (
          <div className="shrink-0 mx-3 sm:mx-4 mb-2.5 rounded-2xl bg-gradient-to-l from-slate-950 via-indigo-950 to-slate-950 border-2 border-amber-400 p-3 text-white shadow-lg flex items-center justify-between gap-3 flex-wrap">
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="text-xs font-black text-amber-300 flex items-center gap-1.5 flex-wrap">
                <Volume2 className="w-4 h-4 shrink-0" />
                <span>صوت الدردشة حصري لمشتركي</span>
                <span dir="ltr" className="text-white">
                  Infinity Tab One
                </span>
              </div>
              <p className="text-[11px] font-bold text-slate-200 leading-snug">
                يفتح سماع رسائل الكلان بالصوت الواضح + تكبيس تلقائي +{' '}
                <span dir="ltr" className="text-emerald-300 font-mono">
                  +$1,000
                </span>{' '}
                كاش (لمدة شهر بـ $2,000).
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {onGoToInfinityStore && (
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playClick(soundEnabled);
                    setVoiceUpsellOpen(false);
                    onGoToInfinityStore();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black cursor-pointer transition"
                >
                  اشترك الآن
                </button>
              )}
              <button
                type="button"
                onClick={() => setVoiceUpsellOpen(false)}
                aria-label="إغلاق التنبيه"
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Bottom Sticky Magic AI Bar (only on Admin Magic AI tab) */}
      {isSignedIn && isAdmin && activeView === 'magic_ai' && (
        <footer className="shrink-0 bg-slate-950 border-t-2 border-indigo-500/60 px-3 sm:px-5 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <form
            onSubmit={handleMagicAiSubmit}
            className="w-full max-w-[900px] mx-auto flex items-center gap-2.5"
          >
            <input
              type="text"
              dir="auto"
              maxLength={400}
              value={magicInput}
              readOnly={magicBusy}
              onChange={(e) => setMagicInput(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void runMagicAiCommand(magicInput);
                }
              }}
              placeholder="اكتب أمر Magic AI: احظر / حذر / افتح الحظر عن..."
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
      )}
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(clanHubOverlay, document.body);
  }
  return clanHubOverlay;
};
