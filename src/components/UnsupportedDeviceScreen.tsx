import React from 'react';
import { Tv, Gamepad2, Smartphone, Tablet, Laptop, Monitor, Ban, CheckCircle2 } from 'lucide-react';
import { DEVICE_EDITION_LIST, UnsupportedDeviceCheck } from '../utils/deviceEdition';

interface UnsupportedDeviceScreenProps {
  check: UnsupportedDeviceCheck;
}

export const UnsupportedDeviceScreen: React.FC<UnsupportedDeviceScreenProps> = ({ check }) => {
  const isTv = check.reason === 'tv';

  return (
    <div
      dir="rtl"
      className="min-h-[100dvh] bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white flex items-center justify-center p-4"
    >
      <div className="w-full max-w-[520px] bg-slate-900/95 border-2 border-rose-500/60 rounded-3xl p-6 shadow-2xl space-y-5 text-center">
        <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-400/50 text-rose-400 flex items-center justify-center mx-auto relative">
          {isTv ? <Tv className="w-8 h-8" /> : <Gamepad2 className="w-8 h-8" />}
          <span className="absolute -bottom-1 -left-1 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center border-2 border-slate-900">
            <Ban className="w-3.5 h-3.5" />
          </span>
        </div>

        <div className="space-y-1.5">
          <span className="text-[11px] font-black tracking-wider text-amber-400">
            Infinite Tap • STARK
          </span>
          <h1 className="text-xl font-black text-white">
            {isTv
              ? 'أجهزة التلفاز غير مدعومة'
              : 'أجهزة الكونسول غير مدعومة'}
          </h1>
          <p className="text-xs font-bold text-slate-300 leading-relaxed">
            تم اكتشاف جهاز <span className="text-rose-300">{check.deviceName}</span>. هذه اللعبة مصممة
            لجميع الأجهزة ما عدا التلفاز الذكي وأجهزة الألعاب (الكونسول).
          </p>
        </div>

        <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 text-right space-y-2.5">
          <div className="text-xs font-black text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>الأجهزة والنسخ المدعومة:</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {DEVICE_EDITION_LIST.map((ed) => {
              const Icon =
                ed.id === 'phone' || ed.id === 'foldable'
                  ? Smartphone
                  : ed.id === 'tablet'
                    ? Tablet
                    : ed.id === 'desktop'
                      ? Monitor
                      : Laptop;
              return (
                <div
                  key={ed.id}
                  className="flex items-center gap-2 bg-slate-900/80 border border-slate-700/80 rounded-xl px-2.5 py-2 text-[11px] font-bold text-slate-200"
                >
                  <Icon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="truncate">{ed.labelAr}</span>
                </div>
              );
            })}
          </div>
        </div>

        <p className="text-[11px] font-bold text-slate-400">
          يرجى فتح اللعبة من هاتفك، الآيباد أو التابلت، اللابتوب، كروم بوك، أو الكمبيوتر المكتبي.
        </p>
      </div>
    </div>
  );
};
