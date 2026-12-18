import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronDown,
  Compass,
  ExternalLink,
  FileText,
  Globe,
  Languages,
  Lightbulb,
  Loader2,
  LogOut,
  Minus,
  Monitor,
  Moon,
  MoreVertical,
  NotebookPen,
  Palette,
  Plus,
  RotateCw,
  Search,
  Settings,
  Sparkles,
  Sun,
  WifiOff,
  Wrench,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  BookmarkItem,
  BrowserTab,
  Language,
  SiteItem,
  TabKind,
  ThemeMode,
  WorkspaceTab,
} from '../types/workspace';
import { copy, R2Y2_LOGIN_URL } from '../lib/i18n';
import { WallpaperStyle } from '../lib/themes';
import { PWAInstallButton } from './PWAInstallButton';

interface BrowserChromeProps {
  tabs: BrowserTab[];
  activeTab: BrowserTab;
  isAuthenticated: boolean;
  language: Language;
  theme: ThemeMode;
  bookmarks: BookmarkItem[];
  sites: SiteItem[];
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onNewTab: (kind?: TabKind, title?: string) => void;
  onNavigateTab: (kind: TabKind, title?: string) => void;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
  onToggleBookmark: (title: string, url: string) => void;
  onToggleFind: () => void;
  findOpen: boolean;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  loadingTabIds: Set<string>;
  activeProgress: number;
  isOnline: boolean;
  onReorderTabs: (fromIndex: number, toIndex: number) => void;
  navPosition: 'top' | 'bottom';
  onToggleNavPosition: () => void;
  desktopMode: boolean;
  onToggleDesktopMode: () => void;
  pageZoom: number;
  onChangeZoom: (next: number) => void;
  onOpenNotepad: () => void;
  onOpenThemes: () => void;
  activeThemeLabel: string;
  compactTabs: boolean;
  showBookmarks: boolean;
  showFindButton: boolean;
  userEmail?: string | null;
  userName?: string | null;
  userPhotoURL?: string | null;
  onContinueWithGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function kindToAddress(kind: TabKind, sites: SiteItem[]): string {
  switch (kind.type) {
    case 'auth':
      return 'r2y2://login';
    case 'newtab':
      return '';
    case 'hint-finder':
      return 'r2y2://hints';
    case 'workspace':
      return `r2y2://${kind.section}`;
    case 'site-preview': {
      const found = sites.find((s) => s.id === kind.siteId);
      return found ? `https://${found.slug}.r2y2.site` : 'r2y2://sites';
    }
    case 'web':
      return kind.url;
    case 'search':
      return kind.query;
  }
}

export function resolveOmniboxInput(
  raw: string,
  isAuthenticated: boolean,
): { kind: TabKind; title: string } {
  const input = raw.trim();
  if (!input) {
    return { kind: { type: 'newtab' }, title: 'New tab' };
  }

  const lower = input.toLowerCase();
  if (lower.startsWith('r2y2://')) {
    const seg = lower.replace('r2y2://', '').split('/')[0];
    if (seg === 'login' && !isAuthenticated) {
      return { kind: { type: 'auth' }, title: 'R2Y2 · Sign in' };
    }
    const validSections: WorkspaceTab[] = ['today', 'sites', 'office', 'ai', 'software', 'portal'];
    if (validSections.includes(seg as WorkspaceTab)) {
      const section = seg as WorkspaceTab;
      return {
        kind: isAuthenticated ? { type: 'workspace', section } : { type: 'auth' },
        title: isAuthenticated ? `R2Y2 · ${section.charAt(0).toUpperCase() + section.slice(1)}` : 'R2Y2 · Sign in',
      };
    }
    if (seg === 'newtab') {
      return { kind: { type: 'newtab' }, title: 'New tab' };
    }
    if (seg === 'hints' || seg === 'hint' || seg === 'finder') {
      return { kind: { type: 'hint-finder' }, title: 'Hint Finder' };
    }
  }

  // URL detection (with or without protocol)
  const hasProtocol = /^https?:\/\//i.test(input);
  const looksLikeDomain =
    !input.includes(' ') && /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+([/?#].*)?$/.test(input);

  if (hasProtocol || looksLikeDomain) {
    const normalized = hasProtocol ? input : `https://${input}`;
    try {
      const parsed = new URL(normalized);
      return {
        kind: { type: 'web', url: parsed.toString() },
        title: parsed.hostname.replace(/^www\./, ''),
      };
    } catch {
      // Fall through to search
    }
  }

  return {
    kind: { type: 'search', query: input },
    title: `${input} · Search`,
  };
}

function TabIcon({ kind }: { kind: TabKind }) {
  if (kind.type === 'newtab') {
    return <Compass className="w-3.5 h-3.5 text-cyan-400 shrink-0" />;
  }
  if (kind.type === 'hint-finder') {
    return <Lightbulb className="w-3.5 h-3.5 text-yellow-400 shrink-0" />;
  }
  if (kind.type === 'web') {
    return <Globe className="w-3.5 h-3.5 text-violet-400 shrink-0" />;
  }
  if (kind.type === 'search') {
    return <Search className="w-3.5 h-3.5 text-indigo-400 shrink-0" />;
  }
  if (kind.type === 'workspace') {
    switch (kind.section) {
      case 'sites':
        return <Globe className="w-3.5 h-3.5 text-violet-400 shrink-0" />;
      case 'office':
        return <FileText className="w-3.5 h-3.5 text-indigo-400 shrink-0" />;
      case 'ai':
        return <Sparkles className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />;
      case 'software':
        return <Wrench className="w-3.5 h-3.5 text-cyan-400 shrink-0" />;
      case 'portal':
        return <Settings className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
      default:
        break;
    }
  }
  return (
    <svg width="14" height="14" viewBox="0 0 36 36" fill="none" className="shrink-0" aria-hidden="true">
      <path
        d="M5 6.5C5 5.2 6.4 4.4 7.5 5.1L30.2 18.2C31.3 18.8 31.3 20.4 30.2 21.1L7.5 31.4C6.3 31.9 5 31.1 5 29.8V21.5L18.5 19.6L5 14.8V6.5Z"
        fill="#7C3AED"
      />
    </svg>
  );
}

export const BrowserChrome: React.FC<BrowserChromeProps> = ({
  tabs,
  activeTab,
  isAuthenticated,
  language,
  theme,
  bookmarks,
  sites,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onNavigateTab,
  onBack,
  onForward,
  onReload,
  onToggleBookmark,
  onToggleFind,
  findOpen,
  onToggleLanguage,
  onToggleTheme,
  loadingTabIds,
  activeProgress,
  isOnline,
  onReorderTabs,
  navPosition,
  onToggleNavPosition,
  desktopMode,
  onToggleDesktopMode,
  pageZoom,
  onChangeZoom,
  onOpenNotepad,
  onOpenThemes,
  activeThemeLabel,
  compactTabs,
  showBookmarks,
  showFindButton,
  userEmail,
  userName,
  userPhotoURL,
  onContinueWithGoogle,
  onSignOut,
}) => {
  const t = copy[language];
  const currentAddress = useMemo(
    () => kindToAddress(activeTab.kind, sites),
    [activeTab.kind, sites],
  );
  const [addressValue, setAddressValue] = useState(currentAddress);
  const [showTabSwitcher, setShowTabSwitcher] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const switcherRef = useRef<HTMLDivElement | null>(null);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const tabElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const tabsRef = useRef<BrowserTab[]>(tabs);
  const suppressClickRef = useRef(false);
  const [draggingTabId, setDraggingTabId] = useState<string | null>(null);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const dragMetaRef = useRef<{
    tabId: string;
    pointerId: number;
    pointerType: string;
    startX: number;
    offsetAnchorX: number;
    active: boolean;
    didDrag: boolean;
    holdTimer: number | null;
  } | null>(null);

  useEffect(() => {
    tabsRef.current = tabs;
  }, [tabs]);

  useEffect(() => {
    setAddressValue(currentAddress);
  }, [currentAddress, activeTab.id]);

  useEffect(() => {
    if (!showMoreMenu) {
      setGoogleError(null);
    }
  }, [showMoreMenu]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setShowTabSwitcher(false);
      }
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowTabSwitcher(false);
        setShowMoreMenu(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    return () => {
      const meta = dragMetaRef.current;
      if (meta?.holdTimer !== null && meta?.holdTimer !== undefined) {
        window.clearTimeout(meta.holdTimer);
      }
    };
  }, []);

  const activateDrag = (tabId: string, pointerId: number, clientX: number) => {
    const meta = dragMetaRef.current;
    if (!meta || meta.tabId !== tabId || meta.active) return;
    meta.active = true;
    meta.didDrag = true;
    meta.offsetAnchorX = clientX;
    setDraggingTabId(tabId);
    setDragOffsetX(0);
    const el = tabElsRef.current.get(tabId);
    try {
      el?.setPointerCapture(pointerId);
    } catch {
      // ignore if capture unavailable
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(15);
    }
  };

  const handleTabPointerDown = (e: React.PointerEvent<HTMLDivElement>, tabId: string) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement).closest('button')) return;

