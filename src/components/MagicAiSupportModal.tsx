import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  X,
  Send,
  Bot,
  User,
  Headphones,
  CheckCircle2,
  AlertCircle,
  LogIn,
  ShieldCheck,
  Cloud,
  Zap,
  Sparkles,
} from 'lucide-react';
import { PlayerStats } from '../types';
import { LevelInfo } from '../utils/level';
import { getAutoTapSubscriptionInfo } from '../utils/subscription';
import {
  SupportTicketRecord,
  createSupportTicket,
  subscribeMySupportTickets,
} from '../utils/cloudSave';
import { soundManager } from '../utils/audio';

interface MagicAiSupportModalProps {
  isOpen: boolean;
  onClose: () => void;
  userUid?: string | null;
  userEmail?: string | null;
  userName?: string | null;
  isSignedIn?: boolean;
  syncStatus?: 'idle' | 'saving' | 'saved' | 'error' | 'unverified';
  lastSavedText?: string | null;
  autoTapRunning?: boolean;
  gameState: PlayerStats;
  levelInfo: LevelInfo;
  soundEnabled: boolean;
  onOpenAccount?: () => void;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai' | 'admin';
  text: string;
  timestamp: number;
  isError?: boolean;
  needsAuthPrompt?: boolean;
}

const INITIAL_WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  sender: 'ai',
  text: 'أهلاً بك في مركز الدعم الفني! تم فحص حالة حسابك الحالية. صف لي أي مشكلة تواجهها في حسابك (مثل: توقف النقر اليدوي، الحفظ السحابي، البتات والصناديق، الدمج، الاشتراك التلقائي، أو الحساب) وسأشخص السبب وأحلها معك فوراً.',
  timestamp: Date.now(),
};

const DIAGNOSTIC_QUESTIONS = [
  'لماذا النقر اليدوي لا يعمل عندي؟',
  'ما وضع حفظ حسابي ومستواي الآن؟',
  'لماذا لا أستطيع تجهيز أو دمج بتات؟',
];

function wantsSpecialistStaff(text: string): boolean {
  const normalized = text.trim().toLowerCase();
  const keywords = [
    'طلب موظف مختص',
    'موظف مختص',
    'طلب موظف',
    'موظف',
    'مختص',
    'تذكرة',
    'تذكره',
    'تواصل مع الادارة',
    'تواصل مع الإدارة',
    'تحويل للادارة',
    'تحويل للإدارة',
    'الادارة',
    'الإدارة',
    'مشرف',
    'ادمن',
    'أدمن',
  ];
  return keywords.some((kw) => normalized.includes(kw));
}

