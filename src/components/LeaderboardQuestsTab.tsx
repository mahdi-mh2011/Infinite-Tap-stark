import React from 'react';
import { QuestItem } from '../types';
import { LEVEL_LEAGUES, LevelInfo } from '../utils/level';
import { Trophy, CheckCircle2, Award, ArrowRight, Gift } from 'lucide-react';
import { soundManager } from '../utils/audio';

interface LeaderboardQuestsTabProps {
  totalPointsEarned: number;
  levelInfo: LevelInfo;
  quests: QuestItem[];
  soundEnabled: boolean;
  onClaimQuest: (questId: string) => void;
  onBackToHome: () => void;
}

export const LeaderboardQuestsTab: React.FC<LeaderboardQuestsTabProps> = ({
  totalPointsEarned,
  levelInfo,
  quests,
  soundEnabled,
  onClaimQuest,
  onBackToHome,
}) => {
  const rankEntries = [
    { name: 'STARK Master', score: 15400000, isYou: false },
    { name: 'Cyber Hero', score: 8200000, isYou: false },
    { name: 'Neon Legend', score: 3100000, isYou: false },
    { name: 'أنت (مجموع نقاطك الدائم)', score: Math.floor(totalPointsEarned), isYou: true },
  ].sort((a, b) => b.score - a.score);

  return (
    <div className="pb-4 pt-1 w-full">
      {/* Top Bar with Back Button */}
      <div className="flex items-center justify-between mb-2.5">
        <button
          type="button"
          onClick={onBackToHome}
          className="flex items-center gap-1 bg-white hover:bg-amber-100 active:scale-95 border-2 border-amber-400 px-2.5 py-1.5 rounded-2xl text-[11px] font-black text-amber-950 transition cursor-pointer shadow-sm"
        >
          <ArrowRight className="w-3.5 h-3.5 text-amber-600" />
          <span>رجوع</span>
        </button>

        <div className={`px-3 py-1 rounded-full text-[11px] font-black border flex items-center gap-1 ${levelInfo.league.color}`}>
          <span>{levelInfo.league.badge}</span>
          <span>رتبتك: {levelInfo.league.name}</span>
        </div>
      </div>

      {/* Title */}
      <div className="bg-white border-2 border-amber-400 rounded-3xl p-4 mb-3.5 shadow-sm text-center">
        <div className="w-12 h-12 rounded-2xl bg-amber-400 border-2 border-amber-500 flex items-center justify-center mx-auto mb-2 text-slate-950 shadow-inner">
          <Trophy className="w-6 h-6" />
        </div>
        <h2 className="text-base font-black text-slate-900">الرتب والترتيب والمهام</h2>
        <p className="text-[11px] font-bold text-amber-800 mt-1">
          نقاطك في الترتيب ومستواك ورتبتك لا تنقص أبداً عند تحويل النقاط إلى فلوس!
        </p>
      </div>

      {/* Level-Based Leagues Roadmap */}
      <div className="bg-[#FEF3C7] border-2 border-amber-400 rounded-3xl p-3.5 mb-3.5 shadow-sm">
        <h3 className="text-xs font-black text-amber-950 mb-2.5 flex items-center gap-1.5">
          <Trophy className="w-4 h-4 text-amber-600" />
          سلّم الرتب حسب المستوى (برونز → ذهب → أسطوري)
        </h3>
        <div className="space-y-2">
          {LEVEL_LEAGUES.map((league) => {
            const isUnlocked = levelInfo.level >= league.minLevel;
            const isCurrent = levelInfo.league.id === league.id;
            return (
              <div
                key={league.id}
                className={`border-2 rounded-2xl px-3 py-2.5 flex items-center justify-between transition ${
                  isCurrent
                    ? 'bg-white border-emerald-500 ring-2 ring-emerald-200 shadow-sm'
                    : isUnlocked
                    ? 'bg-white border-amber-400 shadow-sm'
                    : 'bg-white/45 border-amber-200 opacity-65'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-base">{league.badge}</span>
                  <span className={`px-2.5 py-0.5 rounded-xl text-[11px] font-black ${league.color}`}>
                    {league.name}
                  </span>
                  {isCurrent && (
                    <span className="text-[9px] font-black bg-emerald-500 text-white px-1.5 py-0.5 rounded-full">
                      رتبتك الآن
                    </span>
                  )}
                </div>
                <span className="text-xs font-mono font-black text-amber-900">
                  Lv.{league.minLevel}+
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Daily Quests Checklist */}
      <div className="bg-[#FEF3C7] border-2 border-amber-400 rounded-3xl p-3.5 shadow-sm mb-3.5">
        <h3 className="text-xs font-black text-amber-950 mb-2.5 flex items-center gap-1.5">
          <Award className="w-4 h-4 text-amber-600" />
          المهام اليومية والجوائز
        </h3>
        <div className="space-y-2.5">
          {quests.map((quest) => {
            const isReady = quest.currentCount >= quest.targetCount && !quest.completed;
            return (
              <div key={quest.id} className="bg-white border-2 border-amber-300 rounded-2xl p-3 flex items-center justify-between gap-2 shadow-sm">
                <div className="min-w-0">
                  <h4 className="text-xs font-black text-slate-900 mb-0.5">{quest.title}</h4>
                  <div className="flex items-center gap-2 text-[10.5px] text-amber-800 font-bold font-mono flex-wrap">
                    <span>التقدم: {Math.min(quest.currentCount, quest.targetCount)} / {quest.targetCount}</span>
                    <span>• مكافأة: {quest.rewardAmount} {quest.rewardType === 'points' ? 'نقطة' : '$'}</span>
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
                      isReady
                        ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed'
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

      {/* Competitive Leaderboard (uses totalPointsEarned so exchanging points NEVER lowers rank!) */}
      <div className="bg-[#FEF3C7] border-2 border-amber-400 rounded-3xl p-3.5 shadow-sm">
        <h3 className="text-xs font-black text-amber-950 mb-2.5 flex items-center gap-1.5">
          <Trophy className="w-4 h-4 text-amber-600" />
          لوحة المتصدرين (إجمالي النقاط المكتسبة)
        </h3>
        <div className="space-y-2">
          {rankEntries.map((item, idx) => (
            <div
              key={item.name}
              className={`border-2 rounded-2xl p-2.5 flex items-center justify-between shadow-sm ${
                item.isYou ? 'bg-emerald-50 border-emerald-400' : 'bg-white border-amber-300'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-black w-6 text-center shrink-0">
                  {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '⭐'}
                </span>
                <span className="text-xs font-black text-slate-900 truncate">{item.name}</span>
              </div>
              <span className="text-xs font-mono font-black text-amber-800 shrink-0">
                {item.score.toLocaleString()} pts
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