    if (dragMetaRef.current?.holdTimer !== null && dragMetaRef.current?.holdTimer !== undefined) {
      window.clearTimeout(dragMetaRef.current.holdTimer);
    }

    const startX = e.clientX;
    const pointerId = e.pointerId;
    const pointerType = e.pointerType;
    const meta = {
      tabId,
      pointerId,
      pointerType,
      startX,
      offsetAnchorX: startX,
      active: false,
      didDrag: false,
      holdTimer: null as number | null,
    };
    dragMetaRef.current = meta;

    if (pointerType === 'touch' || pointerType === 'pen') {
      meta.holdTimer = window.setTimeout(() => {
        activateDrag(tabId, pointerId, meta.offsetAnchorX);
      }, 180);
    }
  };

  const handleTabPointerMove = (e: React.PointerEvent<HTMLDivElement>, tabId: string) => {
    const meta = dragMetaRef.current;
    if (!meta || meta.tabId !== tabId || meta.pointerId !== e.pointerId) return;

    const dxFromStart = e.clientX - meta.startX;

    if (!meta.active) {
      if (meta.pointerType === 'mouse') {
        if (Math.abs(dxFromStart) > 5) {
          activateDrag(tabId, e.pointerId, e.clientX);
        }
      } else {
        // Keep latest X for when hold timer triggers; cancel hold if user clearly scrolls
        meta.offsetAnchorX = e.clientX;
        if (Math.abs(dxFromStart) > 12 && meta.holdTimer !== null) {
          window.clearTimeout(meta.holdTimer);
          meta.holdTimer = null;
          dragMetaRef.current = null;
        }
      }
      return;
    }

    e.preventDefault();

    // Auto-scroll strip when dragging close to horizontal edges
    const strip = stripRef.current;
    if (strip) {
      const stripRect = strip.getBoundingClientRect();
      if (e.clientX < stripRect.left + 36) {
        strip.scrollLeft -= 10;
      } else if (e.clientX > stripRect.right - 36) {
        strip.scrollLeft += 10;
      }
    }

    const currentTabs = tabsRef.current;
    const fromIndex = currentTabs.findIndex((tb) => tb.id === tabId);
    if (fromIndex !== -1) {
      // Check swap right
      if (fromIndex < currentTabs.length - 1) {
        const nextId = currentTabs[fromIndex + 1].id;
        const nextEl = tabElsRef.current.get(nextId);
        if (nextEl) {
          const rect = nextEl.getBoundingClientRect();
          if (e.clientX > rect.left + rect.width * 0.5) {
            meta.offsetAnchorX += rect.width + 4;
            onReorderTabs(fromIndex, fromIndex + 1);
          }
        }
      }
      // Check swap left
      if (fromIndex > 0) {
        const prevId = currentTabs[fromIndex - 1].id;
        const prevEl = tabElsRef.current.get(prevId);
        if (prevEl) {
          const rect = prevEl.getBoundingClientRect();
          if (e.clientX < rect.left + rect.width * 0.5) {
            meta.offsetAnchorX -= rect.width + 4;
            onReorderTabs(fromIndex, fromIndex - 1);
          }
        }
      }
    }

    setDragOffsetX(e.clientX - meta.offsetAnchorX);
  };

  const endTabDrag = (e: React.PointerEvent<HTMLDivElement>, tabId: string) => {
    const meta = dragMetaRef.current;
    if (!meta || meta.tabId !== tabId) return;
    if (meta.holdTimer !== null) {
      window.clearTimeout(meta.holdTimer);
      meta.holdTimer = null;
    }
    if (meta.active) {
      const el = tabElsRef.current.get(tabId);
      try {
        el?.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    if (meta.didDrag) {
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 90);
    }
    dragMetaRef.current = null;
    setDraggingTabId(null);
    setDragOffsetX(0);
  };

  const canGoBack = activeTab.historyIndex > 0;
  const canGoForward = activeTab.historyIndex < activeTab.history.length - 1;
  const activeIsLoading = loadingTabIds.has(activeTab.id);
  const isBookmarked = Boolean(
    currentAddress && bookmarks.some((b) => b.url === currentAddress),
  );

  const handleSubmitOmnibox = (e: React.FormEvent) => {
    e.preventDefault();
    const resolved = resolveOmniboxInput(addressValue, isAuthenticated);
    onNavigateTab(resolved.kind, resolved.title);
  };

  const isBottom = navPosition === 'bottom';
  const menuActiveHighlight = desktopMode || pageZoom !== 100 || isBottom;

  const tabStripRow = (
    <div
      className={`flex gap-1 px-2 bg-slate-200/85 dark:bg-[#07060D] ${
        isBottom ? 'items-start pb-1.5 pt-1 border-t border-slate-200/70 dark:border-white/10' : 'items-end pt-1.5'
      }`}
    >
      {/* Left Tab Switcher Menu */}
      <div className={`relative pr-1 shrink-0 ${isBottom ? 'pt-1' : 'pb-1.5'}`} ref={switcherRef}>
        <button
          type="button"
          onClick={() => setShowTabSwitcher((s) => !s)}
          aria-label="Open tabs menu"
          className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-300/60 dark:hover:bg-white/10 transition-colors"
        >
          <ChevronDown className={`w-4 h-4 transition-transform ${isBottom ? 'rotate-180' : ''}`} />
        </button>

        {showTabSwitcher && (
          <div
            className={`absolute left-0 w-64 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#141222] shadow-2xl p-1.5 z-50 ${
              isBottom ? 'bottom-9' : 'top-9'
            }`}
          >
            <div className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>Open tabs ({tabs.length})</span>
              <button
                type="button"
                onClick={() => {
                  onNewTab({ type: 'newtab' }, 'New tab');
                  setShowTabSwitcher(false);
                }}
                className="text-violet-600 dark:text-violet-300 hover:underline"
              >
                + New tab
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto space-y-0.5">
              {tabs.map((tb) => (
                <div
                  key={tb.id}
                  className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs cursor-pointer ${
                    tb.id === activeTab.id
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5'
                  }`}
                  onClick={() => {
                    onSelectTab(tb.id);
                    setShowTabSwitcher(false);
                  }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {loadingTabIds.has(tb.id) ? (
                      <Loader2 className="w-3.5 h-3.5 text-violet-400 animate-spin shrink-0" />
                    ) : (
                      <TabIcon kind={tb.kind} />
                    )}
                    <span className="truncate">{tb.title}</span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(tb.id);
                    }}
                    aria-label={`Close ${tb.title}`}
                    className="p-0.5 rounded hover:bg-black/15 dark:hover:bg-white/15 shrink-0"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Side-by-Side Horizontal Tabs (Press-and-hold / drag to reorder) */}
      <div
        ref={stripRef}
        className={`flex-1 flex gap-1 overflow-x-auto no-scrollbar min-w-0 ${
          isBottom ? 'items-start' : 'items-end'
        }`}
      >
        {tabs.map((tb) => {
          const isActive = tb.id === activeTab.id;
          const isLoading = loadingTabIds.has(tb.id);
          const isDragging = draggingTabId === tb.id;
          return (
            <div
              key={tb.id}
              ref={(el) => {
                if (el) {
                  tabElsRef.current.set(tb.id, el);
                } else {
                  tabElsRef.current.delete(tb.id);
                }
              }}
              onPointerDown={(e) => handleTabPointerDown(e, tb.id)}
              onPointerMove={(e) => handleTabPointerMove(e, tb.id)}
              onPointerUp={(e) => endTabDrag(e, tb.id)}
              onPointerCancel={(e) => endTabDrag(e, tb.id)}
              onContextMenu={(e) => {
                if (draggingTabId) e.preventDefault();
              }}
              onClick={() => {
                if (suppressClickRef.current) return;
                onSelectTab(tb.id);
              }}
              role="tab"
              aria-selected={isActive}
              title={
                language === 'bn'
                  ? 'চেপে ধরে ডান-বাম সরান'
                  : 'Press & drag left or right to reorder'
              }
              style={
                isDragging
                  ? { transform: `translate3d(${dragOffsetX}px, 0, 0) scale(1.03)` }
                  : undefined
              }
              className={`group relative flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing shrink-0 ${
                compactTabs
                  ? 'min-w-[100px] max-w-[160px] h-7 px-2'
                  : 'min-w-[132px] max-w-[210px] h-9 px-3'
              } ${
                isBottom ? 'rounded-b-xl' : 'rounded-t-xl'
              } ${
                isDragging
                  ? `z-30 touch-none bg-white dark:bg-[#221F35] text-slate-900 dark:text-white border-violet-500 shadow-xl ring-1 ring-violet-500/40 ${
                      isBottom ? 'border-b border-x' : 'border-t border-x'
                    }`
                  : isActive
                    ? `bg-slate-100 dark:bg-[#171525] text-slate-900 dark:text-white border-slate-200 dark:border-white/10 transition-colors ${
                        isBottom ? 'border-b border-x' : 'border-t border-x'
                      }`
                    : 'bg-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-300/50 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-slate-200 transition-colors'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0 flex-1 pointer-events-none">
                {isLoading ? (
                  <Loader2 className="w-3.5 h-3.5 text-violet-500 dark:text-cyan-400 animate-spin shrink-0" />
                ) : (
                  <TabIcon kind={tb.kind} />
                )}
                <span className="text-xs font-medium truncate">{tb.title}</span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(tb.id);
                }}
                aria-label={`Close ${tb.title}`}
                className={`p-1 rounded-md transition-colors shrink-0 ${
                  isActive
                    ? 'text-slate-500 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/15'
                    : 'opacity-70 group-hover:opacity-100 hover:bg-slate-300/60 dark:hover:bg-white/10'
                }`}
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}

        {/* Inline New Tab (+) Button */}
        <button
          type="button"
          onClick={() => onNewTab({ type: 'newtab' }, 'New tab')}
          aria-label="New tab"
          title="New tab"
          className={`ml-0.5 w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-300/60 dark:hover:bg-white/10 transition-colors shrink-0 ${
            isBottom ? 'mt-1' : 'mb-1'
          }`}
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  const omniboxRow = (
    <div className="px-2.5 sm:px-3.5 py-2 flex items-center gap-1.5 sm:gap-2 bg-slate-100 dark:bg-[#171525]">
      {/* Navigation Controls */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={onBack}
          disabled={!canGoBack}
          aria-label="Back"
          className="w-8 h-8 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-30 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onForward}
          disabled={!canGoForward}
          aria-label="Forward"
          className="w-8 h-8 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-30 transition-colors"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onReload}
          aria-label="Reload"
          className="w-8 h-8 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors"
        >
          <RotateCw
            className={`w-3.5 h-3.5 ${activeIsLoading ? 'animate-spin text-violet-500' : ''}`}
          />
        </button>
      </div>

      {/* Omnibox Input */}
      <form onSubmit={handleSubmitOmnibox} className="flex-1 min-w-0">
        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 pointer-events-none" />
          <input
            type="text"
            value={addressValue}
            onChange={(e) => setAddressValue(e.target.value)}
            placeholder={
              language === 'bn'
                ? 'Google-এ খুঁজুন অথবা URL লিখুন (যেমন r2y2.com/login)...'
                : 'Search Google or type URL (e.g. r2y2.com/login)...'
            }
            className="w-full h-9 pl-9 pr-9 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D0C18] text-xs sm:text-[13px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
          />
          {currentAddress && (
            <button
              type="button"
              onClick={() => onToggleBookmark(activeTab.title, currentAddress)}
              aria-label="Bookmark this page"
              title={isBookmarked ? 'Remove bookmark' : 'Bookmark tab'}
              className="absolute right-2.5 p-1 rounded-full text-slate-400 hover:text-violet-500"
            >
              <Bookmark
                className={`w-3.5 h-3.5 ${
                  isBookmarked ? 'fill-violet-500 text-violet-500' : ''
                }`}
              />
            </button>
          )}
        </div>
      </form>

      {/* Quick Find, Language, Theme & 3-Dot Options Menu */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        {showFindButton && (
          <button
            type="button"
            onClick={onToggleFind}
            title={
              language === 'bn'
                ? 'Find in Page / Auto Hint (Ctrl+F)'
                : 'Find in Page / Auto Hint (Ctrl+F)'
            }
            aria-label="Find in Page"
            className={`h-8 px-2.5 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              findOpen
                ? 'border-yellow-400 bg-yellow-400 text-slate-950'
                : 'border-yellow-400/50 bg-yellow-400/10 text-yellow-700 dark:text-yellow-300 hover:bg-yellow-400/20'
            }`}
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {language === 'bn' ? 'Auto Hint' : 'Find / Hint'}
            </span>
          </button>
        )}
        <button
          type="button"
          onClick={onToggleLanguage}
          title={t.langLabel}
          className="h-8 px-2.5 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D0C18] text-[11px] font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <Languages className="w-3.5 h-3.5 text-violet-500" />
          <span className="hidden sm:inline">{t.langLabel}</span>
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={t.toggleTheme}
          className="w-8 h-8 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D0C18] flex items-center justify-center text-slate-700 dark:text-slate-200"
        >
          {theme === 'dark' ? (
            <Sun className="w-3.5 h-3.5 text-amber-400" />
          ) : (
            <Moon className="w-3.5 h-3.5 text-violet-600" />
          )}
        </button>

        {/* 3-Dot Browser Options Menu (matching user screenshot) */}
        <div className="relative" ref={moreMenuRef}>
          <button
            type="button"
            onClick={() => setShowMoreMenu((o) => !o)}
            aria-label={language === 'bn' ? 'আরও অপশন' : 'More browser options'}
            title={language === 'bn' ? 'মেনু অপশন' : 'Browser options'}
            className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors ${
              showMoreMenu || menuActiveHighlight
                ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
                : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D0C18] text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/10'
            }`}
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {showMoreMenu && (
            <div
              data-r2y2-ignore-find="true"
              className={`absolute right-0 w-72 rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#242426] text-slate-900 dark:text-white shadow-2xl overflow-hidden z-50 divide-y divide-slate-200/80 dark:divide-white/10 ${
                isBottom ? 'bottom-full mb-2.5' : 'top-full mt-2.5'
              }`}
            >
              {/* Option 0: Continue with Google / Signed-in Account */}
              {!isAuthenticated ? (
                <div className="p-3">
                  <button
                    type="button"
                    disabled={googleBusy}
                    onClick={async () => {
                      setGoogleError(null);
                      setGoogleBusy(true);
                      try {
                        await onContinueWithGoogle();
                        setShowMoreMenu(false);
                      } catch (err: unknown) {
                        const code =
                          typeof err === 'object' && err !== null && 'code' in err
                            ? String((err as { code?: unknown }).code)
                            : '';
                        if (
                          code === 'auth/popup-closed-by-user' ||
                          code === 'auth/cancelled-popup-request'
                        ) {
                          return;
                        }
                        if (code === 'auth/popup-blocked') {
                          setGoogleError(
                            language === 'bn'
                              ? 'ব্রাউজার পপআপ ব্লক করেছে। পপআপ অনুমতি দিয়ে আবার চেষ্টা করুন।'
                              : 'Popup was blocked. Please allow popups and try again.',
                          );
                        } else {
                          const msg =
                            err instanceof Error ? err.message : '';
                          setGoogleError(
                            msg ||
                              (language === 'bn'
                                ? 'Google সাইন-ইন ব্যর্থ হয়েছে। আবার চেষ্টা করুন।'
                                : 'Google sign-in failed. Please try again.'),
                          );
                        }
                      } finally {
                        setGoogleBusy(false);
                      }
                    }}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 text-[14px] font-semibold text-slate-900 dark:text-white disabled:opacity-60"
                  >
                    {googleBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-500 shrink-0" />
                    ) : (
                      <svg
                        className="w-4 h-4 shrink-0"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        />
                      </svg>
                    )}
                    <span>
                      {googleBusy
                        ? language === 'bn'
                          ? 'সংযোগ হচ্ছে...'
                          : 'Signing in...'
                        : 'Continue with Google'}
                    </span>
                  </button>
                  {googleError && (
                    <p className="mt-2 px-1 text-[11px] leading-snug text-rose-600 dark:text-rose-400">
                      {googleError}
                    </p>
                  )}
                </div>
              ) : (
                <div className="px-3.5 py-3 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {userPhotoURL ? (
                      <img
                        src={userPhotoURL}
                        alt={userName || 'Google user'}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-white/15 shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 flex items-center justify-center text-xs font-bold shrink-0">
                        {(userName || userEmail || 'U').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold truncate">
                        {userName || (language === 'bn' ? 'R2Y2 মেম্বার' : 'R2Y2 Member')}
                      </div>
                      {userEmail && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {userEmail}
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={googleBusy}
                    onClick={async () => {
                      setGoogleBusy(true);
                      try {
                        await onSignOut();
                        setShowMoreMenu(false);
                      } finally {
                        setGoogleBusy(false);
                      }
                    }}
                    title={language === 'bn' ? 'সাইন আউট' : 'Sign out'}
                    aria-label={language === 'bn' ? 'সাইন আউট' : 'Sign out'}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 hover:bg-rose-500/10 hover:border-rose-500/40 hover:text-rose-600 dark:hover:text-rose-300 text-slate-600 dark:text-slate-300 text-[11px] font-semibold flex items-center gap-1 shrink-0 transition-colors disabled:opacity-50"
                  >
                    {googleBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <LogOut className="w-3.5 h-3.5" />
                    )}
                    <span>{language === 'bn' ? 'লগআউট' : 'Sign out'}</span>
                  </button>
                </div>
              )}

              {/* Option 0.5: Install Mobile App (PWA) */}
              <PWAInstallButton
                language={language}
                variant="menu"
                onAction={() => setShowMoreMenu(false)}
              />

              {/* Option 1: Navigation tab and down */}
              <div
                onClick={onToggleNavPosition}
                role="switch"
                aria-checked={isBottom}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onToggleNavPosition();
                  }
                }}
                className="px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
              >
                <span className="text-[14px] font-semibold">
                  {language === 'bn' ? 'Navigation নিচে/উপরে' : 'Navigation tab and down'}
                </span>
                <span
                  className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                    isBottom ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-500/70'
                  }`}
                >
                  <span
                    className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      isBottom ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </span>
              </div>

              {/* Option 2: Notepad */}
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(false);
                  onOpenNotepad();
                }}
                className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
              >
                <NotebookPen className="w-5 h-5 text-violet-500 dark:text-violet-300 shrink-0" />
                <span className="text-[16px] font-bold tracking-tight">
                  {language === 'bn' ? 'নোটপ্যাড' : 'Notepad'}
                </span>
              </button>

              {/* Option 2.5: 30 Themes & Customize Studio */}
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(false);
                  onOpenThemes();
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Palette className="w-5 h-5 text-fuchsia-500 dark:text-cyan-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[14px] font-bold leading-tight truncate">
                      {language === 'bn' ? '৩০টি থিম ও কাস্টমাইজ' : 'Themes & Customize (30)'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {activeThemeLabel}
                    </div>
                  </div>
                </div>
                <span className="w-5 h-5 rounded-full r2y2-theme-progress border border-white/40 shrink-0" />
              </button>

              {/* Option 3: Desktop / PC */}
              <div
                onClick={onToggleDesktopMode}
                role="switch"
                aria-checked={desktopMode}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onToggleDesktopMode();
                  }
                }}
                className="px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Monitor className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" />
                  <span className="text-[14px] font-semibold">Desktop / PC</span>
                </div>
                <span
                  className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                    desktopMode ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-500/70'
                  }`}
                >
                  <span
                    className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      desktopMode ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </span>
              </div>

              {/* Option 4: Zoom stepper */}
              <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ZoomIn className="w-4 h-4 text-cyan-500 dark:text-cyan-400 shrink-0" />
                  <span className="text-[14px] font-semibold">Zoom</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onChangeZoom(Math.max(50, pageZoom - 10))}
                    disabled={pageZoom <= 50}
                    aria-label="Zoom out"
                    className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-35 transition-colors"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeZoom(100)}
                    title={language === 'bn' ? '১০০% রিসেট করুন' : 'Reset zoom to 100%'}
                    className="min-w-[46px] text-center text-sm font-semibold tabular-nums hover:text-violet-500 dark:hover:text-violet-300"
                  >
                    {pageZoom}%
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeZoom(Math.min(200, pageZoom + 10))}
                    disabled={pageZoom >= 200}
                    aria-label="Zoom in"
                    className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-35 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const progressBar = (
    <div className="relative h-[2.5px] w-full bg-transparent overflow-hidden">
      <div
        style={{ width: `${Math.min(100, Math.max(0, activeProgress))}%` }}
        className={`h-full r2y2-theme-progress transition-all duration-200 ease-out ${
          activeProgress > 0 ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );

  const offlineBanner = !isOnline ? (
    <div className="px-3.5 py-1.5 bg-amber-500/15 border-t border-amber-500/30 text-amber-800 dark:text-amber-200 text-[11px] font-medium flex items-center gap-2">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {language === 'bn'
          ? 'ইন্টারনেট সংযোগ বিচ্ছিন্ন (Offline)। সংযোগ ফিরে এলে রিলোড করুন।'
          : 'You are offline. Reconnect to load live web pages.'}
      </span>
    </div>
  ) : null;

  const bookmarksRow = (
    <div className="px-3.5 py-1.5 flex items-center gap-3 overflow-x-auto no-scrollbar border-t border-slate-200/70 dark:border-white/5 bg-slate-100/90 dark:bg-[#141222] text-[11px] text-slate-600 dark:text-slate-400">
      <button
        type="button"
        onClick={() => onNewTab({ type: 'web', url: R2Y2_LOGIN_URL }, 'r2y2.com/login')}
        className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
      >
        <ExternalLink className="w-3 h-3 text-violet-500" />
        <span>r2y2.com/login</span>
      </button>

      <button
        type="button"
        onClick={() => onNewTab({ type: 'hint-finder' }, 'Hint Finder')}
        className="inline-flex items-center gap-1.5 text-yellow-700 dark:text-yellow-300 font-medium hover:underline whitespace-nowrap shrink-0"
      >
        <Lightbulb className="w-3 h-3 text-yellow-500" />
        <span>{language === 'bn' ? 'Auto Hint ফাইন্ডার' : 'Hint Finder'}</span>
      </button>

      {isAuthenticated && (
        <>
          <button
            type="button"
            onClick={() => onNewTab({ type: 'workspace', section: 'today' }, 'R2Y2 · Today')}
            className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => onNewTab({ type: 'workspace', section: 'sites' }, 'My Sites')}
            className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
          >
            My Sites
          </button>
          <button
            type="button"
            onClick={() => onNewTab({ type: 'workspace', section: 'office' }, 'Office')}
            className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
          >
            Office
          </button>
          <button
            type="button"
            onClick={() => onNewTab({ type: 'workspace', section: 'ai' }, 'AI Partner')}
            className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
          >
            AI Partner
          </button>
          <button
            type="button"
            onClick={() => onNewTab({ type: 'workspace', section: 'software' }, 'All Software')}
            className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
          >
            All Software
          </button>
        </>
      )}

      {bookmarks.map((bm) => (
        <button
          key={bm.id}
          type="button"
          onClick={() => {
            const res = resolveOmniboxInput(bm.url, isAuthenticated);
            onNewTab(res.kind, bm.title);
          }}
          className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
        >
          <Bookmark className="w-3 h-3 text-violet-400" />
          <span>{bm.title}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div
      className={`select-none bg-slate-100 dark:bg-[#0D0B16] z-40 ${
        isBottom
          ? 'fixed bottom-0 left-0 right-0 border-t border-slate-200 dark:border-white/10 shadow-[0_-10px_28px_rgba(0,0,0,0.28)]'
          : 'sticky top-0 border-b border-slate-200 dark:border-white/10'
      }`}
    >
      {isBottom ? (
        <>
          {progressBar}
          {offlineBanner}
          {tabStripRow}
          {omniboxRow}
        </>
      ) : (
        <>
          {tabStripRow}
          {omniboxRow}
          {progressBar}
          {offlineBanner}
          {showBookmarks && bookmarksRow}
        </>
      )}
    </div>
  );
};

interface NewTabViewProps {
  language: Language;
  isAuthenticated: boolean;
  sites: SiteItem[];
  bookmarks: BookmarkItem[];
  onNavigate: (kind: TabKind, title?: string) => void;
  onNewTab: (kind: TabKind, title?: string) => void;
  wallpaper?: WallpaperStyle;
  customAppName?: string;
}

export const NewTabView: React.FC<NewTabViewProps> = ({
  language,
  isAuthenticated,
  sites,
  bookmarks,
  onNavigate,
  onNewTab,
  wallpaper = 'mesh',
  customAppName = 'R2Y2',
}) => {
  const [query, setQuery] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    const res = resolveOmniboxInput(query, isAuthenticated);
    onNavigate(res.kind, res.title);
  };

  const quickTiles: { title: string; subtitle: string; kind: TabKind; icon: React.ReactNode }[] = [
    ...(isAuthenticated
      ? [
          {
            title: language === 'bn' ? 'আজকের কাজ' : 'Today',
            subtitle: 'Daily steps & timer',
            kind: { type: 'workspace', section: 'today' } as TabKind,
            icon: <Sparkles className="w-4 h-4 text-violet-500" />,
          },
          {
            title: language === 'bn' ? 'আমার সাইট' : 'My Sites',
            subtitle: 'Site builder & preview',
            kind: { type: 'workspace', section: 'sites' } as TabKind,
            icon: <Globe className="w-4 h-4 text-indigo-500" />,
          },
          {
            title: language === 'bn' ? 'অফিস' : 'Office',
            subtitle: 'Docs & ledger',
            kind: { type: 'workspace', section: 'office' } as TabKind,
            icon: <FileText className="w-4 h-4 text-emerald-500" />,
          },
          {
            title: 'AI Partner',
            subtitle: 'Streaming assistant',
            kind: { type: 'workspace', section: 'ai' } as TabKind,
            icon: <Sparkles className="w-4 h-4 text-fuchsia-500" />,
          },
          {
            title: language === 'bn' ? 'সব সফটওয়্যার' : 'All Software',
            subtitle: 'QR, Image, JSON, Vault',
            kind: { type: 'workspace', section: 'software' } as TabKind,
            icon: <Wrench className="w-4 h-4 text-cyan-500" />,
          },
        ]
      : [
          {
            title: 'R2Y2 · Sign in',
            subtitle: 'Workspace login',
            kind: { type: 'auth' } as TabKind,
            icon: <Sparkles className="w-4 h-4 text-violet-500" />,
          },
        ]),
    {
      title: language === 'bn' ? 'Auto Hint ফাইন্ডার' : 'Hint Finder',
      subtitle: 'Auto copy & yellow underline',
      kind: { type: 'hint-finder' } as TabKind,
      icon: <Lightbulb className="w-4 h-4 text-yellow-500" />,
    },
    {
      title: 'r2y2.com/login',
      subtitle: 'Official web portal',
      kind: { type: 'web', url: R2Y2_LOGIN_URL },
      icon: <ExternalLink className="w-4 h-4 text-violet-500" />,
    },
  ];

  const wallpaperClass =
    wallpaper === 'mesh'
      ? 'r2y2-wallpaper-mesh'
      : wallpaper === 'dots'
        ? 'r2y2-wallpaper-dots'
        : wallpaper === 'grid'
          ? 'r2y2-wallpaper-grid'
          : wallpaper === 'aurora'
            ? 'r2y2-wallpaper-aurora'
            : '';

  return (
    <div
      className={`min-h-[calc(100vh-124px)] bg-slate-50 dark:bg-[#111018] ${wallpaperClass} flex flex-col items-center justify-center px-5 py-12`}
    >
      <div className="w-full max-w-2xl space-y-8">
        {customAppName && customAppName.trim() !== 'R2Y2' && (
          <div className="text-center font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {customAppName}
          </div>
        )}
        {/* Centered Search Bar matching screenshot */}
        <form onSubmit={handleSearch}>
          <div className="relative flex items-center">
            <Search className="w-5 h-5 text-violet-500 absolute left-5 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                language === 'bn'
                  ? 'Google-এ খুঁজুন অথবা যেকোনো ওয়েবসাইট URL লিখুন...'
                  : 'Search Google or type a URL...'
              }
              className="w-full h-14 pl-14 pr-24 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#201E2B] text-sm sm:text-base text-slate-900 dark:text-white placeholder:text-slate-400 shadow-lg focus:outline-none focus:ring-2 focus:ring-violet-500/50"
            />
            <button
              type="submit"
              className="absolute right-2 px-4 py-2 rounded-full bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors"
            >
              Go
            </button>
          </div>
        </form>

        {/* Quick Launch Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {quickTiles.map((tile) => (
            <button
              key={tile.title}
              type="button"
              onClick={() => onNavigate(tile.kind, tile.title)}
              className="text-left rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#191724] p-4 hover:border-violet-500/50 transition-colors space-y-1.5"
            >
              <div className="flex items-center justify-between">
                {tile.icon}
                <span
                  onClick={(e) => {
                    e.stopPropagation();
                    onNewTab(tile.kind, tile.title);
                  }}
                  title="Open in new tab"
                  className="text-[10px] text-slate-400 hover:text-violet-400"
                >
                  + tab
                </span>
              </div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {tile.title}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {tile.subtitle}
              </div>
            </button>
          ))}
        </div>

        {/* User's Sites + Bookmarks */}
        {(sites.length > 0 || bookmarks.length > 0) && (
          <div className="space-y-2.5 pt-2">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {language === 'bn' ? 'আপনার সাইট ও বুকমার্ক' : 'Your Sites & Bookmarks'}
            </div>
            <div className="flex flex-wrap gap-2">
              {sites.map((site) => (
                <button
                  key={site.id}
                  type="button"
                  onClick={() => onNavigate({ type: 'site-preview', siteId: site.id }, site.name)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#191724] text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-violet-500/40"
                >
                  <Globe className="w-3.5 h-3.5 text-violet-500" />
                  <span>{site.name}</span>
                </button>
              ))}
              {bookmarks.map((bm) => (
                <button
                  key={bm.id}
                  type="button"
                  onClick={() => {
                    const res = resolveOmniboxInput(bm.url, isAuthenticated);
                    onNavigate(res.kind, bm.title);
                  }}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#191724] text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-violet-500/40"
                >
                  <Bookmark className="w-3.5 h-3.5 text-violet-400" />
                  <span>{bm.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface WebTabViewProps {
  url?: string;
  searchQuery?: string;
  reloadNonce: number;
  language: Language;
  isOnline: boolean;
  onLoadingStart: () => void;
  onLoadingDone: () => void;
  onTitleResolved?: (title: string) => void;
}

interface WebMetaState {
  status: 'loading' | 'ready' | 'blocked' | 'offline' | 'error';
  title?: string;
  finalUrl?: string;
  httpStatus?: number;
  embedAllowed?: boolean;
  error?: string;
}

export const WebTabView: React.FC<WebTabViewProps> = ({
  url,
  searchQuery,
  reloadNonce,
  language,
  isOnline,
  onLoadingStart,
  onLoadingDone,
  onTitleResolved,
}) => {
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [forceEmbed, setForceEmbed] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const [meta, setMeta] = useState<WebMetaState>({ status: 'loading' });

  const targetUrl =
    url || `https://www.google.com/search?q=${encodeURIComponent(searchQuery || '')}`;

  const onLoadingStartRef = useRef(onLoadingStart);
  const onLoadingDoneRef = useRef(onLoadingDone);
  const onTitleResolvedRef = useRef(onTitleResolved);
  useEffect(() => {
    onLoadingStartRef.current = onLoadingStart;
    onLoadingDoneRef.current = onLoadingDone;
    onTitleResolvedRef.current = onTitleResolved;
  }, [onLoadingStart, onLoadingDone, onTitleResolved]);

  // Handle search page loading animation & reset
  useEffect(() => {
    if (!searchQuery) return;
    if (!isOnline) {
      onLoadingDoneRef.current();
      return;
    }
    onLoadingStartRef.current();
    const timer = window.setTimeout(() => {
      onLoadingDoneRef.current();
    }, 360);
    return () => window.clearTimeout(timer);
  }, [searchQuery, reloadNonce, isOnline, retryTick]);

  // Check live reachability, fetch real <title>, and inspect X-Frame-Options/CSP via /api/web/meta
  useEffect(() => {
    if (searchQuery || !url) return;
    setIframeLoaded(false);
    setForceEmbed(false);
    setAiAnswer(null);
    setAiError(null);

    if (!isOnline) {
      setMeta({ status: 'offline' });
      onLoadingDoneRef.current();
      return;
    }

    let cancelled = false;
    setMeta({ status: 'loading' });
    onLoadingStartRef.current();

    const safetyTimer = window.setTimeout(() => {
      if (!cancelled) onLoadingDoneRef.current();
    }, 7500);

    (async () => {
      try {
        const resp = await fetch(`/api/web/meta?url=${encodeURIComponent(url)}`);
        const data = await resp.json().catch(() => ({}));
        if (cancelled) return;

        if (data?.title && typeof data.title === 'string') {
          onTitleResolvedRef.current?.(data.title);
        }

        if (!resp.ok || !data?.ok) {
          setMeta({
            status: 'error',
            error: data?.error || (language === 'bn' ? 'সাইটটি লোড করা যায়নি।' : 'Unable to reach site.'),
          });
          onLoadingDoneRef.current();
          return;
        }

        if (data.embedAllowed === false) {
          setMeta({
            status: 'blocked',
            title: data.title,
            finalUrl: data.finalUrl || url,
            httpStatus: data.status,
            embedAllowed: false,
          });
          onLoadingDoneRef.current();
        } else {
          setMeta({
            status: 'ready',
            title: data.title,
            finalUrl: data.finalUrl || url,
            httpStatus: data.status,
            embedAllowed: true,
          });
        }
      } catch (err) {
        if (cancelled) return;
        setMeta({
          status: 'error',
          error: err instanceof Error ? err.message : 'Network request failed.',
        });
        onLoadingDoneRef.current();
      }
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(safetyTimer);
    };
  }, [url, searchQuery, reloadNonce, isOnline, retryTick, language]);

  const handleAiBrief = async (promptText: string) => {
    if (!promptText || aiLoading) return;
    setAiLoading(true);
    setAiError(null);
    setAiAnswer('');
    try {
      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', text: promptText }],
          mode: 'partner',
          language,
        }),
      });
      if (!resp.ok) throw new Error('AI request failed');
      const reader = resp.body?.getReader();
      if (!reader) return;
      const decoder = new TextDecoder();
      let buf = '';
      let acc = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const parts = buf.split('\n\n');
        buf = parts.pop() ?? '';
        for (const p of parts) {
          if (!p.startsWith('data: ')) continue;
          const payload = JSON.parse(p.slice(6));
          if (payload.text) {
            acc += payload.text;
            setAiAnswer(acc);
          }
        }
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to fetch AI answer');
    } finally {
      setAiLoading(false);
    }
  };

  if (!isOnline) {
    return (
      <div className="min-h-[calc(100vh-124px)] bg-slate-50 dark:bg-[#0B0A12] flex items-center justify-center px-5 py-12">
        <div className="max-w-md w-full rounded-2xl border border-amber-300 dark:border-amber-500/30 bg-white dark:bg-[#141222] p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center mx-auto">
            <WifiOff className="w-6 h-6" />
          </div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            {language === 'bn' ? 'ইন্টারনেট সংযোগ নেই' : 'No internet connection'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 break-all">
            {targetUrl}
          </p>
          <button
            type="button"
            onClick={() => setRetryTick((n) => n + 1)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>{language === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry'}</span>
          </button>
        </div>
      </div>
    );
  }

  if (searchQuery) {
    return (
      <div className="min-h-[calc(100vh-124px)] bg-slate-50 dark:bg-[#0B0A12] px-5 sm:px-8 py-8">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141222] p-6 space-y-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {language === 'bn' ? 'সার্চ কোয়েরি' : 'Search query'}
            </div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {searchQuery}
            </h2>
            <div className="flex flex-wrap gap-3">
              <a
                href={targetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold"
              >
                <span>{language === 'bn' ? 'Google-এ খুলুন' : 'Open Google Search'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => void handleAiBrief(searchQuery)}
                disabled={aiLoading}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-violet-500/40"
              >
                <Sparkles className="w-3.5 h-3.5 text-violet-500" />
                <span>{aiLoading ? 'Thinking...' : 'Get instant R2Y2 AI Answer'}</span>
              </button>
            </div>
          </div>

          {aiError && (
            <div className="rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-200">
              {aiError}
            </div>
          )}

          {aiAnswer !== null && (
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141222] p-6 text-sm leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-wrap">
              {aiAnswer || '...'}
            </div>
          )}
        </div>
      </div>
    );
  }

  const displayUrl = meta.finalUrl || targetUrl;
  const shouldShowFallback = (meta.status === 'blocked' || meta.status === 'error') && !forceEmbed;

  return (
    <div className="relative flex flex-col h-[calc(100vh-124px)] bg-slate-50 dark:bg-[#0B0A12]">
      <div className="px-4 py-2 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#141222] flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          {(meta.status === 'loading' || (meta.status === 'ready' && !iframeLoaded)) && (
            <Loader2 className="w-3.5 h-3.5 text-violet-500 animate-spin shrink-0" />
          )}
          <span className="text-slate-500 dark:text-slate-400 truncate font-mono">
            {displayUrl}
          </span>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setRetryTick((n) => n + 1)}
            className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-300 hover:text-violet-500"
            title="Reload page"
          >
            <RotateCw className="w-3 h-3" />
          </button>
          <a
            href={displayUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-medium text-violet-600 dark:text-violet-300 hover:underline whitespace-nowrap"
          >
            <span>{language === 'bn' ? 'বাইরের উইন্ডোতে খুলুন' : 'Open externally'}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {shouldShowFallback ? (
        <div className="flex-1 overflow-y-auto px-5 py-10">
          <div className="max-w-xl mx-auto space-y-5">
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141222] p-6 sm:p-7 space-y-4">
              <div className="flex items-center gap-2 text-xs font-medium text-violet-600 dark:text-violet-300">
                <Globe className="w-4 h-4" />
                <span>
                  {meta.status === 'blocked'
                    ? language === 'bn'
                      ? 'লাইভ সাইট সক্রিয় (ইন-অ্যাপ এমবেড ব্লক করা)'
                      : 'Live site reachable (embedding blocked by site policy)'
                    : language === 'bn'
                      ? 'পেজ লোড করতে সমস্যা হয়েছে'
                      : 'Could not verify embedded page'}
                </span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white break-words">
                {meta.title || displayUrl}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 break-all font-mono">
                {meta.error || displayUrl}
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <a
                  href={displayUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold"
                >
                  <span>{language === 'bn' ? 'লাইভ সাইট খুলুন' : 'Open live site'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setForceEmbed(true);
                    setIframeLoaded(false);
                    onLoadingStartRef.current();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-violet-500/40"
                >
                  <span>{language === 'bn' ? 'ভিতরেই খোলার চেষ্টা করুন' : 'Try embedded view'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleAiBrief(
                      `Give a quick helpful overview of what the website "${meta.title || displayUrl}" (${displayUrl}) is and how to use it safely.`,
                    )
                  }
                  disabled={aiLoading}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-violet-500/40"
                >
                  <Sparkles className="w-3.5 h-3.5 text-violet-500" />
                  <span>{aiLoading ? 'Loading...' : language === 'bn' ? 'AI সারাংশ' : 'AI Summary'}</span>
                </button>
              </div>
            </div>

            {aiError && (
              <div className="rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-200">
                {aiError}
              </div>
            )}

            {aiAnswer !== null && (
              <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141222] p-6 text-sm leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-wrap">
                {aiAnswer || '...'}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="relative flex-1 bg-white">
          {(meta.status === 'loading' || !iframeLoaded) && (
            <div className="absolute inset-0 z-10 bg-slate-50/90 dark:bg-[#0D0B16]/90 backdrop-blur-[2px] flex flex-col items-center justify-center gap-3 px-4 text-center">
              <Loader2 className="w-7 h-7 text-violet-500 animate-spin" />
              <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {language === 'bn' ? 'পেজ লোড হচ্ছে...' : 'Loading live page...'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate max-w-md">
                {displayUrl}
              </div>
            </div>
          )}
          <iframe
            key={`${displayUrl}-${reloadNonce}-${retryTick}-${forceEmbed ? 'embed' : 'auto'}`}
            src={displayUrl}
            title={meta.title || displayUrl}
            referrerPolicy="no-referrer"
            onLoad={() => {
              setIframeLoaded(true);
              onLoadingDoneRef.current();
            }}
            className="w-full h-full border-0 bg-white"
          />
        </div>
      )}
    </div>
  );
};
