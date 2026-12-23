import React, { useState } from 'react';
import { Mail, Lock, User, AtSign, LogIn, UserPlus, ShieldAlert, Sparkles } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onLogin: (identifier: string, pass: string) => { success: boolean; error?: string };
  onRegister: (name: string, username: string, email: string, pass: string) => { success: boolean; error?: string };
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onLogin, onRegister }) => {
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (isRegisterMode) {
      if (!name.trim() || !username.trim() || !email.trim() || !password.trim()) {
        setErrorMsg('يرجى تعبئة جميع الحقول (الاسم، اليوزر، البريد، كلمة المرور).');
        return;
      }
      const res = onRegister(name.trim(), username.trim(), email.trim(), password);
      if (!res.success) {
        setErrorMsg(res.error || 'حدث خطأ أثناء إنشاء الحساب.');
      }
    } else {
      if (!email.trim() || !password.trim()) {
        setErrorMsg('يرجى إدخال (البريد أو اليوزر) وكلمة المرور.');
        return;
      }
      const res = onLogin(email.trim(), password);
      if (!res.success) {
        setErrorMsg(res.error || 'بيانات تسجيل الدخول غير صحيحة.');
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-lg flex items-center justify-center p-4">
      <div className="bg-[#FEF3C7] border-4 border-amber-400 rounded-3xl max-w-sm w-full p-6 relative shadow-2xl animate-fade-in">
        {/* Brand STARK */}
        <div className="text-center mb-5">
          <div className="inline-flex items-center gap-1 bg-amber-400 border-2 border-amber-500 px-3 py-1 rounded-xl text-xs font-black tracking-widest text-slate-950 shadow-md mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            STARK
          </div>
          <h2 className="text-lg font-black text-slate-900">
            {isRegisterMode ? 'إنشاء حساب جديد' : 'تسجيل الدخول إلى Infinite Tap'}
          </h2>
          <p className="text-xs text-amber-800 font-bold mt-1">
            {isRegisterMode ? 'سجل باسمك ويوزرك الفريد' : 'أدخل بريدك أو يوزرك للمتابعة'}
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 bg-red-600 text-white p-3 rounded-2xl text-xs text-center font-bold shadow">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {isRegisterMode && (
            <>
              <div>
                <label className="block text-xs font-black text-slate-800 mb-1">الاسم الكامل</label>
                <div className="relative">
                  <User className="absolute right-3 top-3 w-4 h-4 text-amber-700" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="اسمك الكامل"
                    className="w-full bg-white border-2 border-amber-300 focus:border-amber-500 rounded-2xl px-10 py-2.5 text-xs text-slate-900 placeholder-slate-400 font-bold outline-none transition shadow-inner"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-800 mb-1">اسم المستخدم (اليوزر)</label>
                <div className="relative">
                  <AtSign className="absolute right-3 top-3 w-4 h-4 text-amber-700" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    placeholder="stark_user"
                    className="w-full bg-white border-2 border-amber-300 focus:border-amber-500 rounded-2xl px-10 py-2.5 text-xs text-slate-900 placeholder-slate-400 font-bold outline-none transition shadow-inner"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-black text-slate-800 mb-1">
              {isRegisterMode ? 'البريد الإلكتروني' : 'البريد الإلكتروني أو اليوزر'}
            </label>
            <div className="relative">
              <Mail className="absolute right-3 top-3 w-4 h-4 text-amber-700" />
              <input
                type="text"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder={isRegisterMode ? 'name@example.com' : 'البريد أو اسم المستخدم'}
                className="w-full bg-white border-2 border-amber-300 focus:border-amber-500 rounded-2xl px-10 py-2.5 text-xs text-slate-900 placeholder-slate-400 font-bold outline-none transition shadow-inner"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-black text-slate-800 mb-1">كلمة المرور</label>
            <div className="relative">
              <Lock className="absolute right-3 top-3 w-4 h-4 text-amber-700" />
              <input
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-white border-2 border-amber-300 focus:border-amber-500 rounded-2xl px-10 py-2.5 text-xs text-slate-900 placeholder-slate-400 font-bold outline-none transition shadow-inner"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/30 cursor-pointer flex items-center justify-center gap-2 mt-2 border-2 border-amber-600"
          >
            {isRegisterMode ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
            <span>{isRegisterMode ? 'إنشاء حساب جديد' : 'تسجيل الدخول'}</span>
          </button>
        </form>

        <div className="mt-4 text-center">
          <button
            onClick={() => {
              setIsRegisterMode(!isRegisterMode);
              setErrorMsg(null);
            }}
            className="text-xs text-amber-900 hover:underline font-extrabold cursor-pointer"
          >
            {isRegisterMode ? 'لديك حساب بالفعل؟ تسجيل الدخول' : 'ليس لديك حساب؟ إنشاء حساب جديد بالاسم واليوزر'}
          </button>
        </div>

        {/* Admin Hint */}
        <div className="mt-5 pt-3 border-t-2 border-amber-300 text-center text-[10px] text-amber-800 font-bold flex items-center justify-center gap-1">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
          <span>حساب المشرف: jafarmhmd04@gmail.com / m2012</span>
        </div>
      </div>
    </div>
  );
};
