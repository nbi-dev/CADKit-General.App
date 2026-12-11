'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Github,
  ExternalLink,
  Folder,
  FileText,
  FileCode2,
  File,
  Star,
  GitFork,
  AlertCircle,
  GitBranch,
  GitCommitHorizontal,
  Scale,
  Clock,
  RefreshCw,
  ChevronRight,
  CornerLeftUp,
  Copy,
  Check,
  Code2,
  BookOpen,
  Info,
  ArrowLeft,
} from 'lucide-react';
import {
  GITHUB_OWNER,
  GITHUB_REPO,
  GITHUB_API_BASE,
  GITHUB_WEB_URL,
  type GithubRepoInfo,
  type GithubContentItem,
  type GithubCommitItem,
  decodeBase64Utf8,
  stripMarkdownHtmlComments,
  sortGithubContents,
  parseGithubBreadcrumbs,
  formatBytesDE,
  formatRelativeDateDE,
  detectFileKind,
  readGithubSessionCache,
  writeGithubSessionCache,
  clearGithubSessionCache,
} from '@/lib/github-explorer';
import { cn } from '@/lib/utils';

type ExplorerTab = 'code' | 'commits' | 'overview';

interface FetchResult<T> {
  data: T | null;
  error: string | null;
  rateLimited: boolean;
}

async function fetchGithubJson<T>(
  cacheKey: string,
  url: string,
  bypassCache = false
): Promise<FetchResult<T>> {
  if (!bypassCache) {
    const cached = readGithubSessionCache<T>(cacheKey);
    if (cached !== null) {
      return { data: cached, error: null, rateLimited: false };
    }
  }

  try {
    const res = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
      },
    });

    if (res.status === 403 || res.status === 429) {
      return {
        data: null,
        error:
          'Das öffentliche GitHub-API-Abfragelimit (60 Anfragen pro Stunde ohne Login) ist aktuell erreicht.',
        rateLimited: true,
      };
    }

    if (res.status === 404) {
      return {
        data: null,
        error: 'Der angeforderte Pfad oder das Repository wurde auf GitHub nicht gefunden (404).',
        rateLimited: false,
      };
    }

    if (!res.ok) {
      return {
        data: null,
        error: `GitHub API antwortete mit Status ${res.status}.`,
        rateLimited: false,
      };
    }

    const json = (await res.json()) as T;
    writeGithubSessionCache(cacheKey, json);
    return { data: json, error: null, rateLimited: false };
  } catch {
    return {
      data: null,
      error:
        'Verbindung zur GitHub API fehlgeschlagen. Bitte prüfe deine Netzwerkverbindung oder öffne das Repository direkt auf GitHub.',
      rateLimited: false,
    };
  }
}

/**
 * Pure React, XSS-safe Markdown renderer (zero dangerouslySetInnerHTML).
 * Renders headings, paragraphs, code fences, bullet lists, blockquotes, horizontal rules,
 * inline code, bold, and validated https:// links cleanly.
 */
