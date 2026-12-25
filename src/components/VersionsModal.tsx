import React from 'react';
import { Sparkles, ArrowRight, Shield, Star } from 'lucide-react';

interface VersionsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const VersionsModal: React.FC<VersionsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const versions = [
    {
      version: 'v3.0.0',
      badge: 'الحالي / جديد',
      date: 'ديسمبر 2026',
      highlights: [
        'إطلاق نظام الرسائل الفورية المتطور بنمط Telegram (MESSAGES) مع الشات العام والمحادثات الخاصة 1-on-1',
        'إضافة صفحة متكاملة للأصدقاء بجانب الشات لإضافة الأصدقاء والبحث عنهم بواسطة معرّف STARK ID من 6 أرقام',
        'ميزة قبول ورفض طلبات الصداقة وبدء محادثات فورية بضغطة زر واحدة',
        'نظام حماية وريد خلفي ذكي (Magic AI) لتصفية الكلمات المسيئة وحفظ النظام تلقائياً',
        'وحدة تحكم سرية ومخصصة للإدارة (STARK ADMIN) لدعم الأوامر والمحادثات الإدارية المباشرة وحظر وفك حظر الحسابات وقفل الشات',
        'إيقاف استهلاك وقت التكبيس التلقائي (Auto-Tap) واشتراك Infinity Tab One عند إطفائه وتشغيله',
        'سوق البتات الحقيقي (Pet Market) لبيع وشراء الحيوانات الأليفة بين جميع اللاعبين بحرية كاملة',
        'تصميم سلس وفائق الاستجابة لشاشات الهواتف والكمبيوتر',
      ],
    },
    {
      version: 'v2.5.0',
      badge: 'سابق',
      date: 'ديسمبر 2026',
      highlights: [
        'إضافة نسخ رسمية لجميع الأجهزة: الهاتف، الأجهزة القابلة للطي، الآيباد والتابلت، اللابتوب، كروم بوك، والكمبيوتر',
        'دعم الكيبورد للتكبيس السريع (Space / Enter) في نسخ اللابتوب وكروم بوك والكمبيوتر',
        'قائمة جانبية متجاوبة للشاشات الكبيرة وإمكانية اختيار نسخة الجهاز من الإعدادات',
        'عدم دعم أجهزة التلفاز الذكية وأجهزة الكونسول (PlayStation / Xbox / Nintendo Switch)',
        'إضافة قائمة مخصصة بالكامل لتحويل النقاط إلى فلوس مع باقات فورية بنقرة واحدة',
      ],
    },
    {
      version: 'v2.0.0',
      badge: 'مستقر',
      date: 'ديسمبر 2026',
      highlights: [
        'التصميم الكرتوني ثلاثي الأبعاد المبهج (Roblox & Coin Master Style)',
        'نقر غير محدود بزر تفاعلي مباشر (بدون طاقة وبدون تسجيل دخول)',
        'سعر التحويل الجديد: 100 نقطة = $1',
        'تفقيس البيض الاحترافي بـ 3 مراحل وقطع القشرة',
        'مختبر دمج الحيوانات (دمج 3 حيوانات متطابقة لإنتاج نسخة ذهبية ×3 قوة)',
        'خريطة الدوريات، لوحة المتصدرين، والمهام اليومية مع الجوائز',
      ],
    },
    {
      version: 'v1.5.0',
      badge: 'مستقر',
      date: 'نوفمبر 2026',
      highlights: [
        'تحسين سرعة اللعب ونظام التحويل الدقيق (250 نقطة = $1)',
        'إضافة الحسابات المستقلة بالبريد واليوزر وحساب الإدارة السري',
        'حفظ التقدم التلقائي المتطور في الذاكرة المحلية',
      ],
    },
    {
      version: 'v1.0.0',
      badge: 'الإطلاق',
      date: 'أكتوبر 2026',
      highlights: [
        'الإطلاق الرسمي الأول للعبة Infinite Tap',
        'إضافة الصندوق الرئيسي ونظام الحيوانات الأليفة',
      ],
    },
  ];

  return (
    <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 overflow-y-auto">
      <div className="bg-[#FEF3C7] border-4 border-amber-400 rounded-3xl max-w-[400px] w-full p-4 my-auto relative shadow-2xl max-h-[90dvh] flex flex-col">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2 mb-3 pb-2.5 border-b-2 border-amber-300 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-amber-400 border border-amber-500 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
              <Sparkles className="w-4.5 h-4.5" />
            </div>
            <h3 className="text-sm font-black text-slate-900 truncate">إصدارات اللعبة</h3>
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

        {/* Versions Timeline List */}
        <div className="space-y-2.5 mobile-scroll flex-1 min-h-0 pl-0.5 pr-0.5 pb-1">
          {versions.map((ver, idx) => (
            <div key={idx} className="bg-white border-2 border-amber-200 rounded-2xl p-3 shadow-sm">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-slate-900 font-mono">{ver.version}</span>
                  {ver.badge && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black shadow-sm">
                      {ver.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-bold text-amber-700">{ver.date}</span>
              </div>
              <ul className="space-y-1 text-[11px] text-slate-700 font-bold list-disc list-inside leading-relaxed">
                {ver.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </div>
          ))}
          {/* Official Footer Credit Badge */}
          <div className="pt-2.5 border-t-2 border-amber-300 text-center flex flex-col items-center gap-0.5">
            <div className="flex items-center gap-1 text-[11px] font-black text-amber-900">
              <Shield className="w-3.5 h-3.5 fill-amber-500 text-amber-800" />
              <span>تم التطوير من قبل شركة STARK</span>
              <Star className="w-3 h-3 fill-amber-500 text-amber-600" />
            </div>
            <span className="text-[9px] font-bold text-amber-700">© STARK • جميع الحقوق محفوظة</span>
          </div>
        </div>
      </div>
    </div>
  );
};
