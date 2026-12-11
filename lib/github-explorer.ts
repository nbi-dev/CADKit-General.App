/**
 * Pure utilities, TypeScript models, and sessionStorage caching helpers
 * for the CADKit In-App GitHub Repository Explorer (nbi-dev/CADKit-General.App).
 */

export const GITHUB_OWNER = 'nbi-dev';
export const GITHUB_REPO = 'CADKit-General.App';
export const GITHUB_API_BASE = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}`;
export const GITHUB_WEB_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}`;
export const GITHUB_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export interface GithubRepoInfo {
  full_name: string;
  name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  watchers_count: number;
  default_branch: string;
  visibility?: string;
  private: boolean;
  language: string | null;
  pushed_at: string;
  updated_at: string;
  created_at: string;
  license: {
    key: string;
    name: string;
    spdx_id: string;
  } | null;
  topics?: string[];
}

export interface GithubContentItem {
  name: string;
  path: string;
  sha: string;
  size: number;
  type: 'file' | 'dir' | 'symlink' | 'submodule';
  html_url: string;
  download_url: string | null;
  content?: string;
  encoding?: string;
}

export interface GithubCommitItem {
  sha: string;
  html_url: string;
  commit: {
    message: string;
    author: {
      name: string;
      email: string;
      date: string;
    } | null;
  };
  author: {
    login: string;
    avatar_url: string;
    html_url: string;
  } | null;
}

export interface GithubBreadcrumb {
  label: string;
  path: string;
}

/**
 * Decodes GitHub REST API Base64-encoded file payloads into clean UTF-8 text
 * (handling newlines embedded in GitHub's base64 response and multi-byte German umlauts).
 */
export function decodeBase64Utf8(base64Input: string): string {
  const sanitized = base64Input.replace(/\s+/g, '');
  if (!sanitized) return '';

  if (typeof globalThis.atob === 'function') {
    const binary = globalThis.atob(sanitized);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }

  return Buffer.from(sanitized, 'base64').toString('utf-8');
}

/**
 * Strips raw HTML comments (e.g. <!-- template note -->) from Markdown files
 * before rendering so internal repository annotations are never displayed as plain text.
 */
export function stripMarkdownHtmlComments(content: string): string {
  return content.replace(/<!--[\s\S]*?-->/g, '');
}

/**
 * Sorts GitHub directory listings cleanly: folders first (A–Z), then files (A–Z).
 */
export function sortGithubContents<T extends Pick<GithubContentItem, 'type' | 'name'>>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const aIsDir = a.type === 'dir' ? 0 : 1;
    const bIsDir = b.type === 'dir' ? 0 : 1;
    if (aIsDir !== bIsDir) return aIsDir - bIsDir;
    return a.name.localeCompare(b.name, 'de', { sensitivity: 'base' });
  });
}

/**
 * Splits a repository path (e.g. "components/ui") into clickable breadcrumb segments.
 */
export function parseGithubBreadcrumbs(path: string): GithubBreadcrumb[] {
  const clean = path.replace(/^\/+|\/+$/g, '');
  if (!clean) return [];
  const parts = clean.split('/').filter(Boolean);
  const crumbs: GithubBreadcrumb[] = [];
  let acc = '';
  for (const part of parts) {
    acc = acc ? `${acc}/${part}` : part;
    crumbs.push({ label: part, path: acc });
  }
  return crumbs;
}

/**
 * Formats byte counts in DIN-5008 German notation.
 */
export function formatBytesDE(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb.toLocaleString('de-DE', {
      minimumFractionDigits: kb < 10 ? 1 : 0,
      maximumFractionDigits: 1,
    })}\u00A0KB`;
  }
  const mb = kb / 1024;
  return `${mb.toLocaleString('de-DE', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  })}\u00A0MB`;
}

/**
 * Formats an ISO timestamp into German relative time or DIN-5008 date.
 */
export function formatRelativeDateDE(isoString: string, now: Date = new Date()): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Unbekannt';

  const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (diffSec < 60) return 'gerade eben';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `vor ${diffMin} Min.`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `vor ${diffHours} Std.`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'gestern';
  if (diffDays < 30) return `vor ${diffDays} Tagen`;

  return date.toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/**
 * Detects how a repository file should be previewed in the In-App Explorer.
 */
export function detectFileKind(
  filename: string
): 'markdown' | 'code' | 'text' | 'binary' {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.md') || lower.endsWith('.mdx')) return 'markdown';

  const binaryExts = [
    '.png',
    '.jpg',
    '.jpeg',
    '.webp',
    '.gif',
    '.ico',
    '.pdf',
    '.zip',
    '.tar',
    '.gz',
    '.woff',
    '.woff2',
    '.ttf',
    '.mp4',
    '.webm',
    '.mp3',
    '.exe',
    '.dmg',
  ];
  if (binaryExts.some((ext) => lower.endsWith(ext))) return 'binary';

  const codeExts = [
    '.ts',
    '.tsx',
    '.js',
    '.jsx',
    '.mjs',
    '.cjs',
    '.json',
    '.css',
    '.scss',
    '.html',
    '.yml',
    '.yaml',
    '.toml',
    '.sh',
    '.py',
    '.go',
    '.rs',
    '.sql',
    '.xml',
    '.svg',
    '.env',
    '.dockerfile',
  ];
  if (
    codeExts.some((ext) => lower.endsWith(ext)) ||
    lower === 'dockerfile' ||
    lower.startsWith('.eslint') ||
    lower.startsWith('.git')
  ) {
    return 'code';
  }

  return 'text';
}

interface CacheEnvelope<T> {
  storedAt: number;
  data: T;
}

const SESSION_CACHE_PREFIX = 'cadkit-gh-cache:v1:';

export function readGithubSessionCache<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(`${SESSION_CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (
      typeof parsed?.storedAt !== 'number' ||
      Date.now() - parsed.storedAt > GITHUB_CACHE_TTL_MS
    ) {
      window.sessionStorage.removeItem(`${SESSION_CACHE_PREFIX}${key}`);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

export function writeGithubSessionCache<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: CacheEnvelope<T> = {
      storedAt: Date.now(),
      data,
    };
    window.sessionStorage.setItem(
      `${SESSION_CACHE_PREFIX}${key}`,
      JSON.stringify(payload)
    );
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}

export function clearGithubSessionCache(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToDelete: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith(SESSION_CACHE_PREFIX)) {
        keysToDelete.push(k);
      }
    }
    keysToDelete.forEach((k) => window.sessionStorage.removeItem(k));
  } catch {
    // Ignore
  }
}