function renderInlineMarkdown(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex =
    /(`[^`]+`|\*\*[^*]+\*\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const full = match[0];
    if (full.startsWith('`') && full.endsWith('`')) {
      nodes.push(
        <code
          key={`${keyPrefix}-code-${idx}`}
          className="rounded-md border border-[var(--kc-border-subtle)] bg-[var(--kc-surface-tile)] px-1.5 py-0.5 font-mono-tabular text-[12px] text-[var(--kc-text-primary)]"
        >
          {full.slice(1, -1)}
        </code>
      );
    } else if (full.startsWith('**') && full.endsWith('**')) {
      nodes.push(
        <strong
          key={`${keyPrefix}-bold-${idx}`}
          className="font-semibold text-[var(--kc-text-primary)]"
        >
          {full.slice(2, -2)}
        </strong>
      );
    } else if (match[2] && match[3]) {
      const safeHref = match[3];
      nodes.push(
        <a
          key={`${keyPrefix}-link-${idx}`}
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[var(--kc-accent-blue)] underline decoration-[var(--kc-accent-blue-border)] underline-offset-2 hover:opacity-85"
        >
          {match[2]}
        </a>
      );
    }

    lastIndex = match.index + full.length;
    idx += 1;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function SafeMarkdownView({ content }: { content: string }) {
  const cleaned = stripMarkdownHtmlComments(content);
  const lines = cleaned.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1; // skip closing fence
      blocks.push(
        <div
          key={`md-code-${i}`}
          className="overflow-x-auto rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)] p-3.5"
        >
          {lang && (
            <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-text-muted)]">
              {lang}
            </div>
          )}
          <pre className="font-mono-tabular text-[12px] leading-relaxed text-[var(--kc-text-primary)]">
            <code>{codeLines.join('\n')}</code>
          </pre>
        </div>
      );
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(
        <hr key={`md-hr-${i}`} className="border-[var(--kc-border-subtle)]" />
      );
      i += 1;
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2];
      const headingClasses =
        level === 1
          ? 'text-[22px] font-semibold tracking-tight text-[var(--kc-text-primary)] border-b border-[var(--kc-border-subtle)] pb-2'
          : level === 2
            ? 'text-[17px] font-semibold tracking-tight text-[var(--kc-text-primary)] pt-2'
            : 'text-[15px] font-semibold text-[var(--kc-text-primary)] pt-1';

      blocks.push(
        <div key={`md-h-${i}`} className={headingClasses}>
          {renderInlineMarkdown(headingText, `h-${i}`)}
        </div>
      );
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`md-q-${i}`}
          className="rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-4 py-3 text-[13.5px] leading-relaxed text-[var(--kc-text-secondary)]"
        >
          {renderInlineMarkdown(quoteLines.join(' '), `q-${i}`)}
        </blockquote>
      );
      continue;
    }

    // Unordered or ordered list
    if (/^([-*+]|\d+\.)\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^([-*+]|\d+\.)\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^([-*+]|\d+\.)\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul
          key={`md-ul-${i}`}
          className="space-y-1.5 pl-5 list-disc text-[14px] leading-relaxed text-[var(--kc-text-secondary)]"
        >
          {items.map((item, idx) => (
            <li key={`md-li-${i}-${idx}`}>
              {renderInlineMarkdown(item, `li-${i}-${idx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Regular paragraph
    const paraLines: string[] = [trimmed];
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('>') &&
      !/^([-*+]|\d+\.)\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push(
      <p
        key={`md-p-${i}`}
        className="text-[14px] leading-[1.7] text-[var(--kc-text-secondary)]"
      >
        {renderInlineMarkdown(paraLines.join(' '), `p-${i}`)}
      </p>
    );
  }

  return <div className="space-y-4">{blocks}</div>;
}

interface GitHubExplorerViewProps {
  onClose?: () => void;
  mode?: 'modal' | 'page';
}

