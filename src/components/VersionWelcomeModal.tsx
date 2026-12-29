import React from 'react';
import { Shield, Sparkles } from 'lucide-react';

interface VersionWelcomeModalProps {
  isOpen: boolean;
  onEnterGame: () => void;
}

export const GAME_VERSION = '2.1';

export const VersionWelcomeModal: React.FC<VersionWelcomeModalProps> = ({
  isOpen,
  onEnterGame,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[80] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-[340px] bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 border border-white/15 rounded-3xl p-6 text-center shadow-[0_32px_64px_-16px_rgba(0,0,0,0.65)] space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-400 to-yellow-200 text-slate-950 flex items-center justify-center mx-auto shadow-lg shadow-amber-500/20">
          <Shield className="w-8 h-8 fill-slate-950/10" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-2xl font-black text-white tracking-wide">Infinite Tap</h1>
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/60 text-amber-300 text-xs font-black font-mono" dir="ltr">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Version {GAME_VERSION}</span>
          </div>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl py-3 px-4 space-y-0.5">
          <div dir="ltr" className="text-xs font-black text-white tracking-wide">
            Made by Stark Company
          </div>
          <div className="text-[10.5px] font-bold text-slate-400">
            تم التصنيع من قبل شركة ستارك
          </div>
        </div>

        <button
          type="button"
          onClick={onEnterGame}
          className="w-full min-h-[48px] py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 hover:brightness-105 active:scale-[0.98] text-slate-950 font-black text-sm shadow-lg cursor-pointer transition"
        >
          ابدأ اللعب
        </button>
      </div>
    </div>
  );
};
