'use client';

import React, { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Menu,
  Moon,
  Sun,
  X,
  Info,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import { KitCadLogo } from '@/components/KitCadLogo';
import { useTheme } from '@/components/ThemeProvider';
import { useAppTransition } from '@/components/AppTransitionProvider';
import { cn } from '@/lib/utils';

export interface GuideNavItem {
  id: string;
  label: string;
  shortLabel?: string;
  icon?: React.ReactNode;
  accentColor?: string;
  badge?: string;
}

export interface GuideNavGroup {
  id: string;
  label: string;
  items: GuideNavItem[];
}

interface GuideShellLayoutProps {
  areaTitle: string;
  shortTitle: string;
  areaSubtitle?: string;
  groups: GuideNavGroup[];
  activeId: string;
  onSelect: (id: string) => void;
  children: React.ReactNode;
}

export function GuideShellLayout({
  areaTitle,
  shortTitle,
  areaSubtitle,
  groups,
  activeId,
  onSelect,
  children,
}: GuideShellLayoutProps) {
  const { theme, toggleTheme } = useTheme();
  const { navigate, githubExplorerOpen } = useAppTransition();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement | null>(null);

  const activeItem = groups
    .flatMap((group) => group.items)
    .find((item) => item.id === activeId);

  // Scroll cleanly to top whenever active section changes (via sidebar or in-page buttons)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    if (contentRef.current) {
      contentRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [activeId]);

  const handleSelectItem = (id: string) => {
    onSelect(id);
    setDrawerOpen(false);
  };

  // Global Esc shortcut: closes drawer first, or returns to CADKit Hub (guarded when GitHub modal is open)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (githubExplorerOpen) return;

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        target.blur();
        return;
      }

      if (drawerOpen) {
        setDrawerOpen(false);
        return;
      }
      navigate('/');
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [drawerOpen, githubExplorerOpen, navigate]);

  const renderSidebarNavigation = () => (
    <div className="flex h-full flex-col">
      {/* Top Exit Link + Brand Header */}
      <div className="border-b border-[var(--kc-border-subtle)] px-4 pb-4 pt-5">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="group inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-medium text-[var(--kc-text-muted)] transition-colors hover:bg-[var(--kc-surface-muted)] hover:text-[var(--kc-text-primary)] cursor-pointer"
        >
          <ArrowLeft
            className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5"
            strokeWidth={1.75}
          />
          <span>Zurück zu CADKit</span>
        </button>

        <div className="mt-3.5 flex items-center gap-2.5 px-2">
          <div className="flex h-8 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-tile)]">
            <KitCadLogo size={17} />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[14.5px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
              {areaTitle}
            </div>
            {areaSubtitle && (
              <div className="truncate text-[11px] text-[var(--kc-text-muted)]">
                {areaSubtitle}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Grouped Navigation Sections */}
      <nav
        aria-label={`${areaTitle} Navigation`}
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
      >
        {groups.map((group) => (
          <div key={group.id}>
            <div className="px-2.5 pb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[var(--kc-text-muted)]">
              {group.label}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const isActive = item.id === activeId;
                const indicatorColor = item.accentColor ?? 'var(--kc-accent-blue)';
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectItem(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'relative flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[12.5px] leading-snug transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                        isActive
                          ? 'bg-[var(--kc-surface-tile)] font-medium text-[var(--kc-text-primary)]'
                          : 'text-[var(--kc-text-secondary)] hover:bg-[var(--kc-surface-muted)] hover:text-[var(--kc-text-primary)]'
                      )}
                    >
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full"
                          style={{ backgroundColor: indicatorColor }}
                        />
                      )}
                      {item.icon && (
                        <span
                          className={cn(
                            'flex h-4 w-4 shrink-0 items-center justify-center transition-colors',
                            !isActive && 'opacity-75'
                          )}
                          style={
                            isActive && item.accentColor
                              ? { color: item.accentColor }
                              : undefined
                          }
                        >
                          {item.icon}
                        </span>
                      )}
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {item.badge && (
                        <span className="shrink-0 rounded-md border border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)]/70 px-1.5 py-0.5 font-mono-tabular text-[10px] font-medium text-[var(--kc-text-muted)]">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Subtle Keyboard Hint Footer */}
      <div className="border-t border-[var(--kc-border-subtle)] px-5 py-3 text-[11px] text-[var(--kc-text-muted)] flex items-center justify-between">
        <span>Vollbild-Guide</span>
        <span className="inline-flex items-center gap-1">
          <kbd className="rounded border border-[var(--kc-border-strong)] bg-[var(--kc-surface-tile)] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[var(--kc-text-secondary)]">
            Esc
          </kbd>
          <span>Beenden</span>
        </span>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full bg-[var(--kc-bg-canvas)] text-[var(--kc-text-primary)] flex">
      {/* Desktop Permanent Left Sidebar */}
      <aside className="hidden lg:flex w-[296px] shrink-0 flex-col border-r border-[var(--kc-border-panel)] bg-[var(--kc-bg-elevated)]/70 sticky top-0 h-screen">
        {renderSidebarNavigation()}
      </aside>

      {/* Mobile Slide-Over Navigation Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label={`${areaTitle} Menü`}>
            <motion.button
              type="button"
              aria-label="Menü schließen"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs cursor-pointer"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 flex h-full w-[290px] max-w-[85vw] flex-col border-r border-[var(--kc-border-panel)] bg-[var(--kc-bg-elevated)] shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Navigation schließen"
                className="absolute right-3 top-4 flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
              {renderSidebarNavigation()}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div ref={contentRef} className="min-w-0 flex-1 flex flex-col">
        {/* Slim Unobtrusive Top Utility Bar */}
        <header className="sticky top-0 z-30 flex h-13 items-center justify-between gap-2 border-b border-[var(--kc-border-subtle)] bg-[var(--kc-bg-canvas)]/88 px-3 sm:px-6 backdrop-blur-xl">
          {/* Left: Mobile Drawer Trigger + Readable Short Title (Desktop shows subtle breadcrumb) */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Seitenmenü öffnen"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)] lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" strokeWidth={1.75} />
            </button>

            <div className="flex min-w-0 flex-1 items-center gap-2 lg:hidden">
              <KitCadLogo size={14} className="shrink-0" />
              <span className="truncate text-[13.5px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                {activeItem?.shortLabel ?? shortTitle}
              </span>
            </div>

            <div className="hidden lg:flex min-w-0 items-center gap-2 text-[12.5px] text-[var(--kc-text-muted)]">
              <span>{areaTitle}</span>
              <span aria-hidden="true">/</span>
              <span className="truncate font-medium text-[var(--kc-text-primary)]">
                {activeItem?.label ?? shortTitle}
              </span>
            </div>
          </div>

          {/* Right: Theme Toggle & Compact Close Button */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'In den Light Mode wechseln'
                  : 'In den Dark Mode wechseln'
              }
              title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] text-[var(--kc-text-secondary)] transition-colors hover:border-[var(--kc-border-strong)] hover:text-[var(--kc-text-primary)] cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" strokeWidth={1.75} />
              ) : (
                <Moon className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('/')}
              aria-label="Zurück zu CADKit"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-2.5 text-[12px] font-medium text-[var(--kc-text-secondary)] transition-colors hover:border-[var(--kc-border-strong)] hover:text-[var(--kc-text-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
              <span className="hidden sm:inline">Schließen</span>
            </button>
          </div>
        </header>

        {/* Active View Content */}
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}

interface GuideCalloutProps {
  tone?: 'info' | 'warn' | 'ok' | 'danger';
  title: string;
  children: React.ReactNode;
  className?: string;
}

export function GuideCallout({
  tone = 'info',
  title,
  children,
  className,
}: GuideCalloutProps) {
  const styles = {
    info: {
      border: 'border-[var(--kc-accent-blue-border)]',
      bg: 'bg-[var(--kc-accent-blue-soft)]',
      iconColor: 'text-[var(--kc-accent-blue)]',
      Icon: Info,
    },
    warn: {
      border: 'border-[var(--kc-status-warn-border)]',
      bg: 'bg-[var(--kc-status-warn-bg)]',
      iconColor: 'text-[var(--kc-status-warn)]',
      Icon: AlertTriangle,
    },
    ok: {
      border: 'border-[var(--kc-status-ok-border)]',
      bg: 'bg-[var(--kc-status-ok-bg)]',
      iconColor: 'text-[var(--kc-status-ok)]',
      Icon: CheckCircle2,
    },
    danger: {
      border: 'border-[var(--kc-status-danger-border)]',
      bg: 'bg-[var(--kc-status-danger-bg)]',
      iconColor: 'text-[var(--kc-status-danger)]',
      Icon: ShieldAlert,
    },
  }[tone];

  const Icon = styles.Icon;

  return (
    <div
      className={cn(
        'rounded-2xl border p-4 sm:p-5',
        styles.border,
        styles.bg,
        className
      )}
    >
      <div className="flex items-start gap-3">
        <Icon
          className={cn('mt-0.5 h-4 w-4 shrink-0', styles.iconColor)}
          strokeWidth={1.8}
        />
        <div className="min-w-0 space-y-1">
          <div className="text-[13.5px] font-semibold text-[var(--kc-text-primary)]">
            {title}
          </div>
          <div className="text-[13px] leading-relaxed text-[var(--kc-text-secondary)]">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
