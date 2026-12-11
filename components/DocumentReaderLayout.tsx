'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Sun,
  Moon,
  List,
  ChevronDown,
  Info,
  AlertTriangle,
  ShieldCheck,
  BookOpen,
} from 'lucide-react';
import { KitCadLogo } from '@/components/KitCadLogo';
import { useTheme } from '@/components/ThemeProvider';
import { useAppTransition } from '@/components/AppTransitionProvider';
import { cn } from '@/lib/utils';

export interface DocChapterItem {
  id: string;
  number?: string;
  title: string;
  children?: { id: string; title: string }[];
}

interface DocumentReaderLayoutProps {
  title: string;
  shortTitle?: string;
  categoryBadge: string;
  subtitle: string;
  metaLine?: string;
  chapters: DocChapterItem[];
  children: React.ReactNode;
}

/**
 * Reusable Fullscreen Documentation Mode (Apple / Stripe / Linear Docs aesthetic).
 * Mounted on `/prinzipien` and `/wiki`, where AppShell hides the Hub Navbar & Hub Footer
 * so the document owns 100% of the viewport.
 */
export function DocumentReaderLayout({
  title,
  shortTitle,
  categoryBadge,
  subtitle,
  metaLine,
  chapters,
  children,
}: DocumentReaderLayoutProps) {
  const { theme, toggleTheme } = useTheme();
  const { navigate, githubExplorerOpen } = useAppTransition();
  const [activeId, setActiveId] = useState<string>(chapters[0]?.id ?? '');
  const [mobileTocOpen, setMobileTocOpen] = useState(false);

  const handleClose = useCallback(() => {
    navigate('/');
  }, [navigate]);

  // Escape closes Document Mode and returns to '/' (guarded when GitHub Explorer modal is open)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !githubExplorerOpen) {
        if (mobileTocOpen) {
          setMobileTocOpen(false);
          return;
        }
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleClose, githubExplorerOpen, mobileTocOpen]);

  // Live Scroll-Spy across all chapter and subchapter anchors
  useEffect(() => {
    const allIds = chapters.flatMap((c) => [
      c.id,
      ...(c.children?.map((sub) => sub.id) ?? []),
    ]);
    const elements = allIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const updateActiveFromScroll = () => {
      const offset = 128;
      let current = elements[0].id;
      for (const el of elements) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= offset) {
          current = el.id;
        } else {
          break;
        }
      }
      setActiveId(current);
    };

    const observer = new IntersectionObserver(
      () => {
        updateActiveFromScroll();
      },
      {
        rootMargin: '-96px 0px -65% 0px',
        threshold: [0, 0.25, 1],
      }
    );

    elements.forEach((el) => observer.observe(el));
    window.addEventListener('scroll', updateActiveFromScroll, { passive: true });
    updateActiveFromScroll();

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', updateActiveFromScroll);
    };
  }, [chapters]);

  const scrollToSection = (id: string) => {
    setMobileTocOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveId(id);
    }
  };

  return (
    <div
      data-testid="document-reader-mode"
      className="min-h-screen w-full bg-[var(--kc-bg-canvas)] text-[var(--kc-text-primary)] flex flex-col"
    >
      {/* Slim Sticky Document Topbar */}
      <header className="sticky top-0 z-40 w-full border-b border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[60px] max-w-[1360px] items-center justify-between gap-2.5 sm:gap-4 px-3.5 sm:px-6 lg:px-8">
          {/* Left: Subtle CK Signet + Document Title + Category Badge */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={handleClose}
              aria-label="Zurück zur CADKit Übersicht"
              className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg px-1 sm:px-1.5 transition-opacity hover:opacity-80 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <KitCadLogo size={17} />
            </button>
            <span
              aria-hidden="true"
              className="h-4 w-px shrink-0 bg-[var(--kc-border-strong)]"
            />
            <span className="min-w-0 flex-1 truncate text-[14px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
              {shortTitle ? (
                <>
                  <span className="sm:hidden">{shortTitle}</span>
                  <span className="hidden sm:inline">{title}</span>
                </>
              ) : (
                title
              )}
            </span>
            <span className="hidden md:inline-flex items-center rounded-full border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--kc-text-secondary)] whitespace-nowrap shrink-0">
              {categoryBadge}
            </span>
          </div>

          {/* Right: Theme Toggle + Compact Mobile / Full Desktop Close Button */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Zum hellen Modus wechseln'
                  : 'Zum dunklen Modus wechseln'
              }
              title={theme === 'dark' ? 'Heller Modus' : 'Dunkler Modus'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] text-[var(--kc-text-secondary)] transition-colors hover:border-[var(--kc-border-strong)] hover:text-[var(--kc-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <Moon className="h-4 w-4" strokeWidth={1.5} />
              )}
            </button>

            <button
              type="button"
              onClick={handleClose}
              aria-label="Dokument schließen"
              className="inline-flex h-9 items-center gap-1.5 sm:gap-2 rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-btn-primary-bg)] px-2.5 sm:px-3.5 text-[12.5px] sm:text-[13px] font-semibold text-[var(--kc-btn-primary-text)] transition-colors hover:bg-[var(--kc-btn-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 whitespace-nowrap cursor-pointer"
            >
              <X className="h-4 w-4 shrink-0" strokeWidth={2} />
              <span className="sm:hidden">Schließen</span>
              <span className="hidden sm:inline">Dokument schließen</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Collapsible TOC Drawer Bar */}
      <div className="lg:hidden sticky top-[60px] z-30 border-b border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)]/95 backdrop-blur-lg">
        <div className="mx-auto max-w-[1360px] px-4 py-2.5 sm:px-6">
          <button
            type="button"
            onClick={() => setMobileTocOpen((prev) => !prev)}
            aria-expanded={mobileTocOpen}
            className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-3.5 py-2 text-[13px] font-medium text-[var(--kc-text-primary)] cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <List className="h-4 w-4 shrink-0 text-[var(--kc-text-secondary)]" strokeWidth={1.6} />
              <span className="truncate">Inhaltsverzeichnis</span>
            </span>
            <ChevronDown
              className={cn(
                'h-4 w-4 shrink-0 text-[var(--kc-text-secondary)] transition-transform duration-200',
                mobileTocOpen && 'rotate-180'
              )}
              strokeWidth={1.75}
            />
          </button>

          <AnimatePresence>
            {mobileTocOpen && (
              <motion.nav
                aria-label="Kapitelübersicht Mobil"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="overflow-hidden"
              >
                <ul className="mt-2 space-y-1 pb-1">
                  {chapters.map((chapter) => {
                    const isActive =
                      activeId === chapter.id ||
                      chapter.children?.some((sub) => sub.id === activeId);
                    return (
                      <li key={chapter.id}>
                        <button
                          type="button"
                          onClick={() => scrollToSection(chapter.id)}
                          className={cn(
                            'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] transition-colors cursor-pointer',
                            isActive
                              ? 'bg-[var(--kc-accent-blue-soft)] font-medium text-[var(--kc-text-primary)]'
                              : 'text-[var(--kc-text-secondary)] hover:bg-[var(--kc-surface-muted)] hover:text-[var(--kc-text-primary)]'
                          )}
                        >
                          {chapter.number && (
                            <span className="font-mono-tabular text-[11px] text-[var(--kc-text-muted)]">
                              {chapter.number}
                            </span>
                          )}
                          <span className="truncate">{chapter.title}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </motion.nav>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Main 2-Column Document Reading Area */}
      <div className="mx-auto flex w-full max-w-[1360px] flex-1 gap-10 px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        {/* Sticky Left Chapter Sidebar (Desktop) */}
        <aside className="hidden lg:block w-68 shrink-0">
          <div className="sticky top-[88px] max-h-[calc(100vh-116px)] overflow-y-auto pr-3">
            <div className="mb-3 flex items-center gap-2 px-3 text-[11px] font-semibold uppercase tracking-[0.09em] text-[var(--kc-text-muted)]">
              <BookOpen className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>Kapitelübersicht</span>
            </div>

            <nav aria-label="Dokument-Kapitel" className="space-y-1">
              {chapters.map((chapter) => {
                const isSelfActive = activeId === chapter.id;
                const isChildActive =
                  chapter.children?.some((sub) => sub.id === activeId) ?? false;
                const isActive = isSelfActive || isChildActive;

                return (
                  <div key={chapter.id}>
                    <button
                      type="button"
                      onClick={() => scrollToSection(chapter.id)}
                      aria-current={isSelfActive ? 'location' : undefined}
                      className={cn(
                        'group flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] leading-snug transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                        isActive
                          ? 'bg-[var(--kc-surface-tile)] font-medium text-[var(--kc-text-primary)] border border-[var(--kc-border-strong)]'
                          : 'border border-transparent text-[var(--kc-text-secondary)] hover:bg-[var(--kc-surface-muted)] hover:text-[var(--kc-text-primary)]'
                      )}
                    >
                      {chapter.number && (
                        <span
                          className={cn(
                            'mt-0.5 font-mono-tabular text-[11px] shrink-0',
                            isActive
                              ? 'text-[var(--kc-accent-blue)] font-semibold'
                              : 'text-[var(--kc-text-muted)]'
                          )}
                        >
                          {chapter.number}
                        </span>
                      )}
                      <span>{chapter.title}</span>
                    </button>

                    {chapter.children && chapter.children.length > 0 && (
                      <ul className="mt-1 ml-5 space-y-0.5 border-l border-[var(--kc-border-subtle)] pl-3">
                        {chapter.children.map((sub) => {
                          const subActive = activeId === sub.id;
                          return (
                            <li key={sub.id}>
                              <button
                                type="button"
                                onClick={() => scrollToSection(sub.id)}
                                className={cn(
                                  'w-full rounded-lg px-2.5 py-1.5 text-left text-[12px] transition-colors cursor-pointer',
                                  subActive
                                    ? 'font-medium text-[var(--kc-accent-blue)] bg-[var(--kc-accent-blue-soft)]'
                                    : 'text-[var(--kc-text-muted)] hover:text-[var(--kc-text-primary)]'
                                )}
                              >
                                {sub.title}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                );
              })}
            </nav>

            <div className="mt-8 rounded-xl border border-[var(--kc-border-subtle)] bg-[var(--kc-surface-tile)] p-3.5 text-[11.5px] leading-relaxed text-[var(--kc-text-muted)]">
              Drücke{' '}
              <kbd className="rounded border border-[var(--kc-border-strong)] bg-[var(--kc-bg-canvas)] px-1.5 py-0.5 font-mono-tabular text-[10.5px] text-[var(--kc-text-secondary)]">
                Esc
              </kbd>{' '}
              um jederzeit zum CADKit-Hub zurückzukehren.
            </div>
          </div>
        </aside>

        {/* Long-Form Editorial Content Area */}
        <main className="min-w-0 flex-1">
          <article className="mx-auto max-w-3xl">
            {/* Document Header */}
            <header className="border-b border-[var(--kc-border-panel)] pb-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-3 py-1 text-[11.5px] font-medium text-[var(--kc-text-secondary)]">
                <span>{categoryBadge}</span>
                {metaLine && (
                  <>
                    <span aria-hidden="true" className="text-[var(--kc-text-muted)]">
                      ·
                    </span>
                    <span className="text-[var(--kc-text-muted)]">{metaLine}</span>
                  </>
                )}
              </div>

              <h1 className="mt-4 text-balance text-3xl font-semibold tracking-[-0.025em] text-[var(--kc-text-primary)] sm:text-[38px] sm:leading-[1.15]">
                {title}
              </h1>

              <p className="mt-4 text-[15.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                {subtitle}
              </p>
            </header>

            {/* Structured Document Body */}
            <div className="mt-10 space-y-12">{children}</div>

            {/* Subtle Document Footer Strip */}
            <footer className="mt-16 flex flex-col items-start justify-between gap-4 border-t border-[var(--kc-border-panel)] pt-6 text-[12.5px] text-[var(--kc-text-muted)] sm:flex-row sm:items-center">
              <div className="flex items-center gap-2">
                <KitCadLogo size={13} />
                <span>CADKit Dokumentation · Unabhängiges Community-Projekt</span>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-3 py-1.5 text-[12px] font-medium text-[var(--kc-text-primary)] transition-colors hover:border-[var(--kc-border-strong)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Dokument schließen</span>
              </button>
            </footer>
          </article>
        </main>
      </div>
    </div>
  );
}

interface DocCalloutProps {
  tone?: 'info' | 'warn' | 'ok';
  title: string;
  children: React.ReactNode;
}

/**
 * Clean all-around hairline callout box (no thick left accent stripes).
 */
export function DocCallout({
  tone = 'info',
  title,
  children,
}: DocCalloutProps) {
  const Icon =
    tone === 'warn' ? AlertTriangle : tone === 'ok' ? ShieldCheck : Info;

  const styleMap = {
    info: {
      borderColor: 'var(--kc-accent-blue-border)',
      backgroundColor: 'var(--kc-accent-blue-soft)',
      iconColor: 'var(--kc-accent-blue)',
    },
    warn: {
      borderColor: 'var(--kc-status-warn-border)',
      backgroundColor: 'var(--kc-status-warn-bg)',
      iconColor: 'var(--kc-status-warn)',
    },
    ok: {
      borderColor: 'var(--kc-status-ok-border)',
      backgroundColor: 'var(--kc-status-ok-bg)',
      iconColor: 'var(--kc-status-ok)',
    },
  }[tone];

  return (
    <div
      className="rounded-2xl border p-5"
      style={{
        borderColor: styleMap.borderColor,
        backgroundColor: styleMap.backgroundColor,
      }}
    >
      <div className="flex items-start gap-3.5">
        <span
          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border bg-[var(--kc-bg-canvas)]/70"
          style={{
            borderColor: styleMap.borderColor,
            color: styleMap.iconColor,
          }}
        >
          <Icon className="h-4 w-4" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[14px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
            {title}
          </h3>
          <div className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--kc-text-secondary)]">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
