import React, { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Languages,
  Moon,
  Pause,
  Play,
  Sun,
} from 'lucide-react';
import { R2Y2Logo } from './R2Y2Logo';
import { Language, ThemeMode } from '../types/workspace';
import { copy, R2Y2_LOGIN_URL } from '../lib/i18n';
import {
  resetPassword,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../lib/firebase';

interface AuthScreenProps {
  language: Language;
  onToggleLanguage: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  language,
  onToggleLanguage,
  theme,
  onToggleTheme,
}) => {
  const t = copy[language];
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [animPaused, setAnimPaused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [providerTip, setProviderTip] = useState(false);

  const formatAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code ?? '';
    if (code === 'auth/operation-not-allowed') {
      setProviderTip(true);
      return language === 'bn'
        ? 'ইমেইল/পাসওয়ার্ড লগইন Firebase Console-এ এখনো চালু করা হয়নি। নিচের Google বাটন দিয়ে সাথে সাথে লগইন করতে পারেন।'
        : 'Email/Password sign-in is not enabled in Firebase Console yet. Use Continue with Google above for instant access, or enable Email/Password in Firebase Console > Authentication > Sign-in method.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return language === 'bn' ? 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।' : 'Invalid email or password.';
    }
    if (code === 'auth/email-already-in-use') {
      return language === 'bn' ? 'এই ইমেইলে ইতিমধ্যে অ্যাকাউন্ট আছে।' : 'An account already exists with this email.';
    }
    if (code === 'auth/weak-password') {
      return language === 'bn' ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' : 'Password must be at least 6 characters.';
    }
    if (code === 'auth/popup-closed-by-user') {
      return language === 'bn' ? 'Google লগইন পপআপ বন্ধ করা হয়েছে।' : 'Google sign-in popup was closed.';
    }
    return err instanceof Error ? err.message : 'Authentication failed.';
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setProviderTip(false);
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setProviderTip(false);

    if (!email.trim() || !password) {
      setErrorMsg(language === 'bn' ? 'ইমেইল ও পাসওয়ার্ড লিখুন।' : 'Please enter both email and password.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signin') {
        await signInWithEmail(email, password);
      } else {
        await signUpWithEmail(name || email.split('@')[0], email, password);
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setErrorMsg(
        language === 'bn'
          ? 'পাসওয়ার্ড রিসেট করতে আগে আপনার ইমেইল লিখুন।'
          : 'Enter your email address first to send a password reset link.',
      );
      return;
    }
    setLoading(true);
    try {
      await resetPassword(email);
      setInfoMsg(t.resetSent);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-124px)] bg-slate-50 dark:bg-[#080710] text-slate-900 dark:text-slate-100 transition-colors duration-200 flex flex-col">
      {/* Top 3-zone bar */}
      <header className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-5 flex items-center justify-between gap-4">
        <R2Y2Logo size="md" />

        <nav className="hidden md:flex items-center gap-6 text-sm text-slate-600 dark:text-slate-400">
          <a
            href={R2Y2_LOGIN_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <span>{t.officialPortal}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleLanguage}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[#110F1D] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-violet-500/50 transition-colors whitespace-nowrap shrink-0"
          >
            <Languages className="w-3.5 h-3.5 text-violet-500" />
            <span>{t.langLabel}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={t.toggleTheme}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[#110F1D] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-violet-500/50 transition-colors whitespace-nowrap shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-violet-600" />
            )}
            <span className="hidden sm:inline">{t.toggleTheme}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 pb-12 pt-2 flex flex-col gap-8">
        {/* Hero Banner Card matching R2Y2 screenshot */}
        <section
          aria-label="R2Y2 Overview"
          className="relative overflow-hidden rounded-3xl border border-violet-200/80 dark:border-violet-500/20 bg-gradient-to-br from-violet-100 via-white to-indigo-50 dark:from-[#1A0D35] dark:via-[#120926] dark:to-[#0C081B] px-6 sm:px-10 py-8 sm:py-10"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-3.5">
              <p className="text-[11px] font-semibold tracking-[0.18em] text-violet-700 dark:text-violet-300/90 uppercase">
                {t.heroEyebrow}
              </p>
              <h1
                className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-bold leading-[1.12] tracking-tight text-slate-900 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                {t.heroTitleLead}
                <span className="text-violet-600 dark:text-violet-300">{t.heroTitleAccent}</span>
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300/85 max-w-xl leading-relaxed">
                {t.heroSubtitle}
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                <a
                  href={R2Y2_LOGIN_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-violet-700 dark:text-violet-300 hover:underline whitespace-nowrap shrink-0"
                >
                  <span>r2y2.com/login</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
                <span aria-hidden="true">·</span>
                <span>Sites Studio</span>
                <span aria-hidden="true">·</span>
                <span>Office & Ledger</span>
                <span aria-hidden="true">·</span>
                <span>AI Partner</span>
              </div>
            </div>

            {/* Dual Floating Preview Cards */}
            <div className="lg:col-span-5 flex flex-col items-center lg:items-end">
              <div className="relative w-full max-w-[330px] h-[205px] flex items-center justify-center">
                {/* Left Card: My sites */}
                <div
                  className={`animate-r2y2-card-a ${animPaused ? 'animation-paused' : ''} absolute left-2 top-3 w-[165px] rounded-2xl border border-slate-200 dark:border-white/15 bg-white/95 dark:bg-[#19132E]/95 p-3.5 shadow-xl`}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                    <span>My sites</span>
                    <span className="font-mono text-[10px] text-violet-600 dark:text-violet-300 tabular-nums">
                      +24%
                    </span>
                  </div>
                  <p className="mt-0.5 text-[9px] tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                    Grow a little, every day
                  </p>
                  <svg viewBox="0 0 140 62" className="w-full h-14 mt-2.5" fill="none">
                    <defs>
                      <linearGradient id="site-spark" x1="0" y1="0" x2="0" y2="62" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.4" />
                        <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M4 50 L28 38 L52 43 L76 26 L104 29 L136 10 L136 58 L4 58 Z"
                      fill="url(#site-spark)"
                    />
                    <path
                      d="M4 50 L28 38 L52 43 L76 26 L104 29 L136 10"
                      stroke="#A78BFA"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                {/* Right Card: Today, one small step */}
                <div
                  className={`animate-r2y2-card-b ${animPaused ? 'animation-paused' : ''} absolute right-1 bottom-2 w-[178px] rounded-2xl border border-slate-200 dark:border-white/15 bg-white/95 dark:bg-[#1D1636]/95 p-3.5 shadow-2xl`}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-slate-500 dark:text-slate-300">
                    <span>R2Y2</span>
                    <span className="text-violet-600 dark:text-violet-300">AI</span>
                  </div>
                  <p className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                    Today, one small step
                  </p>
                  <div className="mt-2.5 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="w-4 h-4 rounded-full bg-violet-600 text-white flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                      <span className="h-2 flex-1 rounded bg-slate-200 dark:bg-white/15" />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-4 h-4 rounded-full border border-slate-300 dark:border-white/25 shrink-0" />
                      <span className="h-2 w-4/5 rounded bg-slate-200 dark:bg-white/10" />
                    </div>
                  </div>
                  <p className="mt-3 text-[8.5px] tracking-widest text-slate-400 uppercase">
                    Your space. Your partner.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAnimPaused((p) => !p)}
                className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                {animPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                <span>{animPaused ? t.resumeAnim : t.pauseAnim}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Auth Section */}
        <section className="w-full max-w-md mx-auto flex-1 flex flex-col justify-center">
          <div className="space-y-2 mb-6">
            <p className="text-[11px] font-semibold tracking-[0.18em] text-violet-600 dark:text-violet-300 uppercase">
              {t.welcomeEyebrow}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
              {mode === 'signin' ? t.welcomeTitle : t.signUpTitle}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {mode === 'signin' ? t.welcomeSub : t.signUpSub}
            </p>
          </div>

          {/* Segmented Tabs */}
          <div className="grid grid-cols-2 border-b border-slate-200 dark:border-white/10 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setErrorMsg(null);
              }}
              className={`pb-3 text-sm font-semibold transition-colors border-b-2 ${
                mode === 'signin'
                  ? 'border-violet-600 dark:border-violet-400 text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {t.signInTab}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setErrorMsg(null);
              }}
              className={`pb-3 text-sm font-semibold transition-colors border-b-2 ${
                mode === 'signup'
                  ? 'border-violet-600 dark:border-violet-400 text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {t.signUpTab}
            </button>
          </div>

          {/* Continue with Google */}
          <button
            type="button"
            onClick={handleGoogle}
            disabled={loading}
            className="w-full h-12 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#171622] hover:bg-slate-50 dark:hover:bg-[#1F1E2E] text-sm font-medium text-slate-900 dark:text-slate-100 flex items-center justify-center gap-3 transition-colors disabled:opacity-60"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
              />
            </svg>
            <span>{t.continueGoogle}</span>
          </button>

          {/* Divider */}
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
            <span className="text-xs text-slate-500 dark:text-slate-400">{t.orEmail}</span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
          </div>

          {errorMsg && (
            <div className="mb-4 rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-200 leading-relaxed">
              {errorMsg}
              {providerTip && (
                <p className="mt-1.5 text-[11px] text-rose-600 dark:text-rose-300/90">
                  Firebase Console → Authentication → Sign-in method → Email/Password → Enable.
                </p>
              )}
            </div>
          )}

          {infoMsg && (
            <div className="mb-4 rounded-xl border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-200">
              {infoMsg}
            </div>
          )}

          <form onSubmit={handleEmailSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t.fullName}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rahman"
                  className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0D0C18] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.email}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="you@company.com"
                className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0D0C18] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/50"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.password}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  placeholder="••••••••"
                  className="w-full h-12 pl-4 pr-16 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0D0C18] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showPassword ? t.hide : t.show}</span>
                </button>
              </div>
            </div>

            {mode === 'signin' && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-xs font-medium text-violet-600 dark:text-violet-300 hover:underline"
                >
                  {t.forgotPassword}
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-violet-700 to-indigo-600 hover:from-violet-600 hover:to-indigo-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all disabled:opacity-60 shadow-lg shadow-violet-900/25"
            >
              <span>{loading ? '...' : mode === 'signin' ? t.signInBtn : t.signUpBtn}</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-white/10 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>R2Y2 Official Portal</span>
            <a
              href={R2Y2_LOGIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-violet-600 dark:text-violet-300 hover:underline"
            >
              <span>{R2Y2_LOGIN_URL}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </section>
      </main>
    </div>
  );
};
