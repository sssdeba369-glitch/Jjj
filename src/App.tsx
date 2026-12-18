import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, updateProfile, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  CalendarCheck,
  ExternalLink,
  FileText,
  Globe,
  LogOut,
  Menu,
  Plus,
  Settings,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {
  auth,
  clampString,
  createSafeId,
  db,
  handleFirestoreError,
  OperationType,
  resendVerificationEmail,
  sanitizeSlug,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
import {
  AiThread,
  BookmarkItem,
  BrowserTab,
  Language,
  LedgerEntry,
  OfficeDoc,
  ShortLink,
  SiteItem,
  TabKind,
  TaskItem,
  ThemeMode,
  WorkspaceTab,
} from './types/workspace';
import { copy, R2Y2_LOGIN_URL } from './lib/i18n';
import { ErrorBoundary } from './components/ErrorBoundary';
import { R2Y2Logo } from './components/R2Y2Logo';
import { AuthScreen } from './components/AuthScreen';
import { TodayView } from './components/TodayView';
import { SitesView } from './components/SitesView';
import { OfficeView } from './components/OfficeView';
import { AiPartnerView } from './components/AiPartnerView';
import { SoftwareHubView } from './components/SoftwareHubView';
import { PortalView } from './components/PortalView';
import { BrowserChrome, NewTabView, WebTabView } from './components/BrowserChrome';
import { FindInPageBar } from './components/FindInPageBar';
import { HintFinderView } from './components/HintFinderView';
import { NotepadDrawer } from './components/NotepadDrawer';
import { ThemeCustomizerModal } from './components/ThemeCustomizerModal';
import {
  AppCustomization,
  applyCustomizationToDocument,
  CUSTOMIZATION_STORAGE_KEY,
  getThemePresetById,
  loadCustomization,
} from './lib/themes';
import {
  applyFindHighlights,
  clearFindHighlights,
  detectHintFromDom,
  focusFindMark,
  safeCopyText,
} from './lib/hintFinder';

const TABS_STORAGE_KEY = 'r2y2_browser_tabs_v1';
const BOOKMARKS_STORAGE_KEY = 'r2y2_browser_bookmarks_v1';

function createTab(kind: TabKind, title: string): BrowserTab {
  return {
    id: createSafeId('tab'),
    title,
    kind,
    history: [kind],
    historyIndex: 0,
    reloadNonce: 0,
  };
}

function getWorkspaceLabel(section: WorkspaceTab, language: Language): string {
  const t = copy[language];
  switch (section) {
    case 'today':
      return `R2Y2 · ${t.navToday}`;
    case 'sites':
      return t.navSites;
    case 'office':
      return t.navOffice;
    case 'ai':
      return t.navAi;
    case 'software':
      return t.navSoftware;
    case 'portal':
      return t.navPortal;
  }
}

function R2Y2App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('r2y2_lang');
    return saved === 'bn' ? 'bn' : 'en';
  });
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('r2y2_theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  // Multi-tab desktop browser state
  const [tabs, setTabs] = useState<BrowserTab[]>(() => {
    try {
      const raw = localStorage.getItem(TABS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as BrowserTab[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [createTab({ type: 'auth' }, 'R2Y2 · Sign in')];
  });

  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0]?.id || '');

  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() => {
    try {
      const raw = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as BookmarkItem[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  // Firestore collections state
  const [sites, setSites] = useState<SiteItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [docs, setDocs] = useState<OfficeDoc[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [shortLinks, setShortLinks] = useState<ShortLink[]>([]);
  const [aiThreads, setAiThreads] = useState<AiThread[]>([]);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);

  // Find in Page & Auto Hint Finder state
  const contentRef = useRef<HTMLDivElement | null>(null);
  const marksRef = useRef<HTMLElement[]>([]);
  const lastAutoHintPhraseRef = useRef<string>('');
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [matchCount, setMatchCount] = useState(0);
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const [autoWatch, setAutoWatch] = useState(true);
  const [lastDetectedLabel, setLastDetectedLabel] = useState<string | null>(null);
  const [copiedToast, setCopiedToast] = useState(false);

  // Browser options menu states (navigation top/bottom, Notepad, Desktop/PC, Zoom)
  const [navPosition, setNavPosition] = useState<'top' | 'bottom'>(() =>
    localStorage.getItem('r2y2_nav_position') === 'bottom' ? 'bottom' : 'top',
  );
  const [desktopMode, setDesktopMode] = useState<boolean>(
    () => localStorage.getItem('r2y2_desktop_mode') === '1',
  );
  const [pageZoom, setPageZoom] = useState<number>(() => {
    const raw = Number(localStorage.getItem('r2y2_page_zoom'));
    if (!Number.isFinite(raw) || raw < 50 || raw > 200) return 100;
    return Math.round(raw / 10) * 10;
  });
  const [notepadOpen, setNotepadOpen] = useState(false);
  const [themesOpen, setThemesOpen] = useState(false);
  const [customSettings, setCustomSettings] = useState<AppCustomization>(() =>
    loadCustomization(),
  );

  useEffect(() => {
    localStorage.setItem('r2y2_nav_position', navPosition);
  }, [navPosition]);

  useEffect(() => {
    localStorage.setItem('r2y2_desktop_mode', desktopMode ? '1' : '0');
  }, [desktopMode]);

  useEffect(() => {
    localStorage.setItem('r2y2_page_zoom', String(pageZoom));
  }, [pageZoom]);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOMIZATION_STORAGE_KEY, JSON.stringify(customSettings));
    } catch {
      // ignore quota
    }
    const preset = applyCustomizationToDocument(customSettings);
    if (preset.mode !== theme) {
      setTheme(preset.mode);
    }
  }, [customSettings]);

  useEffect(() => {
    const cleanName = customSettings.customAppName.trim() || 'R2Y2';
    document.title = `${cleanName} Workspace`;
  }, [customSettings.customAppName]);

  // Real online/offline detection & per-tab loading progress state
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [loadingTabIds, setLoadingTabIds] = useState<Set<string>>(() => new Set());
  const [tabProgressMap, setTabProgressMap] = useState<Record<string, number>>({});
  const loadTimersRef = useRef<Map<string, number[]>>(new Map());

  const clearTabTimers = useCallback((tabId: string) => {
    const existing = loadTimersRef.current.get(tabId);
    if (existing) {
      existing.forEach((id) => window.clearTimeout(id));
      loadTimersRef.current.delete(tabId);
    }
  }, []);

  const finishTabLoading = useCallback(
    (tabId: string) => {
      clearTabTimers(tabId);
      setTabProgressMap((prev) => ({ ...prev, [tabId]: 100 }));
      const hideTimer = window.setTimeout(() => {
        setLoadingTabIds((prev) => {
          if (!prev.has(tabId)) return prev;
          const next = new Set(prev);
          next.delete(tabId);
          return next;
        });
        setTabProgressMap((prev) => {
          if (!(tabId in prev)) return prev;
          const next = { ...prev };
          delete next[tabId];
          return next;
        });
      }, 220);
      loadTimersRef.current.set(tabId, [hideTimer]);
    },
    [clearTabTimers],
  );

  const startTabLoading = useCallback(
    (tabId: string, autoCompleteMs?: number) => {
      clearTabTimers(tabId);
      setLoadingTabIds((prev) => {
        const next = new Set(prev);
        next.add(tabId);
        return next;
      });
      setTabProgressMap((prev) => ({ ...prev, [tabId]: 24 }));

      const timers: number[] = [];
      timers.push(
        window.setTimeout(() => {
          setTabProgressMap((prev) => ({
            ...prev,
            [tabId]: Math.max(prev[tabId] ?? 0, 58),
          }));
        }, 120),
      );
      timers.push(
        window.setTimeout(() => {
          setTabProgressMap((prev) => ({
            ...prev,
            [tabId]: Math.max(prev[tabId] ?? 0, 82),
          }));
        }, 320),
      );
      if (autoCompleteMs && autoCompleteMs > 0) {
        timers.push(
          window.setTimeout(() => {
            finishTabLoading(tabId);
          }, autoCompleteMs),
        );
      }
      loadTimersRef.current.set(tabId, timers);
    },
    [clearTabTimers, finishTabLoading],
  );

  const handleReorderTabs = useCallback((fromIndex: number, toIndex: number) => {
    setTabs((prev) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }, []);

  const handleUpdateTabTitle = useCallback((tabId: string, nextTitle: string) => {
    const clean = nextTitle.trim().slice(0, 120);
    if (!clean) return;
    setTabs((prev) =>
      prev.map((tb) => (tb.id === tabId && tb.title !== clean ? { ...tb, title: clean } : tb)),
    );
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      loadTimersRef.current.forEach((timers) => timers.forEach((id) => window.clearTimeout(id)));
      loadTimersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    testConnection();
  }, []);

  useEffect(() => {
    localStorage.setItem('r2y2_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('r2y2_lang', language);
  }, [language]);

  useEffect(() => {
    try {
      localStorage.setItem(TABS_STORAGE_KEY, JSON.stringify(tabs));
    } catch {
      // ignore quota
    }
  }, [tabs]);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(bookmarks));
    } catch {
      // ignore quota
    }
  }, [bookmarks]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Keep auth <-> workspace tab kinds synced when login state changes
  useEffect(() => {
    if (!authReady) return;
    setTabs((prev) =>
      prev.map((tb) => {
        if (user && tb.kind.type === 'auth') {
          const nextKind: TabKind = { type: 'workspace', section: 'today' };
          return {
            ...tb,
            title: getWorkspaceLabel('today', language),
            kind: nextKind,
            history: [nextKind],
            historyIndex: 0,
          };
        }
        if (!user && (tb.kind.type === 'workspace' || tb.kind.type === 'site-preview')) {
          const nextKind: TabKind = { type: 'auth' };
          return {
            ...tb,
            title: 'R2Y2 · Sign in',
            kind: nextKind,
            history: [nextKind],
            historyIndex: 0,
          };
        }
        return tb;
      }),
    );
  }, [authReady, Boolean(user)]);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? tabs[0],
    [tabs, activeTabId],
  );

  const uid = user?.uid ?? null;
  const isVerified = Boolean(user?.emailVerified);

  // Sync user profile on sign-in
  useEffect(() => {
    if (!authReady || !uid || !user) return;
    const profileRef = doc(db, 'users', uid, 'private', 'profile');

    (async () => {
      try {
        const snap = await getDoc(profileRef);
        if (snap.exists()) {
          const data = snap.data();
          if (data.language === 'en' || data.language === 'bn') setLanguage(data.language);
          if (data.theme === 'dark' || data.theme === 'light') setTheme(data.theme);
        } else if (user.emailVerified) {
          await setDoc(profileRef, {
            uid,
            email: clampString(user.email || 'user@r2y2.com', 200),
            displayName: clampString(
              user.displayName || user.email?.split('@')[0] || 'R2Y2 Member',
              80,
            ),
            ...(user.photoURL ? { photoURL: clampString(user.photoURL, 500) } : {}),
            language,
            theme,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${uid}/private/profile`);
      }
    })();
  }, [authReady, uid, isVerified]);

  // Attach scoped Firestore listeners only when authenticated
  useEffect(() => {
    if (!authReady || !uid) {
      setSites([]);
      setTasks([]);
      setDocs([]);
      setLedger([]);
      setShortLinks([]);
      setAiThreads([]);
      return;
    }

    const unsubSites = onSnapshot(
      query(
        collection(db, 'users', uid, 'sites'),
        where('ownerId', '==', uid),
        orderBy('updatedAt', 'desc'),
        limit(30),
      ),
      (snap) => setSites(snap.docs.map((d) => d.data() as SiteItem)),
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/sites`),
    );

    const unsubTasks = onSnapshot(
      query(
        collection(db, 'users', uid, 'tasks'),
        where('ownerId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(50),
      ),
      (snap) => setTasks(snap.docs.map((d) => d.data() as TaskItem)),
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/tasks`),
    );

    const unsubDocs = onSnapshot(
      query(
        collection(db, 'users', uid, 'docs'),
        where('ownerId', '==', uid),
        orderBy('updatedAt', 'desc'),
        limit(40),
      ),
      (snap) => setDocs(snap.docs.map((d) => d.data() as OfficeDoc)),
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/docs`),
    );

    const unsubLedger = onSnapshot(
      query(
        collection(db, 'users', uid, 'ledger'),
        where('ownerId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(50),
      ),
      (snap) => setLedger(snap.docs.map((d) => d.data() as LedgerEntry)),
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/ledger`),
    );

    const unsubLinks = onSnapshot(
      query(
        collection(db, 'users', uid, 'shortLinks'),
        where('ownerId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(30),
      ),
      (snap) => setShortLinks(snap.docs.map((d) => d.data() as ShortLink)),
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/shortLinks`),
    );

    const unsubThreads = onSnapshot(
      query(
        collection(db, 'users', uid, 'aiThreads'),
        where('ownerId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(25),
      ),
      (snap) => setAiThreads(snap.docs.map((d) => d.data() as AiThread)),
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/aiThreads`),
    );

    return () => {
      unsubSites();
      unsubTasks();
      unsubDocs();
      unsubLedger();
      unsubLinks();
      unsubThreads();
    };
  }, [authReady, uid]);

  // Tab management handlers
  const handleSelectTab = (tabId: string) => {
    setActiveTabId(tabId);
    setMobileMenuOpen(false);
  };

  const handleNewTab = (kind: TabKind = { type: 'newtab' }, title = 'New tab') => {
    const newTb = createTab(kind, title);
    setTabs((prev) => [...prev, newTb]);
    setActiveTabId(newTb.id);
    setMobileMenuOpen(false);
    if (kind.type !== 'newtab') {
      startTabLoading(newTb.id, kind.type === 'web' ? 8000 : 420);
    }
  };

  const handleCloseTab = (tabId: string) => {
    clearTabTimers(tabId);
    setLoadingTabIds((prev) => {
      if (!prev.has(tabId)) return prev;
      const next = new Set(prev);
      next.delete(tabId);
      return next;
    });
    setTabProgressMap((prev) => {
      if (!(tabId in prev)) return prev;
      const next = { ...prev };
      delete next[tabId];
      return next;
    });
    setTabs((prev) => {
      const idx = prev.findIndex((t) => t.id === tabId);
      const filtered = prev.filter((t) => t.id !== tabId);
      if (filtered.length === 0) {
        const fallback = createTab({ type: 'newtab' }, 'New tab');
        setActiveTabId(fallback.id);
        return [fallback];
      }
      if (tabId === activeTabId) {
        const nextIdx = Math.min(idx, filtered.length - 1);
        setActiveTabId(filtered[nextIdx].id);
      }
      return filtered;
    });
  };

  const deriveTitle = (kind: TabKind, explicitTitle?: string): string => {
    if (explicitTitle) return explicitTitle;
    switch (kind.type) {
      case 'auth':
        return 'R2Y2 · Sign in';
      case 'newtab':
        return 'New tab';
      case 'hint-finder':
        return 'Hint Finder';
      case 'workspace':
        return getWorkspaceLabel(kind.section, language);
      case 'site-preview':
        return sites.find((s) => s.id === kind.siteId)?.name || 'Site Preview';
      case 'web':
        try {
          return new URL(kind.url).hostname.replace(/^www\./, '');
        } catch {
          return kind.url;
        }
      case 'search':
        return `${kind.query} · Search`;
    }
  };

  const handleNavigateActiveTab = (kind: TabKind, explicitTitle?: string) => {
    const title = deriveTitle(kind, explicitTitle);
    const targetTabId = activeTab.id;
    setTabs((prev) =>
      prev.map((tb) => {
        if (tb.id !== targetTabId) return tb;
        const sliced = tb.history.slice(0, tb.historyIndex + 1);
        return {
          ...tb,
          title,
          kind,
          history: [...sliced, kind],
          historyIndex: sliced.length,
        };
      }),
    );
    setMobileMenuOpen(false);
    startTabLoading(targetTabId, kind.type === 'web' ? 8000 : 420);
  };

  const handleBack = () => {
    if (activeTab.historyIndex <= 0) return;
    const nextKind = activeTab.history[activeTab.historyIndex - 1];
    setTabs((prev) =>
      prev.map((tb) => {
        if (tb.id !== activeTab.id || tb.historyIndex <= 0) return tb;
        const nextIdx = tb.historyIndex - 1;
        const prevKind = tb.history[nextIdx];
        return {
          ...tb,
          kind: prevKind,
          title: deriveTitle(prevKind),
          historyIndex: nextIdx,
        };
      }),
    );
    startTabLoading(activeTab.id, nextKind?.type === 'web' ? 8000 : 380);
  };

  const handleForward = () => {
    if (activeTab.historyIndex >= activeTab.history.length - 1) return;
    const nextKind = activeTab.history[activeTab.historyIndex + 1];
    setTabs((prev) =>
      prev.map((tb) => {
        if (tb.id !== activeTab.id || tb.historyIndex >= tb.history.length - 1) return tb;
        const nextIdx = tb.historyIndex + 1;
        const fwdKind = tb.history[nextIdx];
        return {
          ...tb,
          kind: fwdKind,
          title: deriveTitle(fwdKind),
          historyIndex: nextIdx,
        };
      }),
    );
    startTabLoading(activeTab.id, nextKind?.type === 'web' ? 8000 : 380);
  };

  const handleReload = () => {
    setTabs((prev) =>
      prev.map((tb) => (tb.id === activeTab.id ? { ...tb, reloadNonce: tb.reloadNonce + 1 } : tb)),
    );
    startTabLoading(activeTab.id, activeTab.kind.type === 'web' ? 8000 : 420);
  };

  const handleToggleBookmark = (title: string, url: string) => {
    setBookmarks((prev) => {
      const exists = prev.some((b) => b.url === url);
      if (exists) return prev.filter((b) => b.url !== url);
      return [...prev, { id: createSafeId('bm'), title, url }];
    });
  };

  const navigateWorkspaceSection = (section: WorkspaceTab) => {
    handleNavigateActiveTab(
      { type: 'workspace', section },
      getWorkspaceLabel(section, language),
    );
  };

  const toggleLanguage = async () => {
    const next: Language = language === 'en' ? 'bn' : 'en';
    setLanguage(next);
    if (uid && isVerified) {
      try {
        await updateDoc(doc(db, 'users', uid, 'private', 'profile'), {
          language: next,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Profile might not exist yet
      }
    }
  };

  const toggleTheme = async () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    setCustomSettings((prev) => ({
      ...prev,
      themeId: next === 'dark' ? 'midnight-violet' : 'cloud-light',
      customBg: null,
      customChrome: null,
      customSurface: null,
      customAccent: null,
      customAccent2: null,
    }));
    if (uid && isVerified) {
      try {
        await updateDoc(doc(db, 'users', uid, 'private', 'profile'), {
          theme: next,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Profile might not exist yet
      }
    }
  };

  // CRUD Handlers
  const handleAddTask = async (
    title: string,
    category: TaskItem['category'],
    priority: TaskItem['priority'],
  ) => {
    if (!uid || !isVerified) return;
    const id = createSafeId('task');
    const path = `users/${uid}/tasks/${id}`;
    try {
      await setDoc(doc(db, path), {
        id,
        ownerId: uid,
        title: clampString(title, 160),
        category,
        priority,
        completed: false,
        dueDate: new Date().toISOString().slice(0, 10),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleToggleTask = async (task: TaskItem) => {
    if (!uid || !isVerified) return;
    const path = `users/${uid}/tasks/${task.id}`;
    try {
      await updateDoc(doc(db, path), {
        completed: !task.completed,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!uid) return;
    const path = `users/${uid}/tasks/${taskId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleCreateSite = async (
    site: Omit<SiteItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => {
    if (!uid || !isVerified) return;
    const id = createSafeId('site');
    const path = `users/${uid}/sites/${id}`;
    try {
      await setDoc(doc(db, path), {
        id,
        ownerId: uid,
        name: clampString(site.name, 80) || 'Site',
        slug: sanitizeSlug(site.slug),
        tagline: clampString(site.tagline || '', 180),
        heroTitle: clampString(site.heroTitle, 120) || 'Welcome',
        heroSubtitle: clampString(site.heroSubtitle || '', 300),
        ctaText: clampString(site.ctaText, 40) || 'Get Started',
        accentColor: /^#[0-9a-fA-F]{6}$/.test(site.accentColor) ? site.accentColor : '#7c3aed',
        status: site.status,
        visits: Math.max(0, Math.floor(site.visits || 0)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleUpdateSite = async (siteId: string, patch: Partial<SiteItem>) => {
    if (!uid || !isVerified) return;
    const path = `users/${uid}/sites/${siteId}`;
    try {
      await updateDoc(doc(db, path), {
        ...(patch.name !== undefined ? { name: clampString(patch.name, 80) } : {}),
        ...(patch.slug !== undefined ? { slug: sanitizeSlug(patch.slug) } : {}),
        ...(patch.tagline !== undefined ? { tagline: clampString(patch.tagline, 180) } : {}),
        ...(patch.heroTitle !== undefined ? { heroTitle: clampString(patch.heroTitle, 120) } : {}),
        ...(patch.heroSubtitle !== undefined
          ? { heroSubtitle: clampString(patch.heroSubtitle, 300) }
          : {}),
        ...(patch.ctaText !== undefined ? { ctaText: clampString(patch.ctaText, 40) } : {}),
        ...(patch.accentColor !== undefined ? { accentColor: patch.accentColor } : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleIncrementVisit = async (site: SiteItem) => {
    if (!uid || !isVerified) return;
    const path = `users/${uid}/sites/${site.id}`;
    try {
      await updateDoc(doc(db, path), {
        visits: Math.floor((site.visits || 0) + 1),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeleteSite = async (siteId: string) => {
    if (!uid) return;
    const path = `users/${uid}/sites/${siteId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleCreateDoc = async (
    title: string,
    folder: OfficeDoc['folder'],
    content = '',
  ) => {
    if (!uid || !isVerified) return;
    const id = createSafeId('doc');
    const path = `users/${uid}/docs/${id}`;
    const trimmedContent = content.slice(0, 20000);
    const wordCount = trimmedContent.trim() ? trimmedContent.trim().split(/\s+/).length : 0;
    try {
      await setDoc(doc(db, path), {
        id,
        ownerId: uid,
        title: clampString(title, 120) || 'Untitled',
        folder,
        content: trimmedContent,
        wordCount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleUpdateDoc = async (docId: string, patch: Partial<OfficeDoc>) => {
    if (!uid || !isVerified) return;
    const path = `users/${uid}/docs/${docId}`;
    try {
      await updateDoc(doc(db, path), {
        ...(patch.title !== undefined ? { title: clampString(patch.title, 120) } : {}),
        ...(patch.folder !== undefined ? { folder: patch.folder } : {}),
        ...(patch.content !== undefined ? { content: patch.content.slice(0, 20000) } : {}),
        ...(patch.wordCount !== undefined
          ? { wordCount: Math.max(0, Math.floor(patch.wordCount)) }
          : {}),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    if (!uid) return;
    const path = `users/${uid}/docs/${docId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleAddLedger = async (
    entry: Omit<LedgerEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => {
    if (!uid || !isVerified) return;
    const id = createSafeId('ledger');
    const path = `users/${uid}/ledger/${id}`;
    try {
      await setDoc(doc(db, path), {
        id,
        ownerId: uid,
        title: clampString(entry.title, 100) || 'Entry',
        kind: entry.kind,
        amount: Math.max(0, Number(entry.amount) || 0),
        currency: clampString(entry.currency, 8) || 'USD',
        entryDate: clampString(entry.entryDate, 32),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleDeleteLedger = async (entryId: string) => {
    if (!uid) return;
    const path = `users/${uid}/ledger/${entryId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleCreateShortLink = async (label: string, targetUrl: string, code: string) => {
    if (!uid || !isVerified) return;
    const id = createSafeId('link');
    const path = `users/${uid}/shortLinks/${id}`;
    try {
      await setDoc(doc(db, path), {
        id,
        ownerId: uid,
        label: clampString(label, 80) || 'Link',
        targetUrl: clampString(targetUrl, 500),
        code: code.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'link',
        clicks: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleDeleteShortLink = async (linkId: string) => {
    if (!uid) return;
    const path = `users/${uid}/shortLinks/${linkId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleSaveThread = async (
    mode: AiThread['mode'],
    promptPreview: string,
    lastResponse: string,
  ) => {
    if (!uid || !isVerified) return;
    const id = createSafeId('ai');
    const path = `users/${uid}/aiThreads/${id}`;
    try {
      await setDoc(doc(db, path), {
        id,
        ownerId: uid,
        mode,
        promptPreview: clampString(promptPreview, 160) || 'Prompt',
        lastResponse: lastResponse.slice(0, 8000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleDeleteThread = async (threadId: string) => {
    if (!uid) return;
    const path = `users/${uid}/aiThreads/${threadId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleSaveProfileName = async (name: string) => {
    if (!uid || !user) return;
    await updateProfile(user, { displayName: clampString(name, 80) });
    if (isVerified) {
      const path = `users/${uid}/private/profile`;
      try {
        await updateDoc(doc(db, path), {
          displayName: clampString(name, 80),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    }
  };

  // Run yellow-underline Find in Page highlighting whenever query or tab changes
  const runHighlight = useCallback((queryText: string) => {
    const root = contentRef.current;
    if (!root) return;
    if (!queryText.trim()) {
      clearFindHighlights(root);
      marksRef.current = [];
      setMatchCount(0);
      setActiveMatchIdx(0);
      return;
    }
    const marks = applyFindHighlights(root, queryText);
    marksRef.current = marks;
    setMatchCount(marks.length);
    setActiveMatchIdx(0);
    if (marks.length > 0) {
      focusFindMark(marks, 0);
    }
  }, []);

  const triggerHintFind = useCallback(
    async (phrase: string, label?: string) => {
      const clean = phrase.trim();
      if (!clean) return;
      setFindOpen(true);
      setFindQuery(clean);
      setLastDetectedLabel(label || 'Hint');
      const ok = await safeCopyText(clean);
      if (ok) {
        setCopiedToast(true);
        setTimeout(() => setCopiedToast(false), 1600);
      }
      requestAnimationFrame(() => runHighlight(clean));
    },
    [runHighlight],
  );

  const handleAutoDetectHint = useCallback(() => {
    const root = contentRef.current;
    if (!root) return;
    const detected = detectHintFromDom(root);
    if (detected) {
      lastAutoHintPhraseRef.current = detected.phrase;
      void triggerHintFind(detected.phrase, detected.label);
    } else {
      setLastDetectedLabel(
        language === 'bn' ? 'পেজে Hint বক্স পাওয়া যায়নি' : 'No Hint box on page',
      );
      setFindOpen(true);
    }
  }, [language, triggerHintFind]);

  // Apply highlights reactively when findQuery or active tab changes
  useEffect(() => {
    if (!authReady) return;
    const root = contentRef.current;
    if (!findOpen) {
      clearFindHighlights(root);
      marksRef.current = [];
      setMatchCount(0);
      return;
    }
    const timer = window.setTimeout(() => {
      runHighlight(findQuery);
    }, 60);
    return () => {
      window.clearTimeout(timer);
      clearFindHighlights(root);
    };
  }, [authReady, findOpen, findQuery, activeTab.id, activeTab.reloadNonce, runHighlight]);

  // Keyboard shortcut Ctrl+F / Cmd+F opens R2Y2 Find in Page bar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFindOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Auto Watch MutationObserver: whenever a `Hint X/Y` box appears or updates, auto-extract, copy, and highlight in yellow!
  useEffect(() => {
    if (!authReady || !autoWatch || !contentRef.current) return;
    const root = contentRef.current;
    lastAutoHintPhraseRef.current = '';
    let scanTimer: number | undefined;

    const scan = () => {
      const detected = detectHintFromDom(root);
      if (detected && detected.phrase !== lastAutoHintPhraseRef.current) {
        lastAutoHintPhraseRef.current = detected.phrase;
        void triggerHintFind(detected.phrase, detected.label);
      }
    };

    const initialTimer = window.setTimeout(scan, 180);
    const observer = new MutationObserver((mutations) => {
      const isHintChange = mutations.some((m) => {
        const targetEl = m.target instanceof HTMLElement ? m.target : m.target.parentElement;
        if (!targetEl) return false;
        if (
          targetEl.hasAttribute('data-r2y2-find') ||
          targetEl.closest('[data-r2y2-ignore-find="true"]')
        ) {
          return false;
        }
        return (
          Boolean(targetEl.closest('[data-r2y2-hint-box="true"]')) ||
          /\bHint\s*\d+\s*\/\s*\d+\b/i.test(targetEl.textContent || '')
        );
      });
      if (!isHintChange) return;
      window.clearTimeout(scanTimer);
      scanTimer = window.setTimeout(scan, 240);
    });
    observer.observe(root, { childList: true, subtree: true, characterData: true });

    return () => {
      window.clearTimeout(initialTimer);
      window.clearTimeout(scanTimer);
      observer.disconnect();
    };
  }, [authReady, autoWatch, activeTab.id, activeTab.kind.type, triggerHintFind]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#080710] flex items-center justify-center">
        <R2Y2Logo size="lg" />
      </div>
    );
  }

  const t = copy[language];
  const navItems: { id: WorkspaceTab; label: string; icon: React.ReactNode }[] = [
    { id: 'today', label: t.navToday, icon: <CalendarCheck className="w-4 h-4" /> },
    { id: 'sites', label: t.navSites, icon: <Globe className="w-4 h-4" /> },
    { id: 'office', label: t.navOffice, icon: <FileText className="w-4 h-4" /> },
    { id: 'ai', label: t.navAi, icon: <Sparkles className="w-4 h-4" /> },
    { id: 'software', label: t.navSoftware, icon: <Wrench className="w-4 h-4" /> },
    { id: 'portal', label: t.navPortal, icon: <Settings className="w-4 h-4" /> },
  ];

  const handleFindNext = () => {
    if (marksRef.current.length === 0) return;
    const next = (activeMatchIdx + 1) % marksRef.current.length;
    setActiveMatchIdx(next);
    focusFindMark(marksRef.current, next);
  };

  const handleFindPrev = () => {
    if (marksRef.current.length === 0) return;
    const prev = (activeMatchIdx - 1 + marksRef.current.length) % marksRef.current.length;
    setActiveMatchIdx(prev);
    focusFindMark(marksRef.current, prev);
  };

  const renderTabBody = () => {
    if (activeTab.kind.type === 'newtab') {
      return (
        <NewTabView
          language={language}
          isAuthenticated={Boolean(user)}
          sites={sites}
          bookmarks={bookmarks}
          onNavigate={handleNavigateActiveTab}
          onNewTab={handleNewTab}
          wallpaper={customSettings.wallpaper}
          customAppName={customSettings.customAppName}
        />
      );
    }

    if (activeTab.kind.type === 'hint-finder') {
      return (
        <HintFinderView
          language={language}
          onTriggerFind={(phrase, label) => {
            lastAutoHintPhraseRef.current = phrase;
            void triggerHintFind(phrase, label);
          }}
        />
      );
    }

    if (activeTab.kind.type === 'web') {
      const currentTabId = activeTab.id;
      return (
        <WebTabView
          url={activeTab.kind.url}
          reloadNonce={activeTab.reloadNonce}
          language={language}
          isOnline={isOnline}
          onLoadingStart={() => startTabLoading(currentTabId, 8000)}
          onLoadingDone={() => finishTabLoading(currentTabId)}
          onTitleResolved={(resolvedTitle) => handleUpdateTabTitle(currentTabId, resolvedTitle)}
        />
      );
    }

    if (activeTab.kind.type === 'search') {
      const currentTabId = activeTab.id;
      return (
        <WebTabView
          searchQuery={activeTab.kind.query}
          reloadNonce={activeTab.reloadNonce}
          language={language}
          isOnline={isOnline}
          onLoadingStart={() => startTabLoading(currentTabId, 900)}
          onLoadingDone={() => finishTabLoading(currentTabId)}
        />
      );
    }

    if (activeTab.kind.type === 'site-preview' && user) {
      const siteId = activeTab.kind.siteId;
      const site = sites.find((s) => s.id === siteId);
      if (!site) {
        return (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Site not found.
          </div>
        );
      }
      return (
        <div className="min-h-[calc(100vh-124px)] bg-[#090812] text-white flex items-center justify-center p-6 sm:p-12">
          <div className="max-w-3xl w-full rounded-3xl border border-white/10 bg-gradient-to-br from-[#160F2E] to-[#0B0917] p-8 sm:p-14 space-y-6">
            <div className="flex items-center justify-between text-xs text-slate-400 pb-6 border-b border-white/10">
              <span className="font-display font-bold text-white text-sm">{site.name}</span>
              <span className="font-mono">/{site.slug}</span>
            </div>
            <p
              className="text-xs font-semibold tracking-[0.18em] uppercase"
              style={{ color: site.accentColor }}
            >
              {site.tagline || 'POWERED BY R2Y2'}
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold leading-tight">
              {site.heroTitle}
            </h1>
            <p className="text-base text-slate-300 leading-relaxed max-w-2xl">
              {site.heroSubtitle}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => handleIncrementVisit(site)}
                className="px-6 py-3 rounded-xl text-sm font-semibold text-white"
                style={{ backgroundColor: site.accentColor }}
              >
                {site.ctaText}
              </button>
              <button
                type="button"
                onClick={() => navigateWorkspaceSection('sites')}
                className="px-4 py-3 rounded-xl border border-white/15 text-xs font-medium text-slate-300 hover:text-white"
              >
                Edit in Sites Studio
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (!user || activeTab.kind.type === 'auth') {
      return (
        <AuthScreen
          language={language}
          onToggleLanguage={toggleLanguage}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      );
    }

    const activeSection: WorkspaceTab =
      activeTab.kind.type === 'workspace' ? activeTab.kind.section : 'today';

    return (
      <div className="flex-1 flex min-h-[calc(100vh-124px)]">
        {/* Desktop Sidebar with + Open in New Tab */}
        <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C0A16] p-4">
          <div className="px-1.5 pb-5">
            <R2Y2Logo size="md" />
          </div>

          <nav className="flex-1 space-y-1">
            {navItems.map((item) => {
              const isSelected = activeSection === item.id;
              return (
                <div
                  key={item.id}
                  className={`group flex items-center justify-between rounded-xl transition-colors ${
                    isSelected
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => navigateWorkspaceSection(item.id)}
                    className="flex-1 flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium text-left whitespace-nowrap min-w-0"
                  >
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleNewTab(
                        { type: 'workspace', section: item.id },
                        getWorkspaceLabel(item.id, language),
                      )
                    }
                    title={`Open ${item.label} in new tab`}
                    aria-label={`Open ${item.label} in new tab`}
                    className={`mr-1.5 p-1 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity ${
                      isSelected ? 'hover:bg-white/20 text-white' : 'hover:bg-slate-200 dark:hover:bg-white/10'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-3">
            <button
              type="button"
              onClick={() =>
                handleNewTab({ type: 'web', url: R2Y2_LOGIN_URL }, 'r2y2.com/login')
              }
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-violet-500/40"
            >
              <span>r2y2.com/login</span>
              <ExternalLink className="w-3.5 h-3.5 text-violet-500" />
            </button>

            <div className="flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {user.displayName || user.email?.split('@')[0]}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {user.email}
                </div>
              </div>
              <button
                type="button"
                onClick={signOutUser}
                aria-label={t.signOut}
                className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>

        {/* Main Workspace Content */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Mobile Sub-nav Toggle */}
          <div className="md:hidden px-4 py-2.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between bg-white dark:bg-[#0C0A16]">
            <R2Y2Logo size="sm" />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label="Workspace menu"
              className="p-2 rounded-lg border border-slate-200 dark:border-white/10"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>

          {mobileMenuOpen && (
            <div className="md:hidden border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C0A16] px-4 py-3 space-y-1">
              {navItems.map((item) => (
                <div key={item.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => navigateWorkspaceSection(item.id)}
                    className={`flex-1 flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      activeSection === item.id
                        ? 'bg-violet-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleNewTab(
                        { type: 'workspace', section: item.id },
                        getWorkspaceLabel(item.id, language),
                      )
                    }
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-slate-500"
                    title="Open in new tab"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-7 space-y-6">
            {!isVerified && (
              <div className="rounded-2xl border border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                    {t.verifyTitle}
                  </div>
                  <p className="text-xs text-amber-800 dark:text-amber-300/90 max-w-2xl">
                    {t.verifyBody}
                  </p>
                  {verifyNotice && (
                    <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                      {verifyNotice}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      await user.reload();
                      if (auth.currentUser?.emailVerified) {
                        setUser({ ...auth.currentUser });
                      } else {
                        setVerifyNotice('Not verified yet — check your inbox.');
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    {t.verifyCheck}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await resendVerificationEmail(user);
                      setVerifyNotice('Verification link resent.');
                    }}
                    className="px-3.5 py-2 rounded-xl border border-amber-400/50 text-xs font-medium text-amber-900 dark:text-amber-200 whitespace-nowrap"
                  >
                    {t.verifyResend}
                  </button>
                </div>
              </div>
            )}

            {activeSection === 'today' && (
              <TodayView
                language={language}
                tasks={tasks}
                sites={sites}
                docs={docs}
                ledger={ledger}
                onAddTask={handleAddTask}
                onToggleTask={handleToggleTask}
                onDeleteTask={handleDeleteTask}
                onNavigate={navigateWorkspaceSection}
                disabledWrites={!isVerified}
              />
            )}

            {activeSection === 'sites' && (
              <SitesView
                language={language}
                sites={sites}
                onCreateSite={handleCreateSite}
                onUpdateSite={handleUpdateSite}
                onDeleteSite={handleDeleteSite}
                onIncrementVisit={handleIncrementVisit}
                disabledWrites={!isVerified}
              />
            )}

            {activeSection === 'office' && (
              <OfficeView
                language={language}
                docs={docs}
                ledger={ledger}
                onCreateDoc={handleCreateDoc}
                onUpdateDoc={handleUpdateDoc}
                onDeleteDoc={handleDeleteDoc}
                onAddLedger={handleAddLedger}
                onDeleteLedger={handleDeleteLedger}
                disabledWrites={!isVerified}
              />
            )}

            {activeSection === 'ai' && (
              <AiPartnerView
                language={language}
                threads={aiThreads}
                onSaveThread={handleSaveThread}
                onDeleteThread={handleDeleteThread}
                onSendToDoc={async (title, folder, content) => {
                  await handleCreateDoc(title, folder, content);
                  navigateWorkspaceSection('office');
                }}
                disabledWrites={!isVerified}
              />
            )}

            {activeSection === 'software' && (
              <SoftwareHubView
                language={language}
                shortLinks={shortLinks}
                onCreateShortLink={handleCreateShortLink}
                onDeleteShortLink={handleDeleteShortLink}
                disabledWrites={!isVerified}
              />
            )}

            {activeSection === 'portal' && (
              <PortalView
                user={user}
                language={language}
                theme={theme}
                onToggleLanguage={toggleLanguage}
                onToggleTheme={toggleTheme}
                onSaveProfileName={handleSaveProfileName}
                onSignOut={signOutUser}
              />
            )}
          </main>
        </div>
      </div>
    );
  };

  const isBottomNav = navPosition === 'bottom';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#080710] text-slate-900 dark:text-slate-100 flex flex-col">
      <BrowserChrome
        tabs={tabs}
        activeTab={activeTab}
        isAuthenticated={Boolean(user)}
        language={language}
        theme={theme}
        bookmarks={bookmarks}
        sites={sites}
        onSelectTab={handleSelectTab}
        onCloseTab={handleCloseTab}
        onNewTab={handleNewTab}
        onNavigateTab={handleNavigateActiveTab}
        onBack={handleBack}
        onForward={handleForward}
        onReload={handleReload}
        onToggleBookmark={handleToggleBookmark}
        onToggleFind={() => setFindOpen((o) => !o)}
        findOpen={findOpen}
        onToggleLanguage={toggleLanguage}
        onToggleTheme={toggleTheme}
        loadingTabIds={loadingTabIds}
        activeProgress={tabProgressMap[activeTab.id] ?? 0}
        isOnline={isOnline}
        onReorderTabs={handleReorderTabs}
        navPosition={navPosition}
        onToggleNavPosition={() =>
          setNavPosition((prev) => (prev === 'top' ? 'bottom' : 'top'))
        }
        desktopMode={desktopMode}
        onToggleDesktopMode={() => setDesktopMode((prev) => !prev)}
        pageZoom={pageZoom}
        onChangeZoom={(next) => setPageZoom(Math.min(200, Math.max(50, Math.round(next / 10) * 10)))}
        onOpenNotepad={() => setNotepadOpen(true)}
        onOpenThemes={() => setThemesOpen(true)}
        activeThemeLabel={
          language === 'bn'
            ? getThemePresetById(customSettings.themeId).nameBn
            : getThemePresetById(customSettings.themeId).name
        }
        compactTabs={customSettings.compactTabs}
        showBookmarks={customSettings.showBookmarks}
        showFindButton={customSettings.showFindButton}
        userEmail={user?.email ?? null}
        userName={user?.displayName ?? null}
        userPhotoURL={user?.photoURL ?? null}
        onContinueWithGoogle={async () => {
          await signInWithGoogle();
        }}
        onSignOut={async () => {
          await signOutUser();
        }}
      />

      <div
        className={
          isBottomNav
            ? 'fixed bottom-[98px] left-0 right-0 z-30'
            : ''
        }
      >
        <FindInPageBar
          open={findOpen}
          query={findQuery}
          matchCount={matchCount}
          activeIndex={activeMatchIdx}
          autoWatch={autoWatch}
          lastDetectedLabel={lastDetectedLabel}
          copiedToast={copiedToast}
          language={language}
          onQueryChange={setFindQuery}
          onNext={handleFindNext}
          onPrev={handleFindPrev}
          onAutoDetectHint={handleAutoDetectHint}
          onToggleAutoWatch={() => setAutoWatch((w) => !w)}
          onScreenshotExtracted={(label, quoted) => {
            lastAutoHintPhraseRef.current = quoted;
            void triggerHintFind(quoted, label);
          }}
          onClose={() => {
            setFindOpen(false);
            clearFindHighlights(contentRef.current);
          }}
        />
      </div>

      <div
        className={`flex-1 flex flex-col ${desktopMode ? 'overflow-x-auto' : ''} ${
          isBottomNav ? 'pb-[108px]' : ''
        }`}
      >
        <div
          ref={contentRef}
          key={activeTab.reloadNonce}
          style={pageZoom !== 100 ? { zoom: pageZoom / 100 } : undefined}
          className={`flex-1 flex flex-col ${desktopMode ? 'min-w-[1280px] w-full' : 'w-full'}`}
        >
          {renderTabBody()}
        </div>
      </div>

      <NotepadDrawer
        open={notepadOpen}
        language={language}
        navPosition={navPosition}
        onClose={() => setNotepadOpen(false)}
        onFindText={(text) => {
          void triggerHintFind(text, language === 'bn' ? 'নোটপ্যাড' : 'Notepad');
        }}
        onOpenLinkInNewTab={(url, title) => {
          handleNewTab({ type: 'web', url }, title || url);
        }}
      />

      <ThemeCustomizerModal
        open={themesOpen}
        language={language}
        settings={customSettings}
        navPosition={navPosition}
        desktopMode={desktopMode}
        onChange={setCustomSettings}
        onToggleNavPosition={() =>
          setNavPosition((prev) => (prev === 'top' ? 'bottom' : 'top'))
        }
        onToggleDesktopMode={() => setDesktopMode((prev) => !prev)}
        onClose={() => setThemesOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <R2Y2App />
    </ErrorBoundary>
  );
}
