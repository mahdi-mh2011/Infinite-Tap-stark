import React, { useState } from 'react';
import {
  User,
  Mail,
  Lock,
  LogIn,
  UserPlus,
  LogOut,
  X,
  Cloud,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  RefreshCw,
  Save,
  Eye,
  EyeOff,
  Copy,
  Check,
  ExternalLink,
  Shield,
  Camera,
} from 'lucide-react';
import {
  User as FirebaseUser,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { soundManager } from '../utils/audio';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: FirebaseUser | null;
  starkId: string | null;
  starkIdLoading?: boolean;
  privateStarkId?: string | null;
  privateStarkIdLoading?: boolean;
  justCreatedStarkAccount?: boolean;
  syncStatus: 'idle' | 'saving' | 'saved' | 'error' | 'unverified';
  lastSavedText: string | null;
  soundEnabled: boolean;
  onManualCloudSave: () => Promise<void>;
  onUserVerifiedRefresh: () => Promise<void>;
  allowGuestClose?: boolean;
}

const FIREBASE_AUTH_PROVIDERS_URL =
  'https://console.firebase.google.com/project/just-hexagon-9lxdt/authentication/providers';

function getArabicAuthError(code: string): string {
  switch (code) {
    case 'auth/invalid-email':
      return 'البريد الإلكتروني غير صحيح.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    case 'auth/email-already-in-use':
      return 'هذا البريد مسجل مسبقاً. اختر تبويب "تسجيل دخول" بدلاً من ذلك.';
    case 'auth/weak-password':
      return 'كلمة المرور ضعيفة، يجب أن تكون 6 أحرف على الأقل.';
    case 'auth/requires-recent-login':
      return 'يجدر بك تسجيل الخروج ثم الدخول مجدداً لتغيير كلمة المرور لأسباب أمنية.';
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return 'خيار "البريد الإلكتروني وكلمة المرور" غير مفعّل بعد في Firebase Console.';
    case 'auth/unauthorized-domain':
      return 'هذا الرابط غير مضاف ضمن النطاقات المصرح بها في Firebase.';
    case 'auth/popup-closed-by-user':
      return 'تم إغلاق نافذة تسجيل الدخول قبل الإكمال.';
    case 'auth/network-request-failed':
      return 'تأكد من اتصالك بالإنترنت وحاول مجدداً.';
    case 'auth/too-many-requests':
      return 'محاولات كثيرة، انتظر قليلاً ثم أعد المحاولة.';
    default:
      return `تعذر إتمام العملية (${code || 'error'}). حاول مرة أخرى.`;
  }
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  onClose,
  user,
  starkId,
  starkIdLoading = false,
  privateStarkId = null,
  privateStarkIdLoading = false,
  justCreatedStarkAccount = false,
  syncStatus,
  lastSavedText,
  soundEnabled,
  onManualCloudSave,
  onUserVerifiedRefresh,
  allowGuestClose = true,
}) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [photoUrlInput, setPhotoUrlInput] = useState(user?.photoURL || '');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showConsoleLink, setShowConsoleLink] = useState(false);
  const [copiedConsoleLink, setCopiedConsoleLink] = useState(false);
  const [copiedPrivateStarkId, setCopiedPrivateStarkId] = useState(false);
  const [revealPrivateStarkId, setRevealPrivateStarkId] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [isForgotPassword, setIsForgotPassword] = useState(false);

  React.useEffect(() => {
    if (user) {
      setDisplayName(user.displayName || '');
      setPhotoUrlInput(user.photoURL || '');
    }
  }, [user]);

  if (!isOpen) return null;

  const handleCopyPrivateStarkId = async () => {
    if (!privateStarkId) return;
    try {
      await navigator.clipboard.writeText(privateStarkId);
      soundManager.playClick(soundEnabled);
      setCopiedPrivateStarkId(true);
      window.setTimeout(() => setCopiedPrivateStarkId(false), 2200);
    } catch {
      // Ignored
    }
  };

  const handleCopyConsoleLink = async () => {
    try {
      await navigator.clipboard.writeText(FIREBASE_AUTH_PROVIDERS_URL);
      setCopiedConsoleLink(true);
      window.setTimeout(() => setCopiedConsoleLink(false), 2500);
    } catch {
      // Ignored
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setIsLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      soundManager.playExchange(soundEnabled);
      setInfoMsg('تم تسجيل الدخول في STARK ID السحابي بنجاح!');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      setErrorMsg(getArabicAuthError(code));
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setShowConsoleLink(false);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setErrorMsg('يرجى إدخال البريد الإلكتروني.');
      return;
    }

    if (isForgotPassword) {
      setIsLoading(true);
      try {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setInfoMsg('تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني بنجاح!');
        setIsForgotPassword(false);
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code ?? '';
        setErrorMsg(getArabicAuthError(code));
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (!password) {
      setErrorMsg('يرجى إدخال كلمة المرور.');
      return;
    }

    if (mode === 'signup') {
      const trimmedName = displayName.trim();
      if (trimmedName.length < 2) {
        setErrorMsg('يرجى كتابة اسم لاعب (حرفين على الأقل).');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
        return;
      }
    }

    setIsLoading(true);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await updateProfile(cred.user, {
          displayName: displayName.trim().slice(0, 50),
          photoURL: cred.user.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${cred.user.uid}`,
        });
        await onUserVerifiedRefresh();
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Ignored
        }
        soundManager.playExchange(soundEnabled);
        setInfoMsg('تم إنشاء STARK ID الخاص بك بنجاح!');
      } else {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
        soundManager.playExchange(soundEnabled);
        onClose();
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      setErrorMsg(getArabicAuthError(code));
      if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
        setShowConsoleLink(true);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateAccountProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setIsLoading(true);
    try {
      const trimmedName = displayName.trim();
      if (trimmedName.length < 2) {
        setErrorMsg('اسم اللاعب يجب أن يكون حرفين على الأقل.');
        setIsLoading(false);
        return;
      }
      await updateProfile(auth.currentUser, {
        displayName: trimmedName,
        photoURL: photoUrlInput.trim() || auth.currentUser.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${auth.currentUser.uid}`,
      });

      if (newPassword.trim()) {
        if (newPassword.length < 6) {
          setErrorMsg('كلمة المرور الجديدة يجب ألا تقل عن 6 أحرف.');
          setIsLoading(false);
          return;
        }
        await updatePassword(auth.currentUser, newPassword.trim());
        setNewPassword('');
      }

      soundManager.playExchange(soundEnabled);
      setInfoMsg('تم تحديث إعدادات حسابك بنجاح ✓');
      await onUserVerifiedRefresh();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      setErrorMsg(getArabicAuthError(code));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignOut = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setIsLoading(true);
    try {
      await signOut(auth);
      soundManager.playClick(soundEnabled);
    } catch {
      setErrorMsg('حدث خطأ أثناء تسجيل الخروج.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setIsLoading(true);
    try {
      await sendEmailVerification(user);
      setInfoMsg('تم إرسال رابط التفعيل إلى بريدك الإلكتروني.');
    } catch {
      setErrorMsg('انتظر لحظة قبل إعادة إرسال رابط التفعيل.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCheckVerified = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setIsLoading(true);
    try {
      await onUserVerifiedRefresh();
      if (auth.currentUser?.emailVerified) {
        setInfoMsg('تم توثيق بريدك! حسابك الآن محفوظ سحابياً بالكامل.');
      } else {
        setErrorMsg('لم يتم تفعيل البريد بعد. افتح الرابط المرسل إلى بريدك ثم اضغط تحديث.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 overflow-y-auto">
      <div className="bg-[#FEF3C7] border-4 border-amber-400 rounded-3xl max-w-[400px] w-full p-4 my-auto relative shadow-2xl max-h-[92dvh] flex flex-col">
        {allowGuestClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="absolute top-3.5 left-3.5 w-8 h-8 flex items-center justify-center rounded-full bg-amber-200 hover:bg-amber-300 active:scale-95 text-amber-950 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Header */}
        <div className="flex items-center gap-2.5 mb-3 pb-2.5 border-b-2 border-amber-300 shrink-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-slate-900 to-slate-800 border-2 border-amber-400 text-amber-300 flex items-center justify-center shadow-sm shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 leading-tight">
              {user ? 'إدارة حساب Infinite Tap' : 'دخول أو إنشاء حساب'}
            </h3>
            <span className="text-[10px] font-bold text-amber-800">
              {user
                ? 'معلومات حسابك و STARK ID الخاص (4 أرقام)'
                : 'سجّل الدخول للحصول على STARK ID الخاص بك'}
            </span>
          </div>
        </div>

        <div className="mobile-scroll flex-1 min-h-0 space-y-3">
          {errorMsg && (
            <div className="bg-rose-100 border-2 border-rose-400 rounded-2xl p-2.5 space-y-1.5 text-[11px] font-bold text-rose-900">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <p className="leading-snug">{errorMsg}</p>
              </div>
              {showConsoleLink && (
                <div className="space-y-1.5 pt-1 border-t border-rose-300">
                  <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                    <a
                      href={FIREBASE_AUTH_PROVIDERS_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[10.5px] font-black"
                    >
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      <span>فتح Firebase</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyConsoleLink}
                      className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl bg-white hover:bg-rose-50 border border-rose-400 text-rose-900 text-[10.5px] font-black cursor-pointer"
                    >
                      {copiedConsoleLink ? 'تم النسخ!' : 'نسخ الرابط'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {infoMsg && (
            <div className="bg-emerald-100 border-2 border-emerald-400 rounded-2xl p-2.5 flex items-start gap-2 text-[11px] font-bold text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <p className="leading-snug">{infoMsg}</p>
            </div>
          )}

          {user ? (
            /* Signed-In Account Settings */
            <form onSubmit={handleUpdateAccountProfile} className="space-y-3">
              {justCreatedStarkAccount && privateStarkId && (
                <div className="bg-gradient-to-l from-emerald-600 to-teal-500 text-white rounded-2xl p-3 shadow-md border-2 border-emerald-300 text-center space-y-1.5">
                  <div className="text-xs font-black">تم إنشاء حسابك و STARK ID الخاص بك بنجاح!</div>
                  <div className="bg-black/25 rounded-xl p-2 max-w-[200px] mx-auto">
                    <span className="text-[9.5px] font-bold text-emerald-100 block">
                      STARK ID (سري للإدارة)
                    </span>
                    <div className="text-lg font-mono font-black text-amber-200 tabular-nums tracking-[0.2em]" dir="ltr">
                      #{privateStarkId}
                    </div>
                  </div>
                  <div className="text-[10px] font-bold text-emerald-50">
                    تجد ايدي الأصدقاء (6 أرقام) داخل صفحة الأصدقاء.
                  </div>
                </div>
              )}

              {/* Private STARK ID (4-Digit Admin-Only Secret ID) */}
              <div className="bg-gradient-to-br from-rose-950 via-slate-950 to-slate-900 text-white border-2 border-rose-500/70 rounded-2xl p-3.5 shadow-md">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10.5px] font-black text-rose-300">
                        STARK ID الخاص (4 أرقام)
                      </span>
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md bg-rose-500/25 text-rose-200 border border-rose-400/40">
                        سري · للإدارة فقط
                      </span>
                    </div>
                    <div className="text-2xl font-mono font-black tracking-[0.22em] text-white mt-0.5 tabular-nums" dir="ltr">
                      {privateStarkId
                        ? revealPrivateStarkId
                          ? `#${privateStarkId}`
                          : '#••••'
                        : privateStarkIdLoading
                          ? '....'
                          : 'غير جاهز'}
                    </div>
                  </div>
                  {privateStarkId && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          soundManager.playClick(soundEnabled);
                          setRevealPrivateStarkId((v) => !v);
                        }}
                        aria-label={revealPrivateStarkId ? 'إخفاء STARK ID' : 'إظهار STARK ID'}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
                      >
                        {revealPrivateStarkId ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                        <span>{revealPrivateStarkId ? 'إخفاء' : 'إظهار'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyPrivateStarkId}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 active:scale-95 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
                      >
                        {copiedPrivateStarkId ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedPrivateStarkId ? 'نسخ' : 'نسخ'}</span>
                      </button>
                    </div>
                  )}
                </div>
                <p className="text-[10px] font-bold text-rose-200/90 mt-1.5 leading-relaxed">
                  ممنوع مشاركته مع أي صديق أو لاعب! مخصص حصرياً للتواصل مع الإدارة واستعراض تفاصيل حسابك عند الدعم.
                </p>
              </div>

              {/* Account Settings Card */}
              <div className="bg-white border-2 border-amber-300 rounded-2xl p-3.5 shadow-sm space-y-3">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <img
                      src={photoUrlInput || user.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${user.uid}`}
                      alt="Avatar"
                      className="w-12 h-12 rounded-2xl object-cover border-2 border-amber-400 shadow-sm bg-amber-100"
                    />
                    <div className="absolute -bottom-1 -left-1 bg-amber-400 rounded-full p-0.5 text-slate-950">
                      <Camera className="w-3 h-3" />
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs font-black text-slate-900 truncate">إعدادات ملفك الشخصي</h4>
                    <p className="text-[10px] text-slate-500 truncate">تعديل الاسم والصورة وكلمة المرور</p>
                  </div>
                </div>

                {/* Locked Email (Email cannot be changed) */}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-700 flex items-center justify-between">
                    <span>البريد الإلكتروني (ممنوع تغييره)</span>
                    <Lock className="w-3 h-3 text-rose-600" />
                  </label>
                  <input
                    type="email"
                    disabled
                    readOnly
                    value={user.email || ''}
                    dir="ltr"
                    className="w-full bg-slate-100 border-2 border-slate-300 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-600 cursor-not-allowed text-left"
                  />
                </div>

                {/* Editable Display Name */}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-700">اسم اللاعب (قابل للتعديل)</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-amber-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      maxLength={50}
                      placeholder="اسم اللاعب"
                      className="w-full bg-amber-50 border-2 border-amber-200 focus:border-amber-500 rounded-xl pr-9 pl-3 py-2 text-xs font-bold text-slate-900 outline-none"
                    />
                  </div>
                </div>

                {/* Profile Picture URL / Avatar */}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-700">رابط صورة الحساب (Avatar URL)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={photoUrlInput}
                    onChange={(e) => setPhotoUrlInput(e.target.value)}
                    placeholder="https://... أو اتركها للصورة التلقائية"
                    className="w-full bg-amber-50 border-2 border-amber-200 focus:border-amber-500 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 outline-none text-left"
                  />
                </div>

                {/* Change Password (Optional) */}
                <div className="space-y-1 pt-1 border-t border-amber-200">
                  <label className="text-[10px] font-black text-slate-700">كلمة المرور الجديدة (اتركها فارغة إن لمن ترد التغيير)</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-amber-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="كلمة مرور جديدة (6+ أحرف)"
                      className="w-full bg-amber-50 border-2 border-amber-200 focus:border-amber-500 rounded-xl pr-9 pl-9 py-2 text-xs font-bold text-slate-900 outline-none text-left"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="w-8 h-8 flex items-center justify-center absolute left-1 top-1/2 -translate-y-1/2 text-slate-500 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full min-h-[40px] py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {isLoading ? 'جاري الحفظ...' : 'حفظ التغييرات'}
                </button>
              </div>

              <div className="bg-emerald-50 border border-emerald-300 rounded-xl px-3 py-2 flex items-center justify-between text-[11px] font-black text-emerald-800">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  {syncStatus === 'saving' ? 'جاري الحفظ...' : 'حسابك محمي ومربوط سحابياً ✓'}
                </span>
                {lastSavedText && <span className="text-[9px] font-mono text-emerald-700">{lastSavedText}</span>}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isLoading || syncStatus === 'saving'}
                  onClick={async () => {
                    setErrorMsg(null);
                    setInfoMsg(null);
                    await onManualCloudSave();
                    setInfoMsg('تم حفظ تقدمك في STARK ID بنجاح!');
                  }}
                  className="min-h-[42px] py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-sm flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>حفظ فوري</span>
                </button>

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleSignOut}
                  className="min-h-[42px] py-2 rounded-2xl bg-rose-100 hover:bg-rose-200 border border-rose-300 text-rose-800 font-black text-xs flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <LogOut className="w-4 h-4" />
                  <span>خروج</span>
                </button>
              </div>
            </form>
          ) : (
            /* Signed-Out Login / Signup UI */
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-1 bg-white border-2 border-amber-300 p-1 rounded-2xl">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg(null);
                  }}
                  className={`py-1.5 rounded-xl text-[11px] font-black transition cursor-pointer flex items-center justify-center gap-1 ${
                    mode === 'login' ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>تسجيل دخول</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setErrorMsg(null);
                  }}
                  className={`py-1.5 rounded-xl text-[11px] font-black transition cursor-pointer flex items-center justify-center gap-1 ${
                    mode === 'signup' ? 'bg-emerald-500 text-white shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>إنشاء STARK ID</span>
                </button>
              </div>

              <form onSubmit={handleEmailSubmit} className="space-y-2.5 bg-white border-2 border-amber-300 rounded-2xl p-3">
                {mode === 'signup' && (
                  <div className="relative">
                    <User className="w-4 h-4 text-amber-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      autoComplete="name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      maxLength={50}
                      placeholder="اسم اللاعب"
                      className="w-full bg-amber-50 border-2 border-amber-200 focus:border-amber-500 rounded-xl pr-9 pl-3 py-2 text-xs font-bold text-slate-900 outline-none"
                    />
                  </div>
                )}

                <div className="relative">
                  <Mail className="w-4 h-4 text-amber-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    dir="ltr"
                    inputMode="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="example@email.com"
                    className="w-full bg-amber-50 border-2 border-amber-200 focus:border-amber-500 rounded-xl pr-9 pl-3 py-2 text-xs font-bold text-slate-900 outline-none text-left"
                  />
                </div>

                {!isForgotPassword && (
                  <div className="relative">
                    <Lock className="w-4 h-4 text-amber-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="كلمة المرور (6+ أحرف)"
                      className="w-full bg-amber-50 border-2 border-amber-200 focus:border-amber-500 rounded-xl pr-9 pl-9 py-2 text-xs font-bold text-slate-900 outline-none text-left"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="w-8 h-8 flex items-center justify-center absolute left-1 top-1/2 -translate-y-1/2 text-slate-500 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between text-[11px] font-bold">
                  {mode === 'login' && !isForgotPassword && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsForgotPassword(true);
                        setErrorMsg(null);
                      }}
                      className="text-amber-800 hover:underline cursor-pointer"
                    >
                      هل نسيت كلمة المرور؟
                    </button>
                  )}
                  {isForgotPassword && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsForgotPassword(false);
                        setErrorMsg(null);
                      }}
                      className="text-amber-800 hover:underline cursor-pointer"
                    >
                      العودة لتسجيل الدخول
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className={`w-full py-2.5 rounded-xl font-black text-xs transition cursor-pointer shadow-sm disabled:opacity-60 ${
                    mode === 'signup'
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-white'
                      : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                  }`}
                >
                  {isLoading
                    ? 'جاري المعالجة...'
                    : isForgotPassword
                    ? 'إرسال رابط استعادة كلمة المرور'
                    : mode === 'signup'
                    ? 'إنشاء STARK ID الآن'
                    : 'دخول إلى STARK ID'}
                </button>
              </form>

              <button
                type="button"
                disabled={isLoading}
                onClick={handleGoogleSignIn}
                className="w-full py-2.5 px-3 rounded-2xl bg-white hover:bg-sky-50 active:scale-[0.98] border-2 border-slate-300 shadow-sm text-slate-700 font-bold text-[11px] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                  <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
                  <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z" />
                  <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                </svg>
                <span>الدخول السريع بحساب Google</span>
              </button>

              {allowGuestClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-1.5 text-[11px] font-bold text-amber-900 hover:underline cursor-pointer"
                >
                  المتابعة بدون STARK ID الآن
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