export const MagicAiSupportModal: React.FC<MagicAiSupportModalProps> = ({
  isOpen,
  onClose,
  userUid = null,
  userEmail = null,
  userName = 'لاعب STARK',
  isSignedIn = false,
  syncStatus = 'idle',
  lastSavedText = null,
  autoTapRunning = false,
  gameState,
  levelInfo,
  soundEnabled,
  onOpenAccount,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_WELCOME_MESSAGE]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isSendingTicket, setIsSendingTicket] = useState(false);
  const [ticketBanner, setTicketBanner] = useState<string | null>(null);
  const [myTickets, setMyTickets] = useState<SupportTicketRecord[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const subInfo = useMemo(
    () => getAutoTapSubscriptionInfo(gameState.autoTapEnabled, gameState.autoTapExpiresAt),
    [gameState.autoTapEnabled, gameState.autoTapExpiresAt]
  );

  const accountDiagnostics = useMemo(() => {
    const countsByPetId: Record<string, number> = {};
    for (const pet of gameState.pets) {
      if (!pet.isGolden && !gameState.equippedPetIds.includes(pet.instanceId)) {
        countsByPetId[pet.petId] = (countsByPetId[pet.petId] || 0) + 1;
      }
    }
    const fusionReadyCount = Object.values(countsByPetId).filter((c) => c >= 3).length;
    const completedUnclaimedQuests = gameState.quests.filter(
      (q) => !q.completed && q.currentCount >= q.targetCount
    ).length;

    const activeEggLabel =
      levelInfo.activeEggId === 'minecraft'
        ? 'صندوق ماين كرافت الأسطوري ($2,000)'
        : levelInfo.activeEggId === 'mythic'
          ? 'صندوق النوادر والأبطال ($500)'
          : levelInfo.activeEggId === 'rare'
            ? 'الصندوق النادر ($50)'
            : 'الصندوق العادي ($10)';

    return {
      isSignedIn,
      syncStatus,
      lastSavedText: lastSavedText || '',
      level: levelInfo.level,
      leagueName: levelInfo.league.name,
      progressPercent: levelInfo.progressPercent,
      points: Math.floor(gameState.points),
      cash: Math.round(gameState.cash * 100) / 100,
      petsCount: gameState.pets.length,
      equippedCount: gameState.equippedPetIds.length,
      unlockedSlots: levelInfo.unlockedPetSlots,
      fusionReadyCount,
      activeEggLabel,
      autoTapStatus: subInfo.status,
      autoTapRemaining:
        subInfo.status === 'active_timed'
          ? subInfo.formattedShort
          : subInfo.status === 'active_unlimited'
            ? 'مفتوح'
            : '',
      autoTapRunning: Boolean(subInfo.isActive && autoTapRunning),
      completedUnclaimedQuests,
      banned: Boolean(gameState.banned),
      banReason: gameState.banReason || '',
    };
  }, [gameState, levelInfo, subInfo, isSignedIn, syncStatus, lastSavedText, autoTapRunning]);

  useEffect(() => {
    if (!isOpen || !userUid) {
      if (!userUid) setMyTickets([]);
      return;
    }
    const unsubscribe = subscribeMySupportTickets(userUid, (tickets) => {
      setMyTickets(tickets);
    });
    return unsubscribe;
  }, [isOpen, userUid]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages, myTickets]);

  if (!isOpen) return null;

  const appendMessage = (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    setMessages((prev) => [
      ...prev,
      {
        ...msg,
        id: Math.random().toString(36).substring(2, 10),
        timestamp: Date.now(),
      },
    ]);
  };

  const handleRequestSpecialist = async (userRequestText: string) => {
    if (isSendingTicket || isTyping) return;

    if (!userUid) {
      appendMessage({
        sender: 'ai',
        needsAuthPrompt: true,
        text: 'لإرسال طلب موظف مختص ومراجعة حالة حسابك من الإدارة، يرجى تسجيل الدخول بحسابك أولاً.',
      });
      return;
    }

    const trimmed = userRequestText.trim() || 'طلب موظف مختص';
    const prevProblemMsg = [...messages]
      .reverse()
      .find((m) => m.sender === 'user' && !wantsSpecialistStaff(m.text));

    const combinedRequest =
      trimmed.length <= 28 && prevProblemMsg
        ? `${trimmed} — المشكلة السابقة: ${prevProblemMsg.text}`
        : trimmed;

    setIsSendingTicket(true);
    try {
      await createSupportTicket(userUid, userEmail, userName, combinedRequest.slice(0, 500));
      setTicketBanner('تم إرسال طلبك مع بيانات حسابك إلى الموظف المختص، وسيظهر ردّه هنا فور الرد!');
      appendMessage({
        sender: 'ai',
        text: 'تم تحويل طلبك بنجاح إلى الموظف المختص في إدارة STARK! يستطيع الموظف الآن مراجعة تفاصيل حسابك والرد عليك مباشرة هنا.',
      });
      soundManager.playExchange(soundEnabled);
    } catch {
      appendMessage({
        sender: 'ai',
        isError: true,
        text: 'تعذر إرسال الطلب إلى قاعدة البيانات حالياً. تأكد من تسجيل الدخول واتصالك بالإنترنت وحاول مرة أخرى.',
      });
    } finally {
      setIsSendingTicket(false);
    }
  };

  const submitQuestion = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || isTyping || isSendingTicket) return;

    soundManager.playClick(soundEnabled);
    appendMessage({ sender: 'user', text: clean });
    setInputText('');

    if (wantsSpecialistStaff(clean)) {
      await handleRequestSpecialist(clean);
      return;
    }

    setIsTyping(true);
    const streamMsgId = Math.random().toString(36).substring(2, 10);
    let streamMessageCreated = false;

    try {
      const historyPayload = messages
        .filter((m) => m.id !== 'welcome' && !m.isError)
        .slice(-6)
        .map((m) => ({ sender: m.sender, text: m.text }));

      const res = await fetch('/api/support-ai?stream=1', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        body: JSON.stringify({
          message: clean,
          history: historyPayload,
          playerName: userName || 'لاعب STARK',
          playerLevel: levelInfo.level,
          accountDiagnostics,
        }),
      });

      const contentType = res.headers.get('content-type') || '';

      if (!res.ok || !contentType.includes('text/event-stream') || !res.body) {
        const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
        if (res.ok && data.reply) {
          appendMessage({ sender: 'ai', text: data.reply });
          return;
        }
        appendMessage({
          sender: 'ai',
          isError: true,
          text:
            data.error ||
            'تعذر فحص الطلب الآن. يمكنك كتابة "طلب موظف مختص" للتواصل مع الإدارة مباشرة.',
        });
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;

          try {
            const evt = JSON.parse(jsonStr) as {
              delta?: string;
              done?: boolean;
              error?: string;
            };

            if (evt.error) {
              if (!streamMessageCreated) {
                appendMessage({ sender: 'ai', isError: true, text: evt.error });
                streamMessageCreated = true;
              }
              return;
            }

            if (evt.delta) {
              if (!streamMessageCreated) {
                streamMessageCreated = true;
                setIsTyping(false);
                setMessages((prev) => [
                  ...prev,
                  {
                    id: streamMsgId,
                    sender: 'ai',
                    text: evt.delta!,
                    timestamp: Date.now(),
                  },
                ]);
              } else {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === streamMsgId ? { ...m, text: m.text + evt.delta } : m
                  )
                );
              }
            }
          } catch {
            // Ignore malformed SSE chunk
          }
        }
      }

      if (!streamMessageCreated) {
        appendMessage({
          sender: 'ai',
          isError: true,
          text: 'تعذر استلام الرد الآن. يمكنك كتابة "طلب موظف مختص" للتواصل مع الإدارة مباشرة.',
        });
      }
    } catch {
      if (!streamMessageCreated) {
        appendMessage({
          sender: 'ai',
          isError: true,
          text: 'تعذر الاتصال بالخادم حالياً. يمكنك كتابة "طلب موظف مختص" لإرسال مشكلتك لإدارة STARK.',
        });
      }
    } finally {
      setIsTyping(false);
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    void submitQuestion(inputText);
  };

  return (
    <div className="fixed inset-0 z-60 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="bg-[#FEF3C7] border-4 border-indigo-400 rounded-3xl max-w-[400px] w-full p-4 relative shadow-2xl h-[88dvh] flex flex-col">
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق الدعم"
          className="absolute top-3.5 left-3.5 w-8 h-8 flex items-center justify-center rounded-full bg-amber-200 hover:bg-amber-300 text-amber-950 transition cursor-pointer z-10"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b-2 border-amber-300 shrink-0 pl-9">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <ShieldCheck className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black text-slate-900 leading-tight">
                الدعم الفني وتشخيص الحساب
              </h3>
              <span className="text-[10px] font-bold text-indigo-800 block truncate">
                فحص فوري لحسابك وحل المشاكل بالعربية
              </span>
            </div>
          </div>
        </div>

        {/* Live Account Health Summary Strip */}
        <div className="grid grid-cols-3 gap-1.5 mt-2 shrink-0">
          <div
            className={`rounded-xl border px-2 py-1.5 text-center ${
              !isSignedIn
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : syncStatus === 'error'
                  ? 'bg-rose-50 border-rose-300 text-rose-900'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-900'
            }`}
          >
            <div className="flex items-center justify-center gap-1 text-[9px] font-bold opacity-80">
              <Cloud className="w-3 h-3" />
              <span>الحساب</span>
            </div>
            <div className="text-[10px] font-black truncate">
              {!isSignedIn ? 'محلي فقط' : syncStatus === 'error' ? 'خطأ حفظ' : 'محفوظ ✓'}
            </div>
          </div>

          <div
            className={`rounded-xl border px-2 py-1.5 text-center ${
              subInfo.isActive
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-white border-amber-300 text-slate-700'
            }`}
          >
            <div className="flex items-center justify-center gap-1 text-[9px] font-bold opacity-80">
              <Zap className="w-3 h-3" />
              <span>التلقائي</span>
            </div>
            <div className="text-[10px] font-black truncate">
              {subInfo.isActive ? (autoTapRunning ? 'شغّال الآن' : 'موقوف مؤقتاً') : 'غير مشترك'}
            </div>
          </div>

          <div className="rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-950 px-2 py-1.5 text-center">
            <div className="flex items-center justify-center gap-1 text-[9px] font-bold opacity-80">
              <Sparkles className="w-3 h-3" />
              <span>البتات</span>
            </div>
            <div className="text-[10px] font-black font-mono truncate">
              {gameState.equippedPetIds.length}/{levelInfo.unlockedPetSlots} • Lv.{levelInfo.level}
            </div>
          </div>
        </div>

        {ticketBanner && (
          <div className="bg-emerald-100 border border-emerald-400 rounded-2xl p-2 mt-2 text-[11px] font-bold text-emerald-900 flex items-center gap-2 shrink-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{ticketBanner}</span>
          </div>
        )}

        {/* Chat + Live Specialist Replies Area */}
        <div className="flex-1 min-h-0 mobile-scroll space-y-3 p-2.5 bg-white/80 border-2 border-amber-300 rounded-2xl my-2">
          {/* Player Tickets & Specialist Replies */}
          {myTickets.length > 0 && (
            <div className="space-y-2 pb-2 border-b-2 border-amber-200">
              <div className="text-[10.5px] font-black text-indigo-900 flex items-center gap-1.5">
                <Headphones className="w-3.5 h-3.5 text-emerald-600" />
                <span>تذاكري وردود الموظف المختص ({myTickets.length})</span>
              </div>
              {myTickets.map((t) => (
                <div
                  key={t.id}
                  className={`rounded-2xl p-2.5 border text-[11px] space-y-1.5 ${
                    t.status === 'replied'
                      ? 'bg-emerald-50 border-emerald-400'
                      : t.status === 'closed'
                        ? 'bg-slate-100 border-slate-300'
                        : 'bg-amber-50 border-amber-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-slate-900 truncate">
                      رسالتك: {t.message}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-black shrink-0 ${
                        t.status === 'replied'
                          ? 'bg-emerald-600 text-white'
                          : t.status === 'closed'
                            ? 'bg-slate-500 text-white'
                            : 'bg-amber-400 text-slate-950'
                      }`}
                    >
                      {t.status === 'replied'
                        ? 'تم الرد ✓'
                        : t.status === 'closed'
                          ? 'مغلقة'
                          : 'بانتظار الموظف المختص'}
                    </span>
                  </div>
                  {t.adminReply && (
                    <div className="bg-white border border-emerald-300 rounded-xl p-2 text-slate-900 font-bold leading-relaxed">
                      <span className="text-[9.5px] font-black text-emerald-700 block mb-0.5">
                        رد الموظف المختص:
                      </span>
                      <p className="whitespace-pre-wrap">{t.adminReply}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Messages */}
          {messages.map((msg) => {
            const isUser = msg.sender === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-2 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
              >
                <div
                  className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 text-white shadow-sm ${
                    isUser
                      ? 'bg-amber-600'
                      : msg.isError
                        ? 'bg-rose-600'
                        : msg.sender === 'admin'
                          ? 'bg-emerald-600'
                          : 'bg-indigo-600'
                  }`}
                >
                  {isUser ? (
                    <User className="w-3.5 h-3.5" />
                  ) : msg.isError ? (
                    <AlertCircle className="w-3.5 h-3.5" />
                  ) : msg.sender === 'admin' ? (
                    <Headphones className="w-3.5 h-3.5" />
                  ) : (
                    <Bot className="w-3.5 h-3.5 text-amber-300" />
                  )}
                </div>
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs font-semibold leading-relaxed shadow-sm space-y-2 ${
                    isUser
                      ? 'bg-amber-400 text-slate-950 rounded-tr-none'
                      : msg.isError
                        ? 'bg-rose-50 border border-rose-300 text-rose-900 rounded-tl-none'
                        : 'bg-white border border-slate-200 text-slate-900 rounded-tl-none'
                  }`}
                >
                  <p className="text-right whitespace-pre-wrap">{msg.text}</p>
                  {msg.needsAuthPrompt && onOpenAccount && (
                    <button
                      type="button"
                      onClick={onOpenAccount}
                      className="w-full py-1.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>تسجيل الدخول الآن</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {/* Diagnostic Starters on Fresh Chat */}
          {messages.length === 1 && !isTyping && (
            <div className="pt-1 space-y-1.5">
              <span className="text-[10px] font-black text-slate-500 block">
                فحوصات سريعة لحسابك:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(gameState.banned
                  ? [
                      'تم حظر حسابي، لماذا وكيف أطلب فك الحظر؟',
                      'طلب موظف مختص لمراجعة حظر حسابي',
                    ]
                  : DIAGNOSTIC_QUESTIONS
                ).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void submitQuestion(q)}
                    className="text-right text-[10.5px] font-bold px-2.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 transition cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isTyping && (
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Bot className="w-3.5 h-3.5 text-amber-300" />
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl px-3 py-2 text-xs font-semibold text-slate-500 animate-pulse">
                جاري فحص حالة حسابك...
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <form onSubmit={handleSendMessage} className="flex gap-2 shrink-0 pt-0.5">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={isTyping || isSendingTicket}
            placeholder="صف مشكلتك في الحساب هنا..."
            className="flex-1 bg-white border-2 border-amber-300 focus:border-indigo-500 rounded-2xl px-3.5 py-2.5 text-xs text-slate-900 outline-none text-right disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isTyping || isSendingTicket || !inputText.trim()}
            aria-label="إرسال رسالة"
            className="w-11 h-11 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center shadow-md active:scale-95 transition cursor-pointer shrink-0 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
