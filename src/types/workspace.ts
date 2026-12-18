export type Language = 'en' | 'bn';
export type ThemeMode = 'dark' | 'light';
export type WorkspaceTab = 'today' | 'sites' | 'office' | 'ai' | 'software' | 'portal';

export type TabKind =
  | { type: 'auth' }
  | { type: 'newtab' }
  | { type: 'hint-finder' }
  | { type: 'workspace'; section: WorkspaceTab }
  | { type: 'site-preview'; siteId: string }
  | { type: 'web'; url: string }
  | { type: 'search'; query: string };

export interface BrowserTab {
  id: string;
  title: string;
  kind: TabKind;
  history: TabKind[];
  historyIndex: number;
  reloadNonce: number;
}

export interface BookmarkItem {
  id: string;
  title: string;
  url: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  language: Language;
  theme: ThemeMode;
}

export interface SiteItem {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  ctaText: string;
  accentColor: string;
  status: 'draft' | 'published';
  visits: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TaskItem {
  id: string;
  ownerId: string;
  title: string;
  category: 'site' | 'office' | 'ai' | 'general';
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
  dueDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OfficeDoc {
  id: string;
  ownerId: string;
  title: string;
  folder: 'notes' | 'proposals' | 'scripts' | 'reports';
  content: string;
  wordCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LedgerEntry {
  id: string;
  ownerId: string;
  title: string;
  kind: 'income' | 'expense';
  amount: number;
  currency: string;
  entryDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ShortLink {
  id: string;
  ownerId: string;
  label: string;
  targetUrl: string;
  code: string;
  clicks: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AiThread {
  id: string;
  ownerId: string;
  mode: 'partner' | 'sites' | 'code' | 'translate';
  promptPreview: string;
  lastResponse: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
