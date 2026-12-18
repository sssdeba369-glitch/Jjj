import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Info,
  KeyRound,
  Link2,
  QrCode,
  RefreshCw,
  Smartphone,
  Terminal,
  Timer,
  Trash2,
} from 'lucide-react';
import { Language, ShortLink } from '../types/workspace';
import { copy, R2Y2_LOGIN_URL } from '../lib/i18n';
import { generateQrMatrix } from '../lib/qr';
import { PWAInstallButton } from './PWAInstallButton';

interface SoftwareHubViewProps {
  language: Language;
  shortLinks: ShortLink[];
  onCreateShortLink: (label: string, targetUrl: string, code: string) => Promise<void>;
  onDeleteShortLink: (id: string) => Promise<void>;
  disabledWrites: boolean;
}

type ToolId = 'android' | 'qr' | 'image' | 'code' | 'vault' | 'calc' | 'stopwatch';

export const SoftwareHubView: React.FC<SoftwareHubViewProps> = ({
  language,
  shortLinks,
  onCreateShortLink,
  onDeleteShortLink,
  disabledWrites,
}) => {
  const t = copy[language];
  const [activeTool, setActiveTool] = useState<ToolId>('android');

  // 1. QR & Link Studio
  const [qrUrl, setQrUrl] = useState(R2Y2_LOGIN_URL);
  const [linkLabel, setLinkLabel] = useState('R2Y2 Login Portal');
  const [linkCode, setLinkCode] = useState('r2y2-login');
  const qrMatrix = useMemo(() => generateQrMatrix(qrUrl), [qrUrl]);
  const qrSvgRef = useRef<SVGSVGElement | null>(null);

  const handleDownloadQr = () => {
    if (!qrSvgRef.current) return;
    const svgData = new XMLSerializer().serializeToString(qrSvgRef.current);
    const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${linkCode || 'r2y2-qr'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrUrl.startsWith('http') || !linkLabel.trim() || disabledWrites) return;
    await onCreateShortLink(
      linkLabel.trim(),
      qrUrl.trim(),
      linkCode.replace(/[^a-zA-Z0-9_-]/g, '') || 'link',
    );
  };

  // 2. Image Optimizer
  const [origFile, setOrigFile] = useState<{ name: string; size: number; w: number; h: number } | null>(null);
  const [optResult, setOptResult] = useState<{ url: string; size: number; w: number; h: number } | null>(null);
  const [maxWidth, setMaxWidth] = useState(1280);
  const [quality, setQuality] = useState(82);
  const [imgSource, setImgSource] = useState<HTMLImageElement | null>(null);
  const [imgFormat, setImgFormat] = useState<'image/webp' | 'image/jpeg'>('image/webp');

  const processImage = (img: HTMLImageElement, widthLimit: number, q: number, fmt: 'image/webp' | 'image/jpeg') => {
    const scale = img.width > widthLimit ? widthLimit / img.width : 1;
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, w, h);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        setOptResult((prev) => {
          if (prev?.url) URL.revokeObjectURL(prev.url);
          return { url: URL.createObjectURL(blob), size: blob.size, w, h };
        });
      },
      fmt,
      q / 100,
    );
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setOrigFile({ name: file.name, size: file.size, w: img.width, h: img.height });
      setImgSource(img);
      processImage(img, maxWidth, quality, imgFormat);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  useEffect(() => {
    if (imgSource) {
      processImage(imgSource, maxWidth, quality, imgFormat);
    }
  }, [maxWidth, quality, imgFormat]);

  // 3. Code & JSON Formatter
  const [codeInput, setCodeInput] = useState('{"brand":"R2Y2","speed":"high","modules":["Sites","Office","AI"]}');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = (val: string, key: string) => {
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  // 4. Password & Token Vault
  const [pwLength, setPwLength] = useState(20);
  const [pwUpper, setPwUpper] = useState(true);
  const [pwNumbers, setPwNumbers] = useState(true);
  const [pwSymbols, setPwSymbols] = useState(true);
  const [generatedPw, setGeneratedPw] = useState('');

  const generatePassword = () => {
    let chars = 'abcdefghijklmnopqrstuvwxyz';
    if (pwUpper) chars += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if (pwNumbers) chars += '0123456789';
    if (pwSymbols) chars += '!@#$%^&*()-_=+[]{}';
    const arr = new Uint32Array(pwLength);
    crypto.getRandomValues(arr);
    let out = '';
    for (let i = 0; i < pwLength; i++) {
      out += chars[arr[i] % chars.length];
    }
    setGeneratedPw(out);
  };

  useEffect(() => {
    generatePassword();
  }, [pwLength, pwUpper, pwNumbers, pwSymbols]);

  // 5. Business Margin Calculator
  const [costPrice, setCostPrice] = useState('45');
  const [sellPrice, setSellPrice] = useState('79');
  const [taxRate, setTaxRate] = useState('5');
  const costNum = Number(costPrice) || 0;
  const sellNum = Number(sellPrice) || 0;
  const taxNum = Number(taxRate) || 0;
  const netRevenue = sellNum / (1 + taxNum / 100);
  const profit = netRevenue - costNum;
  const marginPct = netRevenue > 0 ? (profit / netRevenue) * 100 : 0;
  const markupPct = costNum > 0 ? (profit / costNum) * 100 : 0;

  // 6. Precision Stopwatch
  const [swRunning, setSwRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);
  const swStartRef = useRef<number>(0);

  useEffect(() => {
    if (!swRunning) return;
    swStartRef.current = performance.now() - elapsedMs;
    let raf = 0;
    const tick = (now: number) => {
      setElapsedMs(now - swStartRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [swRunning]);

  const formatMs = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const s = String(totalSec % 60).padStart(2, '0');
    const cs = String(Math.floor((ms % 1000) / 10)).padStart(2, '0');
    return `${m}:${s}.${cs}`;
  };

  const appOrigin =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://ais-pre-ybpuct245hdeham6tfxn6q-212450502637.asia-east1.run.app';
  const shareAppUrl =
    'https://ais-pre-ybpuct245hdeham6tfxn6q-212450502637.asia-east1.run.app';
  const shareQrMatrix = useMemo(() => generateQrMatrix(shareAppUrl), []);

  const downloadTextFile = (filename: string, content: string, mime = 'text/plain;charset=utf-8') => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const capacitorConfigJson = JSON.stringify(
    {
      appId: 'com.r2y2.workspace',
      appName: 'R2Y2 Workspace',
      webDir: 'dist',
      server: {
        url: shareAppUrl || appOrigin,
        cleartext: false,
      },
      android: {
        allowMixedContent: false,
      },
    },
    null,
    2,
  );

  const buildApkScript = `#!/usr/bin/env bash
set -e

# R2Y2 Workspace -> Android APK Build Script
# Requirements on your PC:
#   - Node.js 18+ (https://nodejs.org/)
#   - Java JDK 17 or 21 LTS (https://adoptium.net/)
#   - Android SDK / Android Studio (https://developer.android.com/studio)

APP_DIR="r2y2-android-wrapper"
mkdir -p "$APP_DIR/dist"
cd "$APP_DIR"

echo "<!doctype html><html><head><meta charset='utf-8'><title>R2Y2</title></head><body>Loading R2Y2...</body></html>" > dist/index.html

cat > package.json <<'EOF'
{
  "name": "r2y2-android-wrapper",
  "private": true,
  "version": "1.0.0",
  "dependencies": {
    "@capacitor/core": "^6.0.0",
    "@capacitor/android": "^6.0.0"
  },
  "devDependencies": {
    "@capacitor/cli": "^6.0.0"
  }
}
EOF

cat > capacitor.config.json <<'EOF'
${capacitorConfigJson}
EOF

npm install
npx cap add android
npx cap sync android
cd android
./gradlew assembleDebug

echo ""
echo "APK built successfully at:"
echo "  $PWD/app/build/outputs/apk/debug/app-debug.apk"
`;

  const buildApkBat = `@echo off
REM R2Y2 Workspace -> Android APK Build Script (Windows)
REM Requirements: Node.js 18+, Java JDK 17/21 LTS, Android SDK (Android Studio)

set APP_DIR=r2y2-android-wrapper
if not exist "%APP_DIR%\\dist" mkdir "%APP_DIR%\\dist"
cd /d "%APP_DIR%"

echo ^<!doctype html^>^<html^>^<head^>^<meta charset="utf-8"^>^<title^>R2Y2^</title^>^</head^>^<body^>Loading R2Y2...^</body^>^</html^> > dist\\index.html

(
echo {
echo   "name": "r2y2-android-wrapper",
echo   "private": true,
echo   "version": "1.0.0",
echo   "dependencies": {
echo     "@capacitor/core": "^6.0.0",
echo     "@capacitor/android": "^6.0.0"
echo   },
echo   "devDependencies": {
echo     "@capacitor/cli": "^6.0.0"
echo   }
echo }
) > package.json

(
echo {
echo   "appId": "com.r2y2.workspace",
echo   "appName": "R2Y2 Workspace",
echo   "webDir": "dist",
echo   "server": { "url": "${shareAppUrl}", "cleartext": false }
echo }
) > capacitor.config.json

call npm install
call npx cap add android
call npx cap sync android
cd android
call gradlew.bat assembleDebug

echo.
echo APK ready at: %cd%\\app\\build\\outputs\\apk\\debug\\app-debug.apk
pause
`;

  const cliCommands = `npm init -y && npm i @capacitor/core @capacitor/android && npm i -D @capacitor/cli
npx cap init "R2Y2 Workspace" com.r2y2.workspace --web-dir dist
npx cap add android && npx cap sync android
cd android && ./gradlew assembleDebug`;

  const tools: { id: ToolId; label: string; icon: React.ReactNode }[] = [
    {
      id: 'android',
      label: language === 'bn' ? 'মোবাইল ও APK' : 'Mobile & APK',
      icon: <Smartphone className="w-4 h-4" />,
    },
    { id: 'qr', label: 'QR & Links', icon: <QrCode className="w-4 h-4" /> },
    { id: 'image', label: 'Image Optimizer', icon: <ImageIcon className="w-4 h-4" /> },
    { id: 'code', label: 'JSON & Base64', icon: <Code2 className="w-4 h-4" /> },
    { id: 'vault', label: 'Password Gen', icon: <KeyRound className="w-4 h-4" /> },
    { id: 'calc', label: 'Margin Calc', icon: <Calculator className="w-4 h-4" /> },
    { id: 'stopwatch', label: 'Stopwatch', icon: <Timer className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {t.softwareHeader}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.softwareSub}</p>
      </div>

      {/* Tool Selector */}
      <div className="flex flex-wrap gap-2">
        {tools.map((tool) => (
          <button
            key={tool.id}
            type="button"
            onClick={() => setActiveTool(tool.id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
              activeTool === tool.id
                ? 'bg-violet-600 border-violet-600 text-white'
                : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] text-slate-700 dark:text-slate-300 hover:border-violet-500/40'
            }`}
          >
            {tool.icon}
            <span>{tool.label}</span>
          </button>
        ))}
      </div>

      {/* Tool Panel */}
      {activeTool === 'android' && (
        <div className="space-y-5">
          {/* Direct PWA Mobile Install */}
          <PWAInstallButton language={language} variant="card" />

          {/* Direct App Link & Scannable QR Code for Mobile */}
          <div className="rounded-2xl border border-violet-500/30 bg-white dark:bg-[#110F1D] p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-8 space-y-3 min-w-0">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                <Link2 className="w-3.5 h-3.5" />
                <span>
                  {language === 'bn'
                    ? 'অ্যাপ ডাউনলোড ও ইনস্টল লিংক'
                    : 'App Download & Install Link'}
                </span>
              </div>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {language === 'bn'
                  ? 'মোবাইলে এই লিংকটি খুলুন বা QR কোড স্ক্যান করুন'
                  : 'Open this link on your phone or scan the QR code'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {language === 'bn'
                  ? 'Android Chrome বা iPhone Safari-তে নিচের লিংকটি খুলে ৩-ডট (⋮) মেনু থেকে "Install app" / "মোবাইলে অ্যাপ ইনস্টল" ট্যাপ করলেই ফোনে ইনস্টল হয়ে যাবে। আর আলাদা APK চাইলে PWABuilder-এ এই লিংকটি পেস্ট করুন।'
                  : 'Open the link below in Android Chrome or iPhone Safari and tap Install app to add it to your home screen. To generate a standalone APK file online without installing JDK/SDK on your PC, paste this link into PWABuilder.'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareAppUrl}
                  aria-label="App install link"
                  className="flex-1 min-w-[220px] h-10 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] font-mono text-[11px] text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => copyText(shareAppUrl, 'app-url')}
                  className="h-10 px-3.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                >
                  {copiedKey === 'app-url' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>{language === 'bn' ? 'কপি হয়েছে' : 'Copied'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>{language === 'bn' ? 'লিংক কপি' : 'Copy Link'}</span>
                    </>
                  )}
                </button>
                <a
                  href="https://www.pwabuilder.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-10 px-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{language === 'bn' ? 'PWABuilder (APK বানান)' : 'PWABuilder (Build APK)'}</span>
                </a>
              </div>
            </div>
            <div className="md:col-span-4 flex flex-col items-center justify-center gap-2">
              <div className="p-3 rounded-2xl bg-white shadow-sm border border-slate-200/80">
                <svg
                  width={136}
                  height={136}
                  viewBox={`0 0 ${shareQrMatrix.length + 4} ${shareQrMatrix.length + 4}`}
                  xmlns="http://www.w3.org/2000/svg"
                  aria-label="Mobile install QR code"
                >
                  <rect width="100%" height="100%" fill="#ffffff" />
                  {shareQrMatrix.map((row, r) =>
                    row.map((dark, c) =>
                      dark ? (
                        <rect
                          key={`${r}-${c}`}
                          x={c + 2}
                          y={r + 2}
                          width={1}
                          height={1}
                          fill="#090812"
                        />
                      ) : null,
                    ),
                  )}
                </svg>
              </div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {language === 'bn' ? 'মোবাইল ক্যামেরায় স্ক্যান করুন' : 'Scan with phone camera'}
              </span>
            </div>
          </div>

          {/* Honest Notice about Java JDK / Android SDK */}
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 dark:bg-amber-500/10 p-4 flex items-start gap-3">
            <Info className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
              <div className="font-semibold text-amber-700 dark:text-amber-300">
                {language === 'bn'
                  ? 'Java JDK ও Android SDK সম্পর্কে গুরুত্বপূর্ণ তথ্য'
                  : 'Important note about Java JDK & Android SDK'}
              </div>
              <p>
                {language === 'bn'
                  ? 'Java JDK এবং Android SDK হলো কম্পিউটারের (Windows/Mac/Linux) ডেস্কটপ বিল্ড সফটওয়্যার—এগুলো ব্রাউজার বা এই ওয়েব অ্যাপের ভেতরে সরাসরি চালিয়ে APK কম্পাইল করা যায় না। নিচে প্রয়োজনীয় সব সফটওয়্যারের অফিশিয়াল ডাউনলোড লিংক একসাথে দিয়ে দেওয়া হলো।'
                  : 'Java JDK and Android SDK are desktop build toolchains that cannot run inside a web browser to compile APKs directly. All required official software download links are collected below.'}
              </p>
            </div>
          </div>

          {/* All Official Downloads Grid */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {language === 'bn'
                ? 'APK তৈরি ও ডাউনলোডের সব প্রয়োজনীয় সফটওয়্যার (৮টি লিংক)'
                : 'All Required Software Downloads (8 Official Links)'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  title: 'PWABuilder (Online APK / AAB)',
                  desc:
                    language === 'bn'
                      ? 'কোনো JDK বা Android SDK ছাড়াই অনলাইনে অ্যাপ লিংক দিয়ে Android APK প্যাকেজ তৈরি করুন।'
                      : 'Package this live web app URL directly into an Android APK/AAB online without local SDK setup.',
                  href: 'https://www.pwabuilder.com/',
                },
                {
                  title: 'Eclipse Temurin Java JDK (17 / 21 LTS)',
                  desc:
                    language === 'bn'
                      ? 'Android Gradle বিল্ডের জন্য ফ্রি ওপেন-সোর্স Java JDK।'
                      : 'Free OpenJDK distribution required for Gradle & Android builds.',
                  href: 'https://adoptium.net/temurin/releases/',
                },
                {
                  title: 'Oracle Java JDK',
                  desc:
                    language === 'bn'
                      ? 'অফিশিয়াল Oracle JDK ইনস্টলার (Windows/Mac/Linux)।'
                      : 'Official Oracle JDK installer for Windows, macOS, and Linux.',
                  href: 'https://www.oracle.com/java/technologies/downloads/',
                },
                {
                  title: 'Android Studio & Android SDK',
                  desc:
                    language === 'bn'
                      ? 'অফিশিয়াল Android SDK, emulator ও APK বিল্ড IDE।'
                      : 'Official IDE bundling the Android SDK, platform tools, and build tools.',
                  href: 'https://developer.android.com/studio',
                },
                {
                  title: 'Android SDK Command-Line Tools',
                  desc:
                    language === 'bn'
                      ? 'শুধু sdkmanager ও হালকা SDK টুল চাইলে এটি ডাউনলোড করুন।'
                      : 'Lightweight command-line SDK tools (sdkmanager) without full IDE.',
                  href: 'https://developer.android.com/studio#command-line-tools-only',
                },
                {
                  title: 'Node.js LTS (Capacitor CLI)',
                  desc:
                    language === 'bn'
                      ? 'ওয়েব অ্যাপকে Android APK প্রজেক্টে রূপান্তরের জন্য প্রয়োজন।'
                      : 'Required to run Capacitor CLI and wrap this web app into an Android project.',
                  href: 'https://nodejs.org/',
                },
                {
                  title: 'Gradle Build Tool',
                  desc:
                    language === 'bn'
                      ? 'Android APK কম্পাইল ও প্যাকেজিং করার বিল্ড টুল।'
                      : 'Core build automation tool used to compile Android APK files.',
                  href: 'https://gradle.org/install/',
                },
                {
                  title: 'Git (Windows / Mac / Linux)',
                  desc:
                    language === 'bn'
                      ? 'প্রজেক্ট ও ডিপেন্ডেন্সি ম্যানেজ করার জন্য প্রয়োজনীয় টুল।'
                      : 'Version control tool commonly required by Android build templates and CLI tools.',
                  href: 'https://git-scm.com/downloads',
                },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#080710] p-4 hover:border-violet-500/50 transition-colors flex items-start justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-violet-600 dark:group-hover:text-violet-400">
                      {item.title}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                  <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-violet-500 shrink-0 mt-0.5" />
                </a>
              ))}
            </div>
          </div>

          {/* Downloadable APK Wrapper Config & Scripts */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-violet-500" />
                  <span>
                    {language === 'bn'
                      ? 'নিজের পিসিতে APK বিল্ড কনফিগ ও স্ক্রিপ্ট'
                      : 'APK Build Config & Helper Scripts'}
                  </span>
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {language === 'bn'
                    ? 'আপনার পিসিতে JDK ও Android SDK ইনস্টল থাকলে Windows (build-apk.bat) অথবা Mac/Linux (build-apk.sh) ফাইলটি নামিয়ে চালান।'
                    : 'Once JDK 17+ and Android SDK are installed on your PC, download the Windows (.bat) or Mac/Linux (.sh) script to build app-debug.apk.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      'capacitor.config.json',
                      capacitorConfigJson,
                      'application/json;charset=utf-8',
                    )
                  }
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 hover:border-violet-500/50 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>capacitor.config.json</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadTextFile('build-apk.bat', buildApkBat)}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>build-apk.bat (Win)</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile('build-apk.sh', buildApkScript)
                  }
                  className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>build-apk.sh (Mac/Linux)</span>
                </button>
              </div>
            </div>

            <div className="relative rounded-xl border border-slate-200 dark:border-white/10 bg-slate-950 text-slate-100 p-4 font-mono text-[11px] leading-relaxed overflow-x-auto">
              <button
                type="button"
                onClick={() => copyText(cliCommands, 'apk-cli')}
                className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-sans font-medium text-white inline-flex items-center gap-1"
              >
                {copiedKey === 'apk-cli' ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span>{language === 'bn' ? 'কপি হয়েছে' : 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>{language === 'bn' ? 'কপি' : 'Copy'}</span>
                  </>
                )}
              </button>
              <pre className="pr-16">{cliCommands}</pre>
            </div>
          </div>
        </div>
      )}

      {activeTool === 'qr' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveLink}
            className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-5 sm:p-6 space-y-4"
          >
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              QR Code & Link Studio
            </h2>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Target URL
                </label>
                <input
                  type="url"
                  value={qrUrl}
                  onChange={(e) => setQrUrl(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Label
                  </label>
                  <input
                    type="text"
                    value={linkLabel}
                    maxLength={80}
                    onChange={(e) => setLinkLabel(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Short Code
                  </label>
                  <input
                    type="text"
                    value={linkCode}
                    maxLength={32}
                    onChange={(e) => setLinkCode(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="submit"
                disabled={disabledWrites || !qrUrl.startsWith('http')}
                className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold disabled:opacity-50"
              >
                Save link to cloud
              </button>
              <button
                type="button"
                onClick={handleDownloadQr}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download SVG</span>
              </button>
            </div>

            {shortLinks.length > 0 && (
              <div className="pt-4 border-t border-slate-100 dark:border-white/10 space-y-2">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Saved Links ({shortLinks.length})
                </div>
                <div className="divide-y divide-slate-100 dark:divide-white/5">
                  {shortLinks.map((lnk) => (
                    <div
                      key={lnk.id}
                      className="py-2.5 flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setQrUrl(lnk.targetUrl);
                          setLinkLabel(lnk.label);
                          setLinkCode(lnk.code);
                        }}
                        className="text-left min-w-0 flex-1"
                      >
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {lnk.label}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                          {lnk.targetUrl}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteShortLink(lnk.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </form>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-6 flex flex-col items-center justify-center space-y-4">
            <div className="p-4 rounded-2xl bg-white shadow-sm">
              <svg
                ref={qrSvgRef}
                width={200}
                height={200}
                viewBox={`0 0 ${qrMatrix.length + 4} ${qrMatrix.length + 4}`}
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect width="100%" height="100%" fill="#ffffff" />
                {qrMatrix.map((row, r) =>
                  row.map((dark, c) =>
                    dark ? (
                      <rect
                        key={`${r}-${c}`}
                        x={c + 2}
                        y={r + 2}
                        width={1}
                        height={1}
                        fill="#090812"
                      />
                    ) : null,
                  ),
                )}
              </svg>
            </div>
            <div className="text-center space-y-1 max-w-xs">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800 dark:text-slate-200">
                <Link2 className="w-3.5 h-3.5 text-violet-500" />
                <span className="truncate max-w-[240px] font-mono">{qrUrl}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTool === 'image' && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Instant Image Optimizer & Resizer
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Runs 100% locally in your browser at native speed.
              </p>
            </div>
            <label className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer">
              Choose Image
              <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1 tabular-nums">
                Max Width: {maxWidth}px
              </label>
              <input
                type="range"
                min={320}
                max={2560}
                step={80}
                value={maxWidth}
                onChange={(e) => setMaxWidth(Number(e.target.value))}
                className="w-full accent-violet-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1 tabular-nums">
                Quality: {quality}%
              </label>
              <input
                type="range"
                min={20}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full accent-violet-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Format
              </label>
              <select
                value={imgFormat}
                onChange={(e) => setImgFormat(e.target.value as 'image/webp' | 'image/jpeg')}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs text-slate-900 dark:text-white"
              >
                <option value="image/webp">WebP (Smallest)</option>
                <option value="image/jpeg">JPEG (Universal)</option>
              </select>
            </div>
          </div>

          {origFile && optResult && (
            <div className="pt-4 border-t border-slate-100 dark:border-white/10 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <img
                src={optResult.url}
                alt="Optimized preview"
                className="max-h-64 rounded-xl border border-slate-200 dark:border-white/10 object-contain mx-auto"
              />
              <div className="space-y-3">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Original: <span className="font-mono tabular-nums text-slate-900 dark:text-white">{(origFile.size / 1024).toFixed(1)} KB</span> ({origFile.w}×{origFile.h})
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Optimized: <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">{(optResult.size / 1024).toFixed(1)} KB</span> ({optResult.w}×{optResult.h})
                </div>
                <a
                  href={optResult.url}
                  download={`optimized-${origFile.name.replace(/\.[^.]+$/, '')}.${imgFormat === 'image/webp' ? 'webp' : 'jpg'}`}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Optimized</span>
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTool === 'code' && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              JSON Formatter & Base64 Studio
            </h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  try {
                    setCodeInput(JSON.stringify(JSON.parse(codeInput), null, 2));
                    setCodeError(null);
                  } catch (err) {
                    setCodeError(err instanceof Error ? err.message : 'Invalid JSON');
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-medium"
              >
                Format JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    setCodeInput(JSON.stringify(JSON.parse(codeInput)));
                    setCodeError(null);
                  } catch (err) {
                    setCodeError(err instanceof Error ? err.message : 'Invalid JSON');
                  }
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                Minify
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    setCodeInput(btoa(unescape(encodeURIComponent(codeInput))));
                    setCodeError(null);
                  } catch (err) {
                    setCodeError(err instanceof Error ? err.message : 'Encode failed');
                  }
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                Base64 Encode
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    setCodeInput(decodeURIComponent(escape(atob(codeInput.trim()))));
                    setCodeError(null);
                  } catch (err) {
                    setCodeError(err instanceof Error ? err.message : 'Decode failed');
                  }
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                Base64 Decode
              </button>
              <button
                type="button"
                onClick={() => copyText(codeInput, 'code')}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
              >
                {copiedKey === 'code' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>Copy</span>
              </button>
            </div>
          </div>

          {codeError && (
            <div className="rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
              {codeError}
            </div>
          )}

          <textarea
            rows={12}
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            className="w-full p-4 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] font-mono text-xs text-slate-900 dark:text-slate-100"
          />
        </div>
      )}

      {activeTool === 'vault' && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-6 space-y-5 max-w-2xl">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Cryptographic Password & Token Generator
          </h2>

          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={generatedPw}
              className="flex-1 h-12 px-4 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] font-mono text-sm text-slate-900 dark:text-white"
            />
            <button
              type="button"
              onClick={generatePassword}
              aria-label="Regenerate"
              className="h-12 px-4 rounded-xl border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:border-violet-500/40"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => copyText(generatedPw, 'pw')}
              className="h-12 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              {copiedKey === 'pw' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedKey === 'pw' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1 tabular-nums">
                Length: {pwLength} characters
              </label>
              <input
                type="range"
                min={8}
                max={64}
                value={pwLength}
                onChange={(e) => setPwLength(Number(e.target.value))}
                className="w-full accent-violet-600"
              />
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-slate-700 dark:text-slate-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pwUpper}
                  onChange={(e) => setPwUpper(e.target.checked)}
                  className="accent-violet-600"
                />
                Uppercase (A-Z)
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pwNumbers}
                  onChange={(e) => setPwNumbers(e.target.checked)}
                  className="accent-violet-600"
                />
                Numbers (0-9)
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pwSymbols}
                  onChange={(e) => setPwSymbols(e.target.checked)}
                  className="accent-violet-600"
                />
                Symbols (!@#$)
              </label>
            </div>
          </div>
        </div>
      )}

      {activeTool === 'calc' && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-6 space-y-5 max-w-2xl">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Business Profit Margin & Tax Calculator
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Cost Price
              </label>
              <input
                type="number"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] font-mono text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Selling Price
              </label>
              <input
                type="number"
                value={sellPrice}
                onChange={(e) => setSellPrice(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] font-mono text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                VAT / Tax %
              </label>
              <input
                type="number"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] font-mono text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-100 dark:border-white/10">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Net Profit</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {profit.toFixed(2)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Gross Margin</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                {marginPct.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Markup</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                {markupPct.toFixed(1)}%
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTool === 'stopwatch' && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-6 space-y-5 max-w-xl">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Precision Stopwatch & Split Logger
          </h2>
          <div className="py-4 text-center font-mono text-5xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatMs(elapsedMs)}
          </div>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setSwRunning((r) => !r)}
              className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold"
            >
              {swRunning ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => setLaps((l) => [elapsedMs, ...l])}
              disabled={!swRunning && elapsedMs === 0}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40"
            >
              Lap
            </button>
            <button
              type="button"
              onClick={() => {
                setSwRunning(false);
                setElapsedMs(0);
                setLaps([]);
              }}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              Reset
            </button>
          </div>
          {laps.length > 0 && (
            <ul className="divide-y divide-slate-100 dark:divide-white/5 pt-2">
              {laps.map((lap, idx) => (
                <li
                  key={idx}
                  className="py-2 flex items-center justify-between font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300"
                >
                  <span>Lap #{laps.length - idx}</span>
                  <span>{formatMs(lap)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
