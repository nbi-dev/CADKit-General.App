'use client';

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import Link, { type LinkProps } from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { ShieldCheck } from 'lucide-react';
import { KitCadLogo } from '@/components/KitCadLogo';
import { Navbar } from '@/components/Navbar';
import { GitHubExplorerModal } from '@/components/GitHubExplorerModal';
import { SettingsBackupModal } from '@/components/SettingsBackupModal';
import { cn } from '@/lib/utils';

interface RouteTransitionMeta {
  title: string;
  subtitle: string;
  badge: string;
}

const DOCUMENT_ROUTES = new Set(['/prinzipien', '/wiki']);

const ROUTE_META: Record<string, RouteTransitionMeta> = {
  '/': {
    title: 'CADKit Hub',
    subtitle: 'Übersicht & Werkzeug-Startseite werden bereitgestellt …',
    badge: 'Startseite',
  },
  '/map': {
    title: 'CADKit Map',
    subtitle: 'Realbau-GIS & 90-%-Polygon-Wächter werden initialisiert …',
    badge: 'Minitool · GIS',
  },
  '/calc': {
    title: 'CADKit Calc',
    subtitle: 'Insolvenz-, Modul- & Schlauchrechner werden geladen …',
    badge: 'Minitool · Kalkulation',
  },
  '/notruf': {
    title: 'CADKit Notruf',
    subtitle: 'Notrufabfrage, Chat-Bausteine & Red Flags werden geöffnet …',
    badge: 'Minitool · Leitstelle',
  },
  '/bestand': {
    title: 'CADKit Bestand',
    subtitle: 'Copy-Paste-Auswertung für Wachen & Fahrzeuge wird geladen …',
    badge: 'Minitool · Bestand',
  },
  '/wachplaner': {
    title: 'CADKit Wachplaner',
    subtitle: 'Standort-Abdeckung, Lücken-Finder & Fahrzeugplaner werden geladen …',
    badge: 'Minitool · Wachplaner',
  },
  '/wiki': {
    title: 'CADKit BOS-Wiki',
    subtitle: 'Vollbild-Dokumentation & Fahrzeugbroschüre werden geöffnet …',
    badge: 'Dokumentation',
  },
  '/prinzipien': {
    title: 'CADKit Prinzipien',
    subtitle: 'Leitbild, Unabhängigkeit & Datenschutz-Grundsätze werden geöffnet …',
    badge: 'Dokument',
  },
  '/github': {
    title: 'GitHub Explorer',
    subtitle: 'Live-Repository nbi-dev/CADKit-General.App wird verbunden …',
    badge: 'Open Source',
  },
  '/impressum': {
    title: 'Impressum',
    subtitle: 'Projekt- und Betreiberangaben werden geöffnet …',
    badge: 'Rechtliches',
  },
  '/datenschutz': {
    title: 'Datenschutz',
    subtitle: 'DSGVO- & Zero-Tracking-Hinweise werden geöffnet …',
    badge: 'Datenschutz',
  },
};

function resolveMeta(href: string): RouteTransitionMeta {
  const clean = href.split('#')[0] || '/';
  return (
    ROUTE_META[clean] ?? {
      title: 'CADKit',
      subtitle: 'Ansicht wird vorbereitet …',
      badge: 'Modul',
    }
  );
}

type TransitionPhase = 'idle' | 'exiting' | 'loading';

interface AppTransitionContextValue {
  phase: TransitionPhase;
  isDocumentMode: boolean;
  githubExplorerOpen: boolean;
  settingsModalOpen: boolean;
  navigate: (href: string) => void;
  jumpToPrinciples: () => void;
  openGithubExplorer: () => void;
  closeGithubExplorer: () => void;
  openSettingsModal: () => void;
  closeSettingsModal: () => void;
}

const AppTransitionContext = createContext<AppTransitionContextValue>({
  phase: 'idle',
  isDocumentMode: false,
  githubExplorerOpen: false,
  settingsModalOpen: false,
  navigate: () => {},
  jumpToPrinciples: () => {},
  openGithubExplorer: () => {},
  closeGithubExplorer: () => {},
  openSettingsModal: () => {},
  closeSettingsModal: () => {},
});