export function GitHubExplorerView({
  onClose,
  mode = 'modal',
}: GitHubExplorerViewProps) {
  const [activeTab, setActiveTab] = useState<ExplorerTab>('code');

  const [repoInfo, setRepoInfo] = useState<GithubRepoInfo | null>(null);
  const [repoLoading, setRepoLoading] = useState(true);
  const [repoError, setRepoError] = useState<string | null>(null);
  const [rateLimited, setRateLimited] = useState(false);

  const [currentPath, setCurrentPath] = useState('');
  const [contents, setContents] = useState<GithubContentItem[]>([]);
  const [contentsLoading, setContentsLoading] = useState(true);
  const [contentsError, setContentsError] = useState<string | null>(null);

  const [selectedFile, setSelectedFile] = useState<GithubContentItem | null>(null);
  const [fileText, setFileText] = useState<string>('');
  const [fileLoading, setFileLoading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [copiedFile, setCopiedFile] = useState(false);

  const [readmeContent, setReadmeContent] = useState<string | null>(null);
  const [readmeLoading, setReadmeLoading] = useState(false);

  const [commits, setCommits] = useState<GithubCommitItem[]>([]);
  const [commitsLoading, setCommitsLoading] = useState(false);
  const [commitsError, setCommitsError] = useState<string | null>(null);

  const mountedRef = useRef(true);

  const loadRepoMeta = useCallback(async (bypassCache = false) => {
    setRepoLoading(true);
    setRepoError(null);
    const res = await fetchGithubJson<GithubRepoInfo>(
      'repo-info',
      GITHUB_API_BASE,
      bypassCache
    );
    if (!mountedRef.current) return;
    setRepoInfo(res.data);
    setRepoError(res.error);
    if (res.rateLimited) setRateLimited(true);
    setRepoLoading(false);
  }, []);

  const loadFileContent = useCallback(
    async (item: GithubContentItem, bypassCache = false) => {
      setSelectedFile(item);
      setFileError(null);
      setCopiedFile(false);

      const kind = detectFileKind(item.name);
      if (kind === 'binary') {
        setFileText('');
        setFileLoading(false);
        return;
      }

      setFileLoading(true);
      const encodedPath = item.path
        .split('/')
        .map((seg) => encodeURIComponent(seg))
        .join('/');
      const res = await fetchGithubJson<GithubContentItem>(
        `file:${item.path}`,
        `${GITHUB_API_BASE}/contents/${encodedPath}`,
        bypassCache
      );
      if (!mountedRef.current) return;

      if (res.rateLimited) setRateLimited(true);
      if (res.error || !res.data) {
        setFileError(res.error ?? 'Datei konnte nicht geladen werden.');
        setFileText('');
      } else if (res.data.content && res.data.encoding === 'base64') {
        setFileText(decodeBase64Utf8(res.data.content));
      } else {
        setFileError(
          'Diese Datei ist zu groß für die direkte API-Vorschau. Öffne sie direkt auf GitHub.'
        );
        setFileText('');
      }
      setFileLoading(false);
    },
    []
  );

  const loadDirectory = useCallback(
    async (dirPath: string, bypassCache = false, autoPreviewReadme = false) => {
      setCurrentPath(dirPath);
      setContentsLoading(true);
      setContentsError(null);

      const encoded = dirPath
        ? `/${dirPath
            .split('/')
            .map((seg) => encodeURIComponent(seg))
            .join('/')}`
        : '';

      const res = await fetchGithubJson<GithubContentItem[] | GithubContentItem>(
        `dir:${dirPath || '/'}`,
        `${GITHUB_API_BASE}/contents${encoded}`,
        bypassCache
      );
      if (!mountedRef.current) return;

      if (res.rateLimited) setRateLimited(true);
      if (res.error || !res.data) {
        setContents([]);
        setContentsError(res.error ?? 'Verzeichnis konnte nicht geladen werden.');
        setContentsLoading(false);
        return;
      }

      const list = Array.isArray(res.data) ? sortGithubContents(res.data) : [res.data];
      setContents(list);
      setContentsLoading(false);

      if (autoPreviewReadme) {
        const readmeItem = list.find(
          (entry) =>
            entry.type === 'file' && entry.name.toLowerCase() === 'readme.md'
        );
        if (readmeItem) {
          void loadFileContent(readmeItem, bypassCache);
        }
      }
    },
    [loadFileContent]
  );

  const loadCommits = useCallback(async (bypassCache = false) => {
    setCommitsLoading(true);
    setCommitsError(null);
    const res = await fetchGithubJson<GithubCommitItem[]>(
      'commits:10',
      `${GITHUB_API_BASE}/commits?per_page=10`,
      bypassCache
    );
    if (!mountedRef.current) return;
    if (res.rateLimited) setRateLimited(true);
    setCommits(res.data ?? []);
    setCommitsError(res.error);
    setCommitsLoading(false);
  }, []);

  const loadReadmeForOverview = useCallback(async (bypassCache = false) => {
    setReadmeLoading(true);
    const res = await fetchGithubJson<GithubContentItem>(
      'repo-readme',
      `${GITHUB_API_BASE}/readme`,
      bypassCache
    );
    if (!mountedRef.current) return;
    if (res.rateLimited) setRateLimited(true);
    if (res.data?.content && res.data.encoding === 'base64') {
      setReadmeContent(decodeBase64Utf8(res.data.content));
    } else {
      setReadmeContent(null);
    }
    setReadmeLoading(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const isDesktopViewport =
      typeof window !== 'undefined' ? window.innerWidth >= 768 : true;
    const bootstrapTimer = window.setTimeout(() => {
      void loadRepoMeta(false);
      void loadDirectory('', false, isDesktopViewport);
      void loadCommits(false);
      void loadReadmeForOverview(false);
    }, 0);
    return () => {
      window.clearTimeout(bootstrapTimer);
      mountedRef.current = false;
    };
  }, [loadRepoMeta, loadDirectory, loadCommits, loadReadmeForOverview]);

  const handleRefreshAll = () => {
    clearGithubSessionCache();
    setRateLimited(false);
    void loadRepoMeta(true);
    void loadDirectory(currentPath, true, false);
    void loadCommits(true);
    void loadReadmeForOverview(true);
    if (selectedFile) {
      void loadFileContent(selectedFile, true);
    }
  };

  const handleNavigateParent = () => {
    if (!currentPath) return;
    const parts = currentPath.split('/').filter(Boolean);
    parts.pop();
    setSelectedFile(null);
    setFileText('');
    void loadDirectory(parts.join('/'));
  };

  const handleCopyFile = async () => {
    if (!fileText) return;
    try {
      await navigator.clipboard.writeText(fileText);
      setCopiedFile(true);
      window.setTimeout(() => setCopiedFile(false), 1800);
    } catch {
      // Ignore clipboard denials in sandboxed contexts
    }
  };

  const breadcrumbs = parseGithubBreadcrumbs(currentPath);
  const selectedKind = selectedFile ? detectFileKind(selectedFile.name) : null;

  return (
    <div
      data-testid="github-explorer-window"
      className={cn(
        'flex flex-col overflow-hidden bg-[var(--kc-bg-elevated)] text-[var(--kc-text-primary)]',
        mode === 'modal'
          ? 'h-[min(88vh,860px)] w-full max-w-[1220px] rounded-2xl border border-[var(--kc-border-strong)] shadow-[0_24px_80px_rgba(0,0,0,0.55)]'
          : 'min-h-[calc(100vh-140px)] w-full rounded-2xl border border-[var(--kc-border-panel)] shadow-[var(--kc-shadow-panel)]'
      )}
    >
      {/* Top macOS-Style Window Titlebar & Controls */}
      <div className="shrink-0 border-b border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)]/90 px-4 py-3.5 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Repo Identity + Live Badges */}
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-tile)] text-[var(--kc-text-primary)]">
              <Github className="h-4.5 w-4.5" strokeWidth={1.6} />
            </span>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[14.5px] font-semibold tracking-tight text-[var(--kc-text-primary)] truncate">
                  {GITHUB_OWNER} / {GITHUB_REPO}
                </span>

                <span className="inline-flex items-center rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface-tile)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--kc-text-secondary)]">
                  {repoInfo?.private ? 'Private' : 'Public'}
                </span>

                {repoInfo?.license?.spdx_id &&
                  repoInfo.license.spdx_id !== 'NOASSERTION' && (
                    <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--kc-text-secondary)]">
                      <Scale className="h-3 w-3 opacity-75" strokeWidth={1.6} />
                      <span>{repoInfo.license.spdx_id}</span>
                    </span>
                  )}
              </div>

              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11.5px] text-[var(--kc-text-muted)]">
                {repoLoading ? (
                  <span>Verbinde mit GitHub REST API …</span>
                ) : repoInfo ? (
                  <>
                    <span className="inline-flex items-center gap-1 font-mono-tabular">
                      <Star className="h-3 w-3" strokeWidth={1.6} />
                      {repoInfo.stargazers_count} Stars
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono-tabular">
                      <GitFork className="h-3 w-3" strokeWidth={1.6} />
                      {repoInfo.forks_count} Forks
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" strokeWidth={1.6} />
                      Aktualisiert {formatRelativeDateDE(repoInfo.pushed_at)}
                    </span>
                  </>
                ) : (
                  <span>Live-Repository-Vorschau (GitHub REST API)</span>
                )}
              </div>
            </div>
          </div>

          {/* Right: Refresh + External GitHub Link + Close */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRefreshAll}
              title="Live-Daten neu laden"
              aria-label="Live-Daten neu laden"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] text-[var(--kc-text-secondary)] transition-colors hover:border-[var(--kc-border-strong)] hover:text-[var(--kc-text-primary)] cursor-pointer"
            >
              <RefreshCw
                className={cn(
                  'h-4 w-4',
                  (repoLoading || contentsLoading) && 'animate-spin'
                )}
                strokeWidth={1.6}
              />
            </button>

            <a
              href={GITHUB_WEB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-tile)] px-3 text-[12.5px] font-medium text-[var(--kc-text-primary)] transition-colors hover:bg-[var(--kc-surface-tile-hover)] whitespace-nowrap"
            >
              <span>Auf GitHub öffnen</span>
              <ExternalLink className="h-3.5 w-3.5 opacity-75" strokeWidth={1.75} />
            </a>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="GitHub Explorer schließen"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--kc-btn-primary-bg)] px-3 text-[12.5px] font-semibold text-[var(--kc-btn-primary-text)] transition-colors hover:bg-[var(--kc-btn-primary-hover)] cursor-pointer"
              >
                <X className="h-4 w-4 shrink-0" strokeWidth={2} />
                <span className="hidden sm:inline">Schließen</span>
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs Bar */}
        <div
          role="tablist"
          aria-label="GitHub Explorer Ansichten"
          className="mt-3.5 flex items-center gap-1 sm:gap-1.5 overflow-x-auto pb-0.5"
        >
          {(
            [
              { id: 'code', label: 'Code & Dateien', mobileLabel: 'Code', icon: Code2 },
              { id: 'commits', label: 'Commits', mobileLabel: 'Commits', icon: GitCommitHorizontal },
              { id: 'overview', label: 'Übersicht', mobileLabel: 'Info', icon: Info },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={tab.label}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 sm:gap-2 rounded-xl px-2.5 sm:px-3.5 py-1.5 text-[12px] sm:text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                  active
                    ? 'bg-[var(--kc-nav-active-bg)] text-[var(--kc-nav-active-text)] border border-[var(--kc-border-strong)]'
                    : 'border border-transparent text-[var(--kc-text-secondary)] hover:bg-[var(--kc-surface-muted)] hover:text-[var(--kc-text-primary)]'
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                <span className="sm:hidden">{tab.mobileLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Graceful Rate-Limit / Offline Banner */}
      {(rateLimited || repoError) && (
        <div className="shrink-0 border-b border-[var(--kc-status-warn-border)] bg-[var(--kc-status-warn-bg)] px-5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
            <div className="flex items-center gap-2.5 text-[var(--kc-text-primary)]">
              <AlertCircle
                className="h-4 w-4 shrink-0 text-[var(--kc-status-warn)]"
                strokeWidth={1.75}
              />
              <span>
                {repoError ??
                  'GitHub API Rate-Limit erreicht (60 Anfragen/Stunde ohne Anmeldung). Bitte später erneut versuchen oder das Repository direkt auf GitHub öffnen.'}
              </span>
            </div>
            <a
              href={GITHUB_WEB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[var(--kc-text-primary)] underline underline-offset-2"
            >
              <span>Direkt zu GitHub</span>
              <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
            </a>
          </div>
        </div>
      )}

      {/* Main Scrollable Explorer Body */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* ==============================================================
            TAB 1: CODE & DATEIEN
           ============================================================== */}
        {activeTab === 'code' && (
          <div className="grid min-h-full grid-cols-1 md:grid-cols-12">
            {/* Left Directory Browser: on mobile (< md) hidden while viewing a file */}
            <div
              className={cn(
                'border-b border-[var(--kc-border-panel)] md:col-span-4 md:border-r md:border-b-0 flex-col',
                selectedFile ? 'hidden md:flex' : 'flex'
              )}
            >
              {/* Breadcrumb Bar */}
              <div className="flex items-center gap-1 overflow-x-auto border-b border-[var(--kc-border-subtle)] bg-[var(--kc-bg-canvas)]/45 px-4 py-2.5 text-[12px]">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    setFileText('');
                    void loadDirectory('');
                  }}
                  className={cn(
                    'rounded-md px-1.5 py-0.5 font-mono-tabular transition-colors cursor-pointer whitespace-nowrap',
                    currentPath === ''
                      ? 'font-semibold text-[var(--kc-text-primary)] bg-[var(--kc-surface-tile)]'
                      : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                  )}
                >
                  {repoInfo?.default_branch ?? 'main'}
                </button>

                {breadcrumbs.map((crumb) => (
                  <React.Fragment key={crumb.path}>
                    <ChevronRight
                      className="h-3.5 w-3.5 shrink-0 text-[var(--kc-text-muted)]"
                      strokeWidth={1.6}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFile(null);
                        setFileText('');
                        void loadDirectory(crumb.path);
                      }}
                      className="rounded-md px-1.5 py-0.5 font-mono-tabular text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)] hover:bg-[var(--kc-surface-muted)] cursor-pointer whitespace-nowrap"
                    >
                      {crumb.label}
                    </button>
                  </React.Fragment>
                ))}
              </div>

              {/* Directory Listing */}
              <div className="flex-1 p-2">
                {currentPath !== '' && (
                  <button
                    type="button"
                    onClick={handleNavigateParent}
                    className="mb-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-[var(--kc-text-secondary)] hover:bg-[var(--kc-surface-muted)] hover:text-[var(--kc-text-primary)] transition-colors cursor-pointer"
                  >
                    <CornerLeftUp className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                    <span className="font-mono-tabular">..</span>
                  </button>
                )}

                {contentsLoading ? (
                  <div className="space-y-1.5 p-2" aria-label="Dateiliste wird geladen">
                    {Array.from({ length: 8 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-8 w-full animate-pulse rounded-lg bg-[var(--kc-surface-tile)]"
                      />
                    ))}
                  </div>
                ) : contentsError ? (
                  <div className="p-4 text-[12.5px] text-[var(--kc-text-secondary)]">
                    {contentsError}
                  </div>
                ) : contents.length === 0 ? (
                  <div className="p-4 text-[12.5px] text-[var(--kc-text-muted)]">
                    Dieser Ordner enthält keine sichtbaren Dateien.
                  </div>
                ) : (
                  <ul className="space-y-0.5">
                    {contents.map((item) => {
                      const isDir = item.type === 'dir';
                      const isSelected = selectedFile?.path === item.path;
                      const kind = detectFileKind(item.name);
                      const Icon = isDir
                        ? Folder
                        : kind === 'markdown'
                          ? BookOpen
                          : kind === 'code'
                            ? FileCode2
                            : kind === 'text'
                              ? FileText
                              : File;

                      return (
                        <li key={item.path}>
                          <button
                            type="button"
                            onClick={() => {
                              if (isDir) {
                                setSelectedFile(null);
                                setFileText('');
                                void loadDirectory(item.path);
                              } else {
                                void loadFileContent(item);
                              }
                            }}
                            className={cn(
                              'flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-[12.5px] transition-colors cursor-pointer',
                              isSelected
                                ? 'bg-[var(--kc-accent-blue-soft)] text-[var(--kc-text-primary)] border border-[var(--kc-accent-blue-border)] font-medium'
                                : 'border border-transparent text-[var(--kc-text-secondary)] hover:bg-[var(--kc-surface-muted)] hover:text-[var(--kc-text-primary)]'
                            )}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <Icon
                                className={cn(
                                  'h-4 w-4 shrink-0',
                                  isDir
                                    ? 'text-[var(--kc-accent-blue)]'
                                    : 'text-[var(--kc-text-muted)]'
                                )}
                                strokeWidth={1.6}
                              />
                              <span className="truncate font-mono-tabular">
                                {item.name}
                              </span>
                            </span>
                            {!isDir && (
                              <span className="shrink-0 font-mono-tabular text-[11px] text-[var(--kc-text-muted)]">
                                {formatBytesDE(item.size)}
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            {/* Right File Preview Pane: on mobile (< md) shown ONLY when a file is open, with clear Back button */}
            <div
              className={cn(
                'md:col-span-8 flex-col min-w-0 bg-[var(--kc-bg-canvas)]/35',
                selectedFile ? 'flex' : 'hidden md:flex'
              )}
            >
              {selectedFile ? (
                <>
                  {/* Mobile Back-to-Files Bar (< md) */}
                  <div className="flex md:hidden items-center justify-between gap-2 border-b border-[var(--kc-border-subtle)] bg-[var(--kc-bg-canvas)]/80 px-4 py-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFile(null);
                        setFileText('');
                        setFileError(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-2.5 py-1 text-[12px] font-medium text-[var(--kc-text-primary)] hover:border-[var(--kc-border-strong)] transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                      <span>Alle Dateien</span>
                    </button>
                    <span className="truncate font-mono-tabular text-[11.5px] text-[var(--kc-text-muted)]">
                      {formatBytesDE(selectedFile.size)}
                    </span>
                  </div>

                  {/* File Preview Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--kc-border-subtle)] bg-[var(--kc-bg-canvas)]/60 px-4 sm:px-5 py-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText
                        className="h-4 w-4 shrink-0 text-[var(--kc-text-muted)]"
                        strokeWidth={1.6}
                      />
                      <span className="truncate font-mono-tabular text-[12.5px] font-medium text-[var(--kc-text-primary)]">
                        {selectedFile.path}
                      </span>
                      <span className="rounded-md border border-[var(--kc-border-subtle)] bg-[var(--kc-surface-tile)] px-1.5 py-0.5 font-mono-tabular text-[10.5px] text-[var(--kc-text-muted)]">
                        {formatBytesDE(selectedFile.size)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {fileText && (
                        <button
                          type="button"
                          onClick={handleCopyFile}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)] transition-colors cursor-pointer"
                        >
                          {copiedFile ? (
                            <>
                              <Check
                                className="h-3.5 w-3.5 text-[var(--kc-status-ok)]"
                                strokeWidth={2}
                              />
                              <span>Kopiert</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" strokeWidth={1.6} />
                              <span>Kopieren</span>
                            </>
                          )}
                        </button>
                      )}

                      <a
                        href={selectedFile.html_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)] transition-colors"
                      >
                        <span>GitHub</span>
                        <ExternalLink className="h-3 w-3 opacity-75" strokeWidth={1.75} />
                      </a>
                    </div>
                  </div>

                  {/* File Content */}
                  <div className="flex-1 p-5 overflow-x-auto">
                    {fileLoading ? (
                      <div className="space-y-2.5">
                        {Array.from({ length: 10 }).map((_, idx) => (
                          <div
                            key={idx}
                            className="h-4 animate-pulse rounded bg-[var(--kc-surface-tile)]"
                            style={{ width: `${62 + ((idx * 17) % 35)}%` }}
                          />
                        ))}
                      </div>
                    ) : fileError ? (
                      <div className="rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] p-5 text-[13px] text-[var(--kc-text-secondary)]">
                        {fileError}
                      </div>
                    ) : selectedKind === 'binary' ? (
                      <div className="rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] p-6 text-center">
                        <File
                          className="mx-auto h-8 w-8 text-[var(--kc-text-muted)]"
                          strokeWidth={1.5}
                        />
                        <p className="mt-3 text-[13.5px] font-medium text-[var(--kc-text-primary)]">
                          Binärdatei ({formatBytesDE(selectedFile.size)})
                        </p>
                        <p className="mt-1 text-[12.5px] text-[var(--kc-text-secondary)]">
                          Diese Datei kann nicht als Text dargestellt werden.
                        </p>
                        <a
                          href={selectedFile.html_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-bg-canvas)] px-3.5 py-2 text-[12.5px] font-medium text-[var(--kc-text-primary)] hover:border-[var(--kc-accent-blue-border)]"
                        >
                          <span>Auf GitHub ansehen</span>
                          <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </a>
                      </div>
                    ) : selectedKind === 'markdown' ? (
                      <div className="max-w-3xl">
                        <SafeMarkdownView content={fileText} />
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)] p-4">
                        <table className="w-full border-collapse font-mono-tabular text-[12px] leading-relaxed">
                          <tbody>
                            {fileText.replace(/\r\n/g, '\n').split('\n').map((line, index) => (
                              <tr key={index} className="hover:bg-[var(--kc-surface-muted)]">
                                <td className="select-none pr-4 text-right align-top text-[var(--kc-text-muted)] w-10">
                                  {index + 1}
                                </td>
                                <td className="whitespace-pre text-[var(--kc-text-primary)]">
                                  {line || ' '}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
                  <Code2
                    className="h-9 w-9 text-[var(--kc-text-muted)]"
                    strokeWidth={1.4}
                  />
                  <p className="mt-3 text-[14px] font-medium text-[var(--kc-text-primary)]">
                    Datei zur Vorschau auswählen
                  </p>
                  <p className="mt-1 max-w-sm text-[12.5px] text-[var(--kc-text-secondary)]">
                    Klicke links auf eine Datei wie{' '}
                    <span className="font-mono-tabular text-[var(--kc-text-primary)]">
                      README.md
                    </span>
                    ,{' '}
                    <span className="font-mono-tabular text-[var(--kc-text-primary)]">
                      LICENSE
                    </span>{' '}
                    oder eine Quellcode-Datei, um sie direkt hier zu lesen.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==============================================================
            TAB 2: COMMITS (LETZTE 10 LIVE-COMMITS)
           ============================================================== */}
        {activeTab === 'commits' && (
          <div className="p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-[15px] font-semibold text-[var(--kc-text-primary)]">
                  Letzte Commits ({repoInfo?.default_branch ?? 'main'})
                </h3>
                <p className="text-[12.5px] text-[var(--kc-text-secondary)]">
                  Live-Historie direkt aus der offiziellen GitHub REST API.
                </p>
              </div>
            </div>

            {commitsLoading ? (
              <div className="space-y-2.5">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-16 w-full animate-pulse rounded-xl bg-[var(--kc-surface-tile)]"
                  />
                ))}
              </div>
            ) : commitsError ? (
              <div className="rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] p-5 text-[13px] text-[var(--kc-text-secondary)]">
                {commitsError}
              </div>
            ) : commits.length === 0 ? (
              <div className="rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] p-5 text-[13px] text-[var(--kc-text-muted)]">
                Keine Commits gefunden.
              </div>
            ) : (
              <ul className="space-y-2">
                {commits.map((entry) => {
                  const [firstLine, ...rest] = entry.commit.message.split('\n');
                  const body = rest.join('\n').trim();
                  const authorName =
                    entry.author?.login ?? entry.commit.author?.name ?? 'Unbekannt';
                  const commitDate = entry.commit.author?.date ?? '';
                  const shortSha = entry.sha.slice(0, 7);

                  return (
                    <li
                      key={entry.sha}
                      className="rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-4 py-3.5 transition-colors hover:border-[var(--kc-border-strong)]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="text-[13.5px] font-medium text-[var(--kc-text-primary)]">
                            {firstLine}
                          </div>
                          {body && (
                            <p className="mt-1 line-clamp-2 text-[12px] text-[var(--kc-text-secondary)]">
                              {body}
                            </p>
                          )}
                          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[var(--kc-text-muted)]">
                            <span className="font-medium text-[var(--kc-text-secondary)]">
                              {authorName}
                            </span>
                            {commitDate && (
                              <span>{formatRelativeDateDE(commitDate)}</span>
                            )}
                          </div>
                        </div>

                        <a
                          href={entry.html_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--kc-border-strong)] bg-[var(--kc-bg-canvas)] px-2.5 py-1 font-mono-tabular text-[11.5px] text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)] shrink-0"
                        >
                          <span>{shortSha}</span>
                          <ExternalLink className="h-3 w-3 opacity-75" strokeWidth={1.75} />
                        </a>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {/* ==============================================================
            TAB 3: ÜBERSICHT (LIVE-METADATEN & README)
           ============================================================== */}
        {activeTab === 'overview' && (
          <div className="p-5 space-y-6">
            {repoInfo ? (
              <>
                <div className="rounded-2xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] p-5">
                  <h3 className="text-[16px] font-semibold text-[var(--kc-text-primary)]">
                    {repoInfo.full_name}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                    {repoInfo.description ||
                      'Offizielles Open-Source-Repository des unabhängigen CADKit-Projekts.'}
                  </p>

                  <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-[var(--kc-border-subtle)] bg-[var(--kc-bg-canvas)] p-3.5">
                      <div className="text-[11px] uppercase tracking-[0.07em] text-[var(--kc-text-muted)]">
                        Stars
                      </div>
                      <div className="mt-1 font-mono-tabular text-[18px] font-semibold text-[var(--kc-text-primary)]">
                        {repoInfo.stargazers_count}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[var(--kc-border-subtle)] bg-[var(--kc-bg-canvas)] p-3.5">
                      <div className="text-[11px] uppercase tracking-[0.07em] text-[var(--kc-text-muted)]">
                        Forks
                      </div>
                      <div className="mt-1 font-mono-tabular text-[18px] font-semibold text-[var(--kc-text-primary)]">
                        {repoInfo.forks_count}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[var(--kc-border-subtle)] bg-[var(--kc-bg-canvas)] p-3.5">
                      <div className="text-[11px] uppercase tracking-[0.07em] text-[var(--kc-text-muted)]">
                        Offene Issues
                      </div>
                      <div className="mt-1 font-mono-tabular text-[18px] font-semibold text-[var(--kc-text-primary)]">
                        {repoInfo.open_issues_count}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[var(--kc-border-subtle)] bg-[var(--kc-bg-canvas)] p-3.5">
                      <div className="text-[11px] uppercase tracking-[0.07em] text-[var(--kc-text-muted)]">
                        Branch
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 font-mono-tabular text-[15px] font-semibold text-[var(--kc-text-primary)]">
                        <GitBranch className="h-3.5 w-3.5 text-[var(--kc-accent-blue)]" />
                        <span>{repoInfo.default_branch}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {readmeLoading ? (
                  <div className="space-y-2.5 rounded-2xl border border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)]/50 p-5">
                    {Array.from({ length: 6 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-4 animate-pulse rounded bg-[var(--kc-surface-tile)]"
                        style={{ width: `${65 + ((idx * 13) % 30)}%` }}
                      />
                    ))}
                  </div>
                ) : readmeContent ? (
                  <div className="rounded-2xl border border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)]/50 p-6">
                    <div className="mb-4 flex items-center gap-2 border-b border-[var(--kc-border-subtle)] pb-2.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-text-muted)]">
                      <BookOpen className="h-3.5 w-3.5" strokeWidth={1.6} />
                      <span>README.md</span>
                    </div>
                    <SafeMarkdownView content={readmeContent} />
                  </div>
                ) : null}
              </>
            ) : repoLoading ? (
              <div className="space-y-3">
                <div className="h-36 w-full animate-pulse rounded-2xl bg-[var(--kc-surface-tile)]" />
                <div className="h-48 w-full animate-pulse rounded-2xl bg-[var(--kc-surface-tile)]" />
              </div>
            ) : (
              <div className="rounded-2xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] p-6 text-[13.5px] text-[var(--kc-text-secondary)]">
                Repository-Metadaten konnten aktuell nicht geladen werden. Öffne{' '}
                <a
                  href={GITHUB_WEB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[var(--kc-text-primary)] underline underline-offset-2"
                >
                  {GITHUB_OWNER}/{GITHUB_REPO}
                </a>{' '}
                direkt auf GitHub.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface GitHubExplorerModalProps {
  open: boolean;
  onClose: () => void;
}

export function GitHubExplorerModal({
  open,
  onClose,
}: GitHubExplorerModalProps) {
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="CADKit In-App GitHub Repository Explorer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          onClick={onClose}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/65 p-3 sm:p-6 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[1220px]"
          >
            <GitHubExplorerView onClose={onClose} mode="modal" />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
