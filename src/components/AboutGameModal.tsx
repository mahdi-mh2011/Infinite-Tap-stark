import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Coins,
  Package,
  Flame,
  Save,
  Shield,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';

interface AboutGameModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AboutGameModal: React.FC<AboutGameModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const guideItems = [
    {
      icon: Zap,
      iconBg: 'bg-amber-100 text-amber-700 border-amber-300',
      title: 'النقر والكومبو',
      desc: 'اضغط على الزر الذهبي الرئيسي لجمع النقاط بلا حدود وبدون أي نظام طاقة. الضغط السريع المتواصل يرفع الكومبو حتى ×1.25.',
    },
    {
      icon: Coins,
      iconBg: 'bg-emerald-100 text-emerald-700 border-emerald-300',
      title: 'تحويل النقاط إلى كاش',
      desc: 'من قسم التحويل، حوّل نقاطك إلى دولارات بسعر ثابت: 100 نقطة = $1 (الحد الأدنى للتحويل 100 نقطة).',
    },
    {
      icon: Package,
      iconBg: 'bg-sky-100 text-sky-700 border-sky-300',
      title: 'الصناديق و Pets',
      desc: 'تتطور الصناديق المتاحة حسب مستواك (العادي Lv.1، النادر Lv.3، النوادر والأبطال Lv.6، وماين كرافت Lv.10) — كل فئة أعلى تعطي Pets أقوى بكثير!',
    },
    {
      icon: Sparkles,
      iconBg: 'bg-purple-100 text-purple-700 border-purple-300',
      title: 'مختبر الدمج الذهبي',
      desc: 'اجمع 3 Pets متطابقة غير مجهزة وادمجها معاً لصناعة نسخة ذهبية أقوى بـ 3 أضعاف (×3 قوة).',
    },
    {
      icon: Trophy,
      iconBg: 'bg-yellow-100 text-yellow-700 border-yellow-300',
      title: 'المهام والدوريات',
      desc: 'أنجز المهام اليومية لاستلام جوائز نقاط وكاش إضافية، وتقدم عبر الدوريات من البرونز حتى دوري STARK الأسطوري.',
    },
    {
      icon: Save,
      iconBg: 'bg-rose-100 text-rose-700 border-rose-300',
      title: 'حفظ تلقائي وسحابي',
      desc: 'تُحفظ جميع نقاطك و Pets تلقائياً على جهازك وفي حسابك السحابي عند تسجيل الدخول، مع إمكانية أخذ نسخة احتياطية بالكود من الإعدادات.',
    },
  ];

  const tips = [
    'ابدأ بجمع أول 1,000 نقطة لتحويلها إلى $10 وفتح أول صندوق.',
    'جهّز أقوى 4 Pets (تُفتح الخانات عند Lv.1 و Lv.2 و Lv.4 و Lv.7) لرفع مضاعف النقر إلى أقصى حد.',
    'استخدم وضع الأداء العالي من الإعدادات إذا أردت سرعة أعلى على هاتفك.',
  ];

  return (
    <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 overflow-y-auto">
      <div className="bg-[#FEF3C7] border-4 border-amber-400 rounded-3xl max-w-[400px] w-full p-4 my-auto relative shadow-2xl max-h-[90dvh] flex flex-col">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2 mb-3 pb-2.5 border-b-2 border-amber-300 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-amber-400 border border-amber-500 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
              <BookOpen className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black text-slate-900 leading-tight truncate">عن اللعبة ودليل اللعب</h3>
              <span className="text-[10px] font-bold text-amber-800 block leading-tight">Infinite Tap • دليل سريع</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 bg-amber-200 hover:bg-amber-300 active:scale-95 px-2.5 py-1.5 rounded-xl text-[11px] font-black text-amber-950 transition cursor-pointer shrink-0"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>رجوع</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="space-y-2.5 mobile-scroll flex-1 min-h-0 pl-0.5 pr-0.5 pb-1">
          {/* Hero Intro Card */}
          <div className="bg-gradient-to-br from-sky-100 via-white to-amber-50 border-2 border-amber-300 rounded-2xl p-3.5 text-center shadow-sm">
            <div className="inline-flex items-center gap-1.5 bg-gradient-to-tr from-amber-500 to-yellow-400 border border-yellow-200 px-3 py-1 rounded-full text-slate-950 text-[10px] font-black shadow-sm mb-2">
              <Shield className="w-3.5 h-3.5 fill-slate-950 text-amber-300" />
              <span>Infinite Tap</span>
            </div>
            <p className="text-xs font-bold text-slate-700 leading-relaxed">
              لعبة نقر وتطوير سريعة وممتعة مصممة للهاتف. اكسب النقاط بالضغط، حوّلها إلى كاش، افتح الصناديق، واجمع أقوى Pets لتصل إلى قمة دوريات STARK!
            </p>
          </div>

          {/* Guide Cards */}
          <div className="space-y-2">
            {guideItems.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={idx}
                  className="bg-white border-2 border-amber-200 rounded-2xl p-2.5 flex items-start gap-2.5 shadow-sm"
                >
                  <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${item.iconBg}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-black text-slate-900 mb-0.5">{item.title}</h4>
                    <p className="text-[11px] font-semibold text-slate-600 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Tips */}
          <div className="bg-amber-100/80 border-2 border-amber-300 rounded-2xl p-3 shadow-sm">
            <h4 className="text-xs font-black text-amber-950 mb-1.5 flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-orange-500 fill-orange-400" />
              <span>نصائح سريعة</span>
            </h4>
            <ul className="space-y-1 text-[11px] font-bold text-amber-900 list-disc list-inside leading-relaxed">
              {tips.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </div>
          {/* Official Made by Stark Company Card */}
          <div className="pt-2.5 border-t-2 border-amber-300">
            <div className="bg-slate-950 border-2 border-amber-400 rounded-2xl py-3.5 px-4 flex flex-col items-center text-center shadow-md space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-amber-300 tracking-wide">
                  Infinite Tap
                </span>
                <span
                  dir="ltr"
                  className="text-[10px] font-black font-mono px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-400/40"
                >
                  v2.1
                </span>
              </div>
              <span
                dir="ltr"
                className="text-sm font-black tracking-wide text-white"
              >
                Made by Stark Company
              </span>
              <span className="text-[10.5px] font-bold text-slate-300">
                تم التصنيع من قبل شركة ستارك
              </span>
              <span dir="ltr" className="text-[9.5px] font-semibold text-slate-400 pt-0.5">
                © Stark Company · All Rights Reserved
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
