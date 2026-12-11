'use client';

import React, { useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import {
  LayoutGrid,
  Map,
  Calculator,
  PhoneCall,
  ClipboardList,
  Compass,
  BookOpen,
  ShieldCheck,
  ChevronDown,
  Wrench,
  Sun,
  Moon,
  Github,
  Settings,
  Menu,
  X,
  ArrowUpRight,
} from 'lucide-react';
import { KitCadLogo } from '@/components/KitCadLogo';
import { useTheme } from '@/components/ThemeProvider';
import {
  TransitionLink,
  useAppTransition,
} from '@/components/AppTransitionProvider';
import { cn } from '@/lib/utils';

const MINITOOL_ITEMS = [
  {
    href: '/map',
    label: 'CADKit Map',
    description: 'Realbau-GIS, 90-%-Polygon-Wächter & Live-OSM-Wachen',
    icon: Map,
  },
  {
    href: '/calc',
    label: 'CADKit Calc',
    description: 'Insolvenzgrenze, Modulslots & Doppelleitungs-Schlauchrechner',
    icon: Calculator,
  },
  {
    href: '/notruf',
    label: 'CADKit Notruf',
    description: 'Interaktive Notrufabfrage, Chat-Bausteine, Checkliste & Red Flags',
    icon: PhoneCall,
  },
  {
    href: '/bestand',
    label: 'CADKit Bestand',
    description: 'Wachen- & Fahrzeugbestand per Strg+A Copy-Paste auswerten',
    icon: ClipboardList,
  },
  {
    href: '/wachplaner',
    label: 'CADKit Wachplaner',
    description: 'Standort- & Fahrzeugplaner mit Lücken-Finder und Stellplatz-Konzept',
    icon: Compass,
  },
] as const;

export function Navbar() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { openGithubExplorer, openSettingsModal } = useAppTransition();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [minitoolsOpen, setMinitoolsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const isOverviewActive = pathname === '/';
  const isMinitoolActive =
    pathname.startsWith('/map') ||
    pathname.startsWith('/calc') ||
    pathname.startsWith('/notruf') ||
    pathname.startsWith('/bestand') ||
    pathname.startsWith('/wachplaner');
  const isWikiActive = pathname.startsWith('/wiki');
  const isPrinciplesActive = pathname.startsWith('/prinzipien');

  // Soft top scroll gradient (never a hard bar or border-b)
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close Minitools dropdown on click outside or Escape
  useEffect(() => {
    if (!minitoolsOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setMinitoolsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMinitoolsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [minitoolsOpen]);

  const handleOpenGithub = () => {
    setMinitoolsOpen(false);
    setMobileMenuOpen(false);
    openGithubExplorer();
  };

  const handleOpenSettings = () => {
    setMinitoolsOpen(false);
    setMobileMenuOpen(false);
    openSettingsModal();
  };

  return (
    <header className="fixed top-0 inset-x-0 z-50 pointer-events-none">
      {/* Top scroll fade (h-24, fully opaque at top in #090B0E / #F8FAFC, softly fading out below) */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-x-0 top-0 h-24 transition-opacity duration-200',
          theme === 'dark'
            ? 'bg-[linear-gradient(180deg,#090B0E_0%,#090B0E_48%,rgba(9,11,14,0.82)_74%,rgba(9,11,14,0)_100%)]'
            : 'bg-[linear-gradient(180deg,#F8FAFC_0%,#F8FAFC_48%,rgba(248,250,252,0.82)_74%,rgba(248,250,252,0)_100%)]',
          scrolled ? 'opacity-100' : 'opacity-0'
        )}
      />

      <div className="relative mx-auto flex h-[74px] max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left Floating Island: CADKit CK-Logo + Wordmark + Independent Tools */}
        <TransitionLink
          href="/"
          onClick={() => {
            setMinitoolsOpen(false);
            setMobileMenuOpen(false);
          }}
          className="pointer-events-auto group inline-flex items-center gap-2.5 rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface-pill-nav)] px-3.5 py-2 backdrop-blur-xl shadow-[var(--kc-shadow-nav)] whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-[var(--kc-text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          aria-label="CADKit Startseite"
        >
          <KitCadLogo
            size={18}
            className="transition-opacity group-hover:opacity-85"
          />
          <span className="text-[14.5px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
            CADKit
          </span>
          <span
            aria-hidden="true"
            className="hidden sm:inline-block h-3.5 w-px bg-[var(--kc-border-strong)]"
          />
          <span className="hidden sm:inline text-[11.5px] font-medium text-[var(--kc-text-secondary)]">
            Independent Tools
          </span>
        </TransitionLink>

        {/* Center Floating Pill Navigation */}
        <nav
          aria-label="Hauptnavigation"
          className="pointer-events-auto hidden md:flex items-center gap-1 p-1.5 kc-pill-nav backdrop-blur-xl"
        >
          {/* 1. Übersicht */}
          <TransitionLink
            href="/"
            onClick={() => setMinitoolsOpen(false)}
            aria-current={isOverviewActive ? 'page' : undefined}
            className={cn(
              'relative inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
              isOverviewActive
                ? 'text-[var(--kc-nav-active-text)]'
                : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
            )}
          >
            {isOverviewActive && (
              <motion.span
                layoutId="navbar-active-pill"
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                className="absolute inset-0 rounded-full bg-[var(--kc-nav-active-bg)] shadow-xs"
              />
            )}
            <LayoutGrid
              className="relative z-10 h-3.5 w-3.5 shrink-0"
              strokeWidth={1.5}
            />
            <span className="relative z-10">Übersicht</span>
          </TransitionLink>

          {/* 2. Minitools Dropdown */}
          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setMinitoolsOpen((prev) => !prev)}
              aria-expanded={minitoolsOpen}
              aria-haspopup="menu"
              className={cn(
                'relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                isMinitoolActive
                  ? 'text-[var(--kc-nav-active-text)]'
                  : minitoolsOpen
                    ? 'text-[var(--kc-text-primary)] bg-[var(--kc-surface-muted)]'
                    : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
              )}
            >
              {isMinitoolActive && (
                <motion.span
                  layoutId="navbar-active-pill"
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  className="absolute inset-0 rounded-full bg-[var(--kc-nav-active-bg)] shadow-xs"
                />
              )}
              <Wrench
                className="relative z-10 h-3.5 w-3.5 shrink-0"
                strokeWidth={1.5}
              />
              <span className="relative z-10">Minitools</span>
              <ChevronDown
                className={cn(
                  'relative z-10 h-3.5 w-3.5 shrink-0 opacity-75 transition-transform duration-200',
                  minitoolsOpen && 'rotate-180'
                )}
                strokeWidth={1.75}
              />
            </button>

            <AnimatePresence>
              {minitoolsOpen && (
                <motion.div
                  role="menu"
                  aria-label="Minitools Auswahl"
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.98 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className={cn(
                    'absolute left-1/2 top-[calc(100%+12px)] w-[324px] -translate-x-1/2 rounded-2xl border border-[var(--kc-border-strong)] p-2 backdrop-blur-2xl shadow-[0_18px_48px_rgba(0,0,0,0.45)]',
                    theme === 'dark' ? 'bg-[#11151E]/96' : 'bg-white/97'
                  )}
                >
                  <div className="px-2.5 pt-1 pb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-text-muted)]">
                    Verfügbare Minitools
                  </div>
                  <div className="flex flex-col gap-1">
                    {MINITOOL_ITEMS.map((tool) => {
                      const Icon = tool.icon;
                      const active = pathname.startsWith(tool.href);
                      return (
                        <TransitionLink
                          key={tool.href}
                          href={tool.href}
                          role="menuitem"
                          onClick={() => setMinitoolsOpen(false)}
                          className={cn(
                            'group flex items-start gap-3 rounded-xl px-3 py-2.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                            active
                              ? 'bg-[var(--kc-accent-blue-soft)] border border-[var(--kc-accent-blue-border)]'
                              : 'border border-transparent hover:bg-[var(--kc-surface-muted)]'
                          )}
                        >
                          <span
                            className={cn(
                              'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border',
                              active
                                ? 'border-[var(--kc-accent-blue-border)] bg-[var(--kc-accent-blue)] text-white'
                                : 'border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] text-[var(--kc-text-primary)]'
                            )}
                          >
                            <Icon className="h-4 w-4" strokeWidth={1.6} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center justify-between gap-2">
                              <span className="text-[13px] font-semibold text-[var(--kc-text-primary)]">
                                {tool.label}
                              </span>
                              <ArrowUpRight
                                className="h-3.5 w-3.5 shrink-0 text-[var(--kc-text-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--kc-text-primary)]"
                                strokeWidth={1.6}
                              />
                            </span>
                            <span className="mt-0.5 block text-[11.5px] leading-snug text-[var(--kc-text-secondary)]">
                              {tool.description}
                            </span>
                          </span>
                        </TransitionLink>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 3. Wiki */}
          <TransitionLink
            href="/wiki"
            onClick={() => setMinitoolsOpen(false)}
            aria-current={isWikiActive ? 'page' : undefined}
            className={cn(
              'relative inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
              isWikiActive
                ? 'text-[var(--kc-nav-active-text)]'
                : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
            )}
          >
            {isWikiActive && (
              <motion.span
                layoutId="navbar-active-pill"
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                className="absolute inset-0 rounded-full bg-[var(--kc-nav-active-bg)] shadow-xs"
              />
            )}
            <BookOpen
              className="relative z-10 h-3.5 w-3.5 shrink-0"
              strokeWidth={1.5}
            />
            <span className="relative z-10">Wiki</span>
          </TransitionLink>

          {/* 4. Prinzipien (Fullscreen Document Mode) */}
          <TransitionLink
            href="/prinzipien"
            onClick={() => setMinitoolsOpen(false)}
            aria-current={isPrinciplesActive ? 'page' : undefined}
            className={cn(
              'relative inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
              isPrinciplesActive
                ? 'text-[var(--kc-nav-active-text)]'
                : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
            )}
          >
            {isPrinciplesActive && (
              <motion.span
                layoutId="navbar-active-pill"
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                className="absolute inset-0 rounded-full bg-[var(--kc-nav-active-bg)] shadow-xs"
              />
            )}
            <ShieldCheck
              className="relative z-10 h-3.5 w-3.5 shrink-0"
              strokeWidth={1.5}
            />
            <span className="relative z-10">Prinzipien</span>
          </TransitionLink>
        </nav>

        {/* Right Floating Controls: Theme Toggle + Settings Gear + In-App GitHub Explorer Button */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === 'dark'
                ? 'Zum hellen Modus wechseln'
                : 'Zum dunklen Leitstellen-Modus wechseln'
            }
            title={theme === 'dark' ? 'Heller Modus' : 'Dunkler Modus'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface-pill-nav)] text-[var(--kc-text-secondary)] backdrop-blur-xl shadow-[var(--kc-shadow-nav)] transition-colors duration-150 hover:text-[var(--kc-text-primary)] hover:border-[var(--kc-text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Moon className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>

          <button
            type="button"
            data-testid="navbar-settings-btn"
            onClick={handleOpenSettings}
            aria-label="Einstellungen und Datensicherung öffnen"
            title="Einstellungen & Datensicherung"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface-pill-nav)] text-[var(--kc-text-secondary)] backdrop-blur-xl shadow-[var(--kc-shadow-nav)] transition-colors duration-150 hover:text-[var(--kc-text-primary)] hover:border-[var(--kc-text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
          >
            <Settings className="h-4 w-4" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            onClick={handleOpenGithub}
            aria-label="In-App GitHub Explorer für CADKit öffnen"
            title="GitHub Explorer öffnen"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface-pill-nav)] px-3.5 text-[12.5px] font-medium text-[var(--kc-text-secondary)] backdrop-blur-xl shadow-[var(--kc-shadow-nav)] transition-colors duration-150 hover:text-[var(--kc-text-primary)] hover:border-[var(--kc-text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
          >
            <Github className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span className="hidden lg:inline">GitHub</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Menü schließen' : 'Menü öffnen'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex md:hidden h-10 w-10 items-center justify-center rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface-pill-nav)] text-[var(--kc-text-primary)] backdrop-blur-xl shadow-[var(--kc-shadow-nav)] cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Menu className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>

      {/* Smooth Mobile Dropdown Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto md:hidden mx-4 mt-1 kc-panel p-2.5"
          >
            <nav aria-label="Mobile Navigation" className="flex flex-col gap-1">
              <TransitionLink
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  'flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                  isOverviewActive
                    ? 'bg-[var(--kc-nav-active-bg)] text-[var(--kc-nav-active-text)]'
                    : 'text-[var(--kc-text-secondary)] hover:bg-[var(--kc-surface-muted)] hover:text-[var(--kc-text-primary)]'
                )}
              >
                <LayoutGrid className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>Übersicht</span>
              </TransitionLink>

              <div className="px-3.5 pt-2 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-text-muted)]">
                Minitools
              </div>
              {MINITOOL_ITEMS.map((tool) => {
                const Icon = tool.icon;
                const active = pathname.startsWith(tool.href);
                return (
                  <TransitionLink
                    key={tool.href}
                    href={tool.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      'flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                      active
                        ? 'bg-[var(--kc-nav-active-bg)] text-[var(--kc-nav-active-text)]'
                        : 'text-[var(--kc-text-secondary)] hover:bg-[var(--kc-surface-muted)] hover:text-[var(--kc-text-primary)]'
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>{tool.label}</span>
                  </TransitionLink>
                );
              })}

              <div className="my-1 h-px bg-[var(--kc-border-subtle)]" />

              <TransitionLink
                href="/wiki"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[var(--kc-text-secondary)] hover:bg-[var(--kc-surface-muted)] hover:text-[var(--kc-text-primary)] transition-colors"
              >
                <BookOpen className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>Wiki</span>
              </TransitionLink>

              <TransitionLink
                href="/prinzipien"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[var(--kc-text-secondary)] hover:bg-[var(--kc-surface-muted)] hover:text-[var(--kc-text-primary)] transition-colors"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>Prinzipien</span>
              </TransitionLink>

              <button
                type="button"
                onClick={handleOpenSettings}
                className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium text-[var(--kc-text-secondary)] hover:bg-[var(--kc-surface-muted)] hover:text-[var(--kc-text-primary)] transition-colors cursor-pointer"
              >
                <Settings className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>Einstellungen &amp; Datensicherung</span>
              </button>

              <button
                type="button"
                onClick={handleOpenGithub}
                className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium text-[var(--kc-text-secondary)] hover:bg-[var(--kc-surface-muted)] hover:text-[var(--kc-text-primary)] transition-colors cursor-pointer"
              >
                <Github className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>GitHub Explorer</span>
              </button>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
