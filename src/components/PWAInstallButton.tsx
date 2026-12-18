import React, { useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, X } from 'lucide-react';
import { Language } from '../types/workspace';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  language: Language;
  variant?: 'menu' | 'card' | 'button';
  onAction?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  language,
  variant = 'button',
  onAction,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok && onAction) onAction();
      return;
    }
    setShowGuide(true);
  };

  if (isInstalled && variant !== 'card') {
    return null;
  }

  const guideModal = showGuide ? (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={() => setShowGuide(false)}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#171526] text-slate-900 dark:text-white p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold leading-tight">
                {language === 'bn'
                  ? 'মোবাইলে অ্যাপ ইনস্টল করুন'
                  : 'Install App on Mobile'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                R2Y2 Workspace (PWA)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isIOS ? (
          <ol className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            <li className="flex gap-2">
              <span className="font-bold text-emerald-500">1.</span>
              <span>
                {language === 'bn' ? (
                  <>
                    Safari ব্রাউজারের নিচে <strong>Share</strong>{' '}
                    <Share className="inline w-3.5 h-3.5 mx-0.5" /> বাটনে ট্যাপ
                    করুন।
                  </>
                ) : (
                  <>
                    Tap the <strong>Share</strong>{' '}
                    <Share className="inline w-3.5 h-3.5 mx-0.5" /> button in
                    Safari.
                  </>
                )}
              </span>
            </li>
            <li className="flex gap-2">
              <span className="font-bold text-emerald-500">2.</span>
              <span>
                {language === 'bn' ? (
                  <>
                    নিচে স্ক্রল করে <strong>Add to Home Screen</strong> নির্বাচন
                    করুন।
                  </>
                ) : (
                  <>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </>
                )}
              </span>
            </li>
            <li className="flex gap-2">
              <span className="font-bold text-emerald-500">3.</span>
              <span>
                {language === 'bn' ? (
                  <>
                    উপরে ডানে <strong>Add</strong> ট্যাপ করলেই ফোনে অ্যাপ হিসেবে
                    ইনস্টল হয়ে যাবে।
                  </>
                ) : (
                  <>
                    Tap <strong>Add</strong> in the top corner to install.
                  </>
                )}
              </span>
            </li>
          </ol>
        ) : (
          <ol className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            <li className="flex gap-2">
              <span className="font-bold text-emerald-500">1.</span>
              <span>
                {language === 'bn' ? (
                  <>
                    Android Chrome-এ এই পেজটি খুলুন এবং উপরে ডানে{' '}
                    <strong>⋮ (Menu)</strong> বাটনে ট্যাপ করুন।
                  </>
                ) : (
                  <>
                    Open this app in Chrome and tap the{' '}
                    <strong>⋮ (Menu)</strong> button at the top right.
                  </>
                )}
              </span>
            </li>
            <li className="flex gap-2">
              <span className="font-bold text-emerald-500">2.</span>
              <span>
                {language === 'bn' ? (
                  <>
                    <strong>Install app</strong> অথবা{' '}
                    <strong>Add to Home screen</strong> অপশনে ট্যাপ করুন।
                  </>
                ) : (
                  <>
                    Tap <strong>Install app</strong> or{' '}
                    <strong>Add to Home screen</strong>.
                  </>
                )}
              </span>
            </li>
            <li className="flex gap-2">
              <span className="font-bold text-emerald-500">3.</span>
              <span>
                {language === 'bn' ? (
                  <>
                    <strong>Install</strong> কনফার্ম করলেই কোনো APK ছাড়াই সরাসরি
                    মোবাইলে ফুল-স্ক্রিন অ্যাপ হিসেবে চলবে।
                  </>
                ) : (
                  <>
                    Confirm <strong>Install</strong> — it will run full-screen
                    on your phone without needing an APK file.
                  </>
                )}
              </span>
            </li>
          </ol>
        )}

        <button
          type="button"
          onClick={() => {
            setShowGuide(false);
            if (onAction) onAction();
          }}
          className="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
        >
          {language === 'bn' ? 'বুঝেছি' : 'Got it'}
        </button>
      </div>
    </div>
  ) : null;

  if (variant === 'menu') {
    return (
      <>
        <button
          type="button"
          onClick={handleClick}
          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Smartphone className="w-5 h-5 text-emerald-500 shrink-0" />
            <div className="min-w-0">
              <div className="text-[14px] font-bold leading-tight truncate">
                {language === 'bn'
                  ? 'মোবাইলে অ্যাপ ইনস্টল'
                  : 'Install Mobile App'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {isInstallable
                  ? language === 'bn'
                    ? 'এক ক্লিকে সরাসরি ইনস্টল করুন'
                    : 'Ready for one-tap install'
                  : language === 'bn'
                    ? 'হোম স্ক্রিন অ্যাপ (PWA)'
                    : 'Home screen app (PWA)'}
              </div>
            </div>
          </div>
          <Download className="w-4 h-4 text-emerald-500 shrink-0" />
        </button>
        {guideModal}
      </>
    );
  }

  if (variant === 'card') {
    return (
      <>
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-500/10 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              {isInstalled ? (
                <CheckCircle2 className="w-6 h-6" />
              ) : (
                <Smartphone className="w-6 h-6" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {isInstalled
                  ? language === 'bn'
                    ? 'অ্যাপটি ইতিমধ্যেই ইনস্টল করা আছে'
                    : 'App is already installed'
                  : language === 'bn'
                    ? 'সরাসরি মোবাইলে ইনস্টল করুন (PWA — APK ছাড়াই)'
                    : 'Install Directly on Mobile (PWA — No APK Needed)'}
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {language === 'bn'
                  ? 'Android বা iPhone-এর ব্রাউজার থেকে এখনই এক ক্লিকে ফুল-স্ক্রিন অ্যাপ হিসেবে হোম স্ক্রিনে ইনস্টল ও অফলাইনে ব্যবহার করা যাবে।'
                  : 'Install this app directly to your Android or iPhone home screen in full-screen standalone mode with offline caching.'}
              </p>
            </div>
          </div>
          {!isInstalled && (
            <button
              type="button"
              onClick={handleClick}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-2 shrink-0 shadow-sm transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>
                {isInstallable
                  ? language === 'bn'
                    ? 'এখনই ইনস্টল করুন'
                    : 'Install App Now'
                  : language === 'bn'
                    ? 'ইনস্টল করার নিয়ম'
                    : 'How to Install'}
              </span>
            </button>
          )}
        </div>
        {guideModal}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
      >
        <Download className="w-3.5 h-3.5" />
        <span>
          {language === 'bn' ? 'অ্যাপ ইনস্টল' : 'Install App'}
        </span>
      </button>
      {guideModal}
    </>
  );
};
