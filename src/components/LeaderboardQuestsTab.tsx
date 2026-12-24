import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { QuestItem } from '../types';
import { LEVEL_LEAGUES, LevelInfo, getLevelInfo } from '../utils/level';
import {
  Trophy,
  CheckCircle2,
  Award,
  ArrowRight,
  Gift,
  RefreshCw,
  Crown,
  Users,
} from 'lucide-react';
import { soundManager } from '../utils/audio';
import {
  LeaderboardEntryRecord,
  adminSyncAllPlayersToLeaderboard,
  fetchGlobalLeaderboard,
  removeLeaderboardEntry,
  syncLeaderboardEntry,
} from '../utils/cloudSave';
import { auth } from '../firebase';

interface LeaderboardQuestsTabProps {
  totalPointsEarned: number;
  levelInfo: LevelInfo;
  quests: QuestItem[];
  soundEnabled: boolean;
  currentUid: string | null;
  currentDisplayName: string | null;
  currentStarkId: string | null;
  isAdmin?: boolean;
  onClaimQuest: (questId: string) => void;
  onBackToHome: () => void;
}

export const LeaderboardQuestsTab: React.FC<LeaderboardQuestsTabProps> = ({
  totalPointsEarned,
  levelInfo,
  quests,
  soundEnabled,
  currentUid,
  currentDisplayName,
  currentStarkId,
  isAdmin = false,
  onClaimQuest,
  onBackToHome,
}) => {
  const [subTab, setSubTab] = useState<'ranking' | 'leagues' | 'quests'>('ranking');
  const [entries, setEntries] = useState<LeaderboardEntryRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [syncingAll, setSyncingAll] = useState<boolean>(false);

  const loadLeaderboard = useCallback(
    async (syncAdminPlayers = false) => {
      setLoading(true);
      setErrorText(null);
      try {
        if (currentUid && isAdmin) {
          await removeLeaderboardEntry(currentUid);
        } else if (currentUid && currentDisplayName && !isAdmin) {
          await syncLeaderboardEntry({
            uid: currentUid,
            displayName: currentDisplayName,
            starkId: currentStarkId ?? '',
            photoURL: auth.currentUser?.photoURL || null,
            totalPointsEarned,
          }).catch(() => {});
        }
        if (syncAdminPlayers && isAdmin) {
          setSyncingAll(true);
          try {
            await adminSyncAllPlayersToLeaderboard();
          } finally {
            setSyncingAll(false);
          }
        }
        const list = await fetchGlobalLeaderboard(100);
        setEntries(list);
      } catch {
        setErrorText('تعذر تحميل قائمة الحسابات حالياً. اضغط تحديث للمحاولة مرة أخرى.');
      } finally {
        setLoading(false);
      }
    },
    [currentUid, currentDisplayName, currentStarkId, totalPointsEarned, isAdmin]
  );

  useEffect(() => {
    void loadLeaderboard(isAdmin);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, currentUid]);

  const rankedAccounts = useMemo(() => {
    const liveScore = Math.floor(totalPointsEarned);
    const map = new Map<string, LeaderboardEntryRecord>();
    entries.forEach((e) => {
      if (isAdmin && currentUid && e.uid === currentUid) return;
      map.set(e.uid, e);
    });

    if (currentUid && !isAdmin) {
      const existing = map.get(currentUid);
      const bestScore = existing ? Math.max(existing.totalPointsEarned, liveScore) : liveScore;
      const bestLevelInfo = getLevelInfo(bestScore);
      map.set(currentUid, {
        uid: currentUid,
        starkId: currentStarkId || existing?.starkId || '',
        displayName: currentDisplayName || existing?.displayName || 'حسابك',
        photoURL: auth.currentUser?.photoURL || existing?.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${currentUid}`,
        totalPointsEarned: bestScore,
        level: bestLevelInfo.level,
        leagueName: bestLevelInfo.league.name,
        updatedAtMs: Date.now(),
      });
    }

    const sorted = Array.from(map.values()).sort(
      (a, b) => b.totalPointsEarned - a.totalPointsEarned
    );
    return sorted;
  }, [entries, currentUid, currentStarkId, currentDisplayName, totalPointsEarned, isAdmin]);

  const myRankIndex = useMemo(() => {
    if (!currentUid || isAdmin) return -1;
    return rankedAccounts.findIndex((item) => item.uid === currentUid);
  }, [rankedAccounts, currentUid, isAdmin]);

  const readyQuestsCount = quests.filter(
    (q) => !q.completed && q.currentCount >= q.targetCount
  ).length;

  return (
    <div className="pb-4 pt-1 w-full space-y-3">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToHome}
          className="flex items-center gap-1 bg-white hover:bg-amber-100 active:scale-95 border-2 border-amber-400 px-2.5 py-1.5 rounded-2xl text-[11px] font-black text-amber-950 transition cursor-pointer shadow-sm"
        >
          <ArrowRight className="w-3.5 h-3.5 text-amber-600" />
          <span>رجوع</span>
        </button>

        <div className="text-[11px] font-black text-amber-950 flex items-center gap-1.5">
          <span>{levelInfo.league.badge}</span>
          <span>Lv.{levelInfo.level} · {levelInfo.league.name}</span>
        </div>
      </div>

      {/* 3-Section Switcher */}
      <div className="grid grid-cols-3 gap-1 bg-amber-100 border-2 border-amber-300 p-1 rounded-2xl">
        <button
          type="button"
          onClick={() => {
            soundManager.playClick(soundEnabled);
            setSubTab('ranking');
          }}
          className={`min-h-[40px] py-2 px-1.5 rounded-xl text-[11px] font-black transition cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
            subTab === 'ranking' ? 'bg-amber-500 text-slate-950 shadow-sm' : 'text-amber-950 hover:bg-amber-200/60'
          }`}
        >
          <Users className="w-3.5 h-3.5 shrink-0" />
          <span>الحسابات</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundManager.playClick(soundEnabled);
            setSubTab('leagues');
          }}
          className={`min-h-[40px] py-2 px-1.5 rounded-xl text-[11px] font-black transition cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
            subTab === 'leagues' ? 'bg-amber-500 text-slate-950 shadow-sm' : 'text-amber-950 hover:bg-amber-200/60'
          }`}
        >
          <Trophy className="w-3.5 h-3.5 shrink-0" />
          <span>سلّم الرتب</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundManager.playClick(soundEnabled);
            setSubTab('quests');
          }}
          className={`relative min-h-[40px] py-2 px-1.5 rounded-xl text-[11px] font-black transition cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
            subTab === 'quests' ? 'bg-amber-500 text-slate-950 shadow-sm' : 'text-amber-950 hover:bg-amber-200/60'
          }`}
        >
          <Award className="w-3.5 h-3.5 shrink-0" />
          <span>المهام{readyQuestsCount > 0 ? ` (${readyQuestsCount})` : ''}</span>
        </button>
      </div>

      {subTab === 'ranking' && (
        <div className="space-y-3">
          {/* Rank Summary Card */}
          <div className="bg-white border-2 border-amber-400 rounded-3xl p-3.5 shadow-sm flex items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold text-amber-800 block">
                {isAdmin ? 'حساب الإدارة مُصفَّر من الترتيب العام' : currentUid ? 'ترتيبك بين جميع اللاعبين' : 'سجّل الدخول بـ ستارك ID لتدخل الترتيب'}
              </span>
              <span className="text-base font-black text-slate-900 font-mono tabular-nums">
                {isAdmin
                  ? `خارج الترتيب (0) · ${rankedAccounts.length} لاعب`
                  : myRankIndex >= 0
                  ? `المركز #${myRankIndex + 1} من ${rankedAccounts.length}`
                  : `إجمالي المسجلين: ${rankedAccounts.length}`}
              </span>
              <span className="text-[10.5px] font-bold text-emerald-700 block mt-0.5">
                {isAdmin ? 'تمت إزالة الحساب من المنافسة' : `مستواك: Lv.${levelInfo.level} · ${Math.floor(totalPointsEarned).toLocaleString()} نقطة`}
              </span>
            </div>

            <button
              type="button"
              disabled={loading || syncingAll}
              onClick={() => {
                soundManager.playClick(soundEnabled);
                void loadLeaderboard(isAdmin);
              }}
              className="min-h-[40px] px-3 py-2 rounded-2xl bg-amber-100 hover:bg-amber-200 active:scale-95 border border-amber-400 text-amber-950 text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading || syncingAll ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>
          </div>

          <div className="bg-white border-2 border-amber-400 rounded-3xl p-3.5 shadow-sm space-y-2">
            <div className="flex items-center justify-between px-1 pb-1">
              <h3 className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-amber-600" />
                <span>جميع الحسابات وترتيبها</span>
              </h3>
              <span className="text-[10px] font-bold text-slate-500">الصورة · ID · المستوى</span>
            </div>

            {errorText ? (
              <div className="bg-rose-50 border border-rose-300 rounded-2xl p-4 text-center text-xs font-bold text-rose-800">
                {errorText}
              </div>
            ) : loading && rankedAccounts.length === 0 ? (
              <div className="py-8 text-center text-xs font-bold text-amber-800">جاري تحميل الحسابات...</div>
            ) : rankedAccounts.length === 0 ? (
              <div className="py-8 text-center text-xs font-bold text-slate-500">لا توجد حسابات مسجلة في الترتيب بعد.</div>
            ) : (
              <div className="space-y-2">
                {rankedAccounts.map((account, idx) => {
                  const rank = idx + 1;
                  const isYou = Boolean(currentUid && account.uid === currentUid);
                  const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
                  const avatarUrl = account.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${account.uid}`;

                  return (
                    <div
                      key={account.uid}
                      className={`border-2 rounded-2xl p-3 flex items-center justify-between gap-2.5 transition ${
                        isYou
                          ? 'bg-emerald-50 border-emerald-500 shadow-sm'
                          : rank <= 3
                          ? 'bg-amber-50/80 border-amber-300'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        {/* Rank Medal / Number */}
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center font-black shrink-0 tabular-nums ${
                            rank === 1
                              ? 'bg-amber-300 text-slate-950 text-sm'
                              : rank === 2
                              ? 'bg-slate-200 text-slate-900 text-sm'
                              : rank === 3
                              ? 'bg-amber-200 text-amber-950 text-sm'
                              : 'bg-slate-100 text-slate-700 text-xs font-mono'
                          }`}
                        >
                          {medal}
                        </div>

                        {/* Profile Picture Avatar */}
                        <img
                          src={avatarUrl}
                          alt="Avatar"
                          className="w-10 h-10 rounded-xl object-cover border-2 border-amber-400 bg-amber-100 shrink-0 shadow-sm"
                        />

                        {/* Microsoft Style Account Info (Name & Stark ID) */}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-black text-slate-900 truncate">
                              {account.displayName}
                            </span>
                            {account.starkId && (
                              <span className="text-[10px] font-mono font-black text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded-md tabular-nums" dir="ltr">
                                #{account.starkId}
                              </span>
                            )}
                            {isYou && (
                              <span className="text-[9.5px] font-black text-emerald-700 flex items-center gap-0.5">
                                <Crown className="w-3 h-3" />
                                أنت
                              </span>
                            )}
                          </div>
                          <div className="text-[10.5px] font-bold text-slate-600 flex items-center gap-1.5 flex-wrap mt-0.5">
                            <span className="text-amber-800 font-black">Lv.{account.level}</span>
                            <span>·</span>
                            <span>{account.leagueName}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-left shrink-0">
                        <span className="text-xs font-mono font-black text-amber-800 block tabular-nums">
                          {Math.floor(account.totalPointsEarned).toLocaleString()}
                        </span>
                        <span className="text-[9.5px] font-bold text-slate-500 block">نقطة</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'leagues' && (
        <div className="bg-white border-2 border-amber-400 rounded-3xl p-4 shadow-sm space-y-2.5">
          <div>
            <h3 className="text-xs font-black text-amber-950 flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-amber-600" />
              <span>سلّم الرتب حسب المستوى</span>
            </h3>
            <p className="text-[11px] font-bold text-slate-600 mt-0.5">رتبتك ومستواك لا تنقص أبداً عند تحويل النقاط إلى كاش!</p>
          </div>

          <div className="space-y-2">
            {LEVEL_LEAGUES.map((league) => {
              const isUnlocked = levelInfo.level >= league.minLevel;
              const isCurrent = levelInfo.league.id === league.id;
              return (
                <div
                  key={league.id}
                  className={`border-2 rounded-2xl px-3 py-2.5 flex items-center justify-between transition ${
                    isCurrent ? 'bg-emerald-50 border-emerald-500 shadow-sm' : isUnlocked ? 'bg-amber-50/70 border-amber-300' : 'bg-slate-50 border-slate-200 opacity-65'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-base">{league.badge}</span>
                    <span className={`px-2.5 py-0.5 rounded-xl text-[11px] font-black ${league.color}`}>{league.name}</span>
                    {isCurrent && <span className="text-[10px] font-black text-emerald-700">· رتبتك الآن</span>}
                  </div>
                  <span className="text-xs font-mono font-black text-amber-900 tabular-nums">Lv.{league.minLevel}+</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subTab === 'quests' && (
        <div className="bg-white border-2 border-amber-400 rounded-3xl p-4 shadow-sm space-y-2.5">
          <h3 className="text-xs font-black text-amber-950 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-600" />
            <span>المهام اليومية والجوائز</span>
          </h3>

          <div className="space-y-2.5">
            {quests.map((quest) => {
              const isReady = quest.currentCount >= quest.targetCount && !quest.completed;
              return (
                <div key={quest.id} className="bg-amber-50/70 border-2 border-amber-300 rounded-2xl p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-xs font-black text-slate-900 mb-0.5">{quest.title}</h4>
                    <div className="flex items-center gap-2 text-[10.5px] text-amber-800 font-bold font-mono flex-wrap tabular-nums">
                      <span>التقدم: {Math.min(quest.currentCount, quest.targetCount)} / {quest.targetCount}</span>
                      <span>· مكافأة: {quest.rewardAmount} {quest.rewardType === 'points' ? 'نقطة' : '$'}</span>
                    </div>
                  </div>

                  {quest.completed ? (
                    <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-black flex items-center gap-1 shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>مكتمل</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (isReady) {
                          soundManager.playExchange(soundEnabled);
                          onClaimQuest(quest.id);
                        }
                      }}
                      disabled={!isReady}
                      className={`min-h-[38px] px-3 py-2 rounded-xl text-[11px] font-black transition cursor-pointer flex items-center gap-1 shadow shrink-0 active:scale-95 ${
                        isReady ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950' : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <Gift className="w-3.5 h-3.5" />
                      <span>{isReady ? 'استلام' : 'قيد التنفيذ'}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