export function useAppTransition() {
  return useContext(AppTransitionContext);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const [phase, setPhase] = useState<TransitionPhase>('idle');
  const [targetMeta, setTargetMeta] = useState<RouteTransitionMeta | null>(null);
  const [targetPathState, setTargetPathState] = useState<string | null>(null);
  const [githubExplorerOpen, setGithubExplorerOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);

  const pendingPathRef = useRef<string | null>(null);
  const pendingAnchorRef = useRef<string | null>(null);
  const loadingStartRef = useRef<number>(0);
  const timersRef = useRef<number[]>([]);

  const isDocumentMode = DOCUMENT_ROUTES.has(pathname);
  const isTargetDocumentMode =
    isDocumentMode ||
    (targetPathState !== null && DOCUMENT_ROUTES.has(targetPathState));

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const performAnchorScroll = useCallback((anchorId: string) => {
    const target = document.getElementById(anchorId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const openGithubExplorer = useCallback(() => {
    setSettingsModalOpen(false);
    setGithubExplorerOpen(true);
  }, []);

  const closeGithubExplorer = useCallback(() => {
    setGithubExplorerOpen(false);
  }, []);

  const openSettingsModal = useCallback(() => {
    setGithubExplorerOpen(false);
    setSettingsModalOpen(true);
  }, []);

  const closeSettingsModal = useCallback(() => {
    setSettingsModalOpen(false);
  }, []);

  const navigate = useCallback(
    (href: string) => {
      const [rawPath, hash] = href.split('#');
      const targetPath = rawPath || '/';

      setGithubExplorerOpen(false);
      setSettingsModalOpen(false);

      // Same-page anchor scroll
      if (targetPath === pathname && hash) {
        performAnchorScroll(hash);
        return;
      }

      // Already on exact target route without hash
      if (targetPath === pathname && !hash) {
        return;
      }

      clearTimers();
      pendingPathRef.current = targetPath;
      pendingAnchorRef.current = hash || null;
      setTargetPathState(targetPath);
      setTargetMeta(resolveMeta(targetPath));

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const exitMs = prefersReduced ? 40 : 150;
      const safetyMs = prefersReduced ? 600 : 3200;

      // Phase 1: Gently fade out current route content
      setPhase('exiting');

      scheduleTimer(() => {
        // Phase 2: Present CADKit App-Loading-Screen and trigger Next.js route transition
        loadingStartRef.current = performance.now();
        setPhase('loading');
        router.push(targetPath, { scroll: !hash });

        // Safety guard so loading screen can never stall
        scheduleTimer(() => {
          pendingPathRef.current = null;
          setTargetPathState(null);
          setPhase('idle');
        }, safetyMs);
      }, exitMs);
    },
    [pathname, router, clearTimers, scheduleTimer, performAnchorScroll]
  );

  const jumpToPrinciples = useCallback(() => {
    navigate('/prinzipien');
  }, [navigate]);

  // Complete loading phase smoothly once destination pathname has mounted
  useEffect(() => {
    if (!pendingPathRef.current || pathname !== pendingPathRef.current) {
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const minLoadingDisplayMs = prefersReduced ? 80 : 480;
    const elapsed = performance.now() - loadingStartRef.current;
    const remaining = Math.max(0, minLoadingDisplayMs - elapsed);

    const finishTimer = window.setTimeout(() => {
      clearTimers();
      pendingPathRef.current = null;
      setTargetPathState(null);
      setPhase('idle');

      const anchor = pendingAnchorRef.current;
      if (anchor) {
        pendingAnchorRef.current = null;
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            performAnchorScroll(anchor);
          });
        });
      }
    }, remaining);

    return () => window.clearTimeout(finishTimer);
  }, [pathname, clearTimers, performAnchorScroll]);

  useEffect(() => clearTimers, [clearTimers]);

  // Non-hero standard pages get top clearance for the floating Navbar;
  // Home ('/') starts at top-0 so the Berlin map sits right behind the floating pills;
  // Fullscreen Document routes ('/prinzipien', '/wiki') hide Navbar completely and own 100% viewport.
  const needsFloatingNavClearance = !isDocumentMode && pathname !== '/';

  return (
    <AppTransitionContext.Provider
      value={{
        phase,
        isDocumentMode,
        githubExplorerOpen,
        settingsModalOpen,
        navigate,
        jumpToPrinciples,
        openGithubExplorer,
        closeGithubExplorer,
        openSettingsModal,
        closeSettingsModal,
      }}
    >
      <div className="min-h-screen flex flex-col">
        {/* Floating Top Navbar: hidden seamlessly in Fullscreen Document Mode (/prinzipien, /wiki) */}
        <AnimatePresence initial={false}>
          {!isDocumentMode && (
            <motion.div
              key="cadkit-floating-navbar"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              <Navbar />
            </motion.div>
          )}
        </AnimatePresence>

        <div
          className={cn(
            'relative flex-1 flex flex-col',
            needsFloatingNavClearance && 'pt-[76px]'
          )}
        >
          {/* Smooth Fixed App-Loading-Screen */}
          <AnimatePresence>
            {phase === 'loading' && (
              <motion.div
                key="cadkit-app-loader"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                role="status"
                aria-live="polite"
                aria-label={`${targetMeta?.title ?? 'CADKit'} wird geladen`}
                className={cn(
                  'fixed inset-x-0 bottom-0 z-[60] flex items-center justify-center bg-[var(--kc-bg-canvas)]/92 px-4 backdrop-blur-md',
                  isTargetDocumentMode ? 'top-0' : 'top-0'
                )}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, y: -4 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="kc-panel w-full max-w-sm p-6 text-center"
                >
                  <div className="mx-auto flex h-14 w-20 items-center justify-center rounded-2xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-tile)]">
                    <motion.div
                      animate={{ opacity: [0.75, 1, 0.75] }}
                      transition={{
                        duration: 1.1,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                    >
                      <KitCadLogo size={28} />
                    </motion.div>
                  </div>

                  <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--kc-text-secondary)]">
                    <ShieldCheck
                      className="h-3 w-3 text-[var(--kc-status-ok)]"
                      strokeWidth={1.75}
                    />
                    <span>{targetMeta?.badge ?? 'CADKit'} · Lokal &amp; Verifiziert</span>
                  </div>

                  <h2 className="mt-3 text-[16px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                    {targetMeta?.title ?? 'CADKit'}
                  </h2>
                  <p className="mt-1 text-[12.5px] text-[var(--kc-text-secondary)]">
                    {targetMeta?.subtitle ?? 'Ansicht wird vorbereitet …'}
                  </p>

                  {/* Smooth Apple-style progress bar */}
                  <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--kc-surface-tile)] border border-[var(--kc-border-subtle)]">
                    <motion.div
                      initial={{ x: '-100%' }}
                      animate={{ x: '0%' }}
                      transition={{ duration: 0.52, ease: [0.16, 1, 0.3, 1] }}
                      className="h-full w-full rounded-full bg-[var(--kc-accent-blue)]"
                    />
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={
                phase === 'idle'
                  ? { opacity: 1, y: 0 }
                  : { opacity: 0, y: -6 }
              }
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="flex-1 flex flex-col"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Global macOS-style In-App GitHub Repository Explorer Modal */}
        <GitHubExplorerModal
          open={githubExplorerOpen}
          onClose={closeGithubExplorer}
        />

        {/* Global Settings & Selective Backup Modal */}
        <SettingsBackupModal
          open={settingsModalOpen}
          onClose={closeSettingsModal}
        />
      </div>
    </AppTransitionContext.Provider>
  );
}

interface TransitionLinkProps
  extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps>,
    LinkProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Drop-in replacement for next/link that triggers the smooth CADKit exit + loading transition.
 * Preserves middle-click, Cmd/Ctrl-click, and standard accessibility attributes.
 */
export function TransitionLink({
  href,
  onClick,
  children,
  ...rest
}: TransitionLinkProps) {
  const { navigate } = useAppTransition();
  const hrefString = typeof href === 'string' ? href : href.pathname ?? '/';

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      e.button !== 0
    ) {
      return;
    }
    e.preventDefault();
    navigate(hrefString);
  };

  return (
    <Link href={href} onClick={handleClick} {...rest}>
      {children}
    </Link>
  );
}
