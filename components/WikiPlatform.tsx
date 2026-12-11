'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Compass,
  BookOpen,
  Radio,
  Flame,
  HeartPulse,
  Shield,
  Signal,
  PhoneCall,
  Search,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  X,
  Loader2,
  FileCheck2,
} from 'lucide-react';
import {
  GuideShellLayout,
  GuideCallout,
  type GuideNavGroup,
} from '@/components/GuideShellLayout';
import { CallsignWizard } from '@/components/CallsignWizard';
import { VehicleBrochureView } from '@/components/VehicleBrochureView';
import { EmergencyCallTool } from '@/components/EmergencyCallTool';
import { TransitionLink } from '@/components/AppTransitionProvider';
import {
  WIKI_ORG_CARDS,
  WIKI_SEARCH_EXAMPLES,
  WIKI_FMS_STATUS_LIST,
  type WikiSectionId,
} from '@/data/wikiData';
import {
  searchWikiIndex,
  cleanProductDisplayText,
  WIKI_INDEX,
} from '@/lib/wikiSearch';
import { cn } from '@/lib/utils';

interface AiSearchResponse {
  mode: 'gemini_active' | 'local_fallback';
  apiConfigured: boolean;
  answer?: string;
  recommendedSectionIds?: string[];
  confidence?: number;
  error?: string;
}

const HASH_TO_SECTION: Record<string, WikiSectionId> = {
  'funkrufnamen-systematik': 'callsign-guide',
  'callsign-guide': 'callsign-guide',
  methodik: 'methodology',
  feuerwehr: 'vehicles-fw',
  rettungsdienst: 'vehicles-rd',
  polizei: 'vehicles-pol',
  fms: 'fms-status',
  notrufabfrage: 'emergency-call',
};

interface SubpageMeta {
  id: Exclude<WikiSectionId, 'overview'>;
  title: string;
  breadcrumb: string[];
}

const WIKI_SUBPAGES: SubpageMeta[] = [
  {
    id: 'methodology',
    title: 'Methodik & Disclaimer',
    breadcrumb: ['BOS-Wiki', 'Übersicht', 'Methodik & Disclaimer'],
  },
  {
    id: 'callsign-guide',
    title: 'Rufnamen- & Einheiten-Guide',
    breadcrumb: ['BOS-Wiki', 'Assistenten', 'Rufnamen-Guide'],
  },
  {
    id: 'vehicles-fw',
    title: 'Feuerwehr',
    breadcrumb: ['BOS-Wiki', 'Fahrzeugbroschüre', 'Feuerwehr'],
  },
  {
    id: 'vehicles-rd',
    title: 'Rettungsdienst',
    breadcrumb: ['BOS-Wiki', 'Fahrzeugbroschüre', 'Rettungsdienst'],
  },
  {
    id: 'vehicles-pol',
    title: 'Polizei',
    breadcrumb: ['BOS-Wiki', 'Fahrzeugbroschüre', 'Polizei'],
  },
  {
    id: 'fms-status',
    title: 'Funkstatus (FMS 0 bis 9)',
    breadcrumb: ['BOS-Wiki', 'Leitstellen-Wissen', 'Funkstatus (FMS 0 bis 9)'],
  },
  {
    id: 'emergency-call',
    title: 'Notrufabfrage & Leitstellengespräch',
    breadcrumb: ['BOS-Wiki', 'Leitstellen-Wissen', 'Notrufabfrage'],
  },
];

export function WikiPlatform() {
  const [activeSection, setActiveSection] = useState<WikiSectionId>('overview');

  // Search State (Level 1 Instant + Level 2 Optional Gemini API Slot)
  const [query, setQuery] = useState('');
  const [aiAvailable, setAiAvailable] = useState<boolean>(false);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiResult, setAiResult] = useState<AiSearchResponse | null>(null);
  const [submittedQuery, setSubmittedQuery] = useState<string>('');

  // FMS Filter
  const [fmsFilter, setFmsFilter] = useState<'all' | 'vehicle' | 'priority'>('all');

  useEffect(() => {
    let active = true;
    fetch('/api/wiki-ask')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { apiConfigured?: boolean } | null) => {
        if (active && data && typeof data.apiConfigured === 'boolean') {
          setAiAvailable(data.apiConfigured);
        }
      })
      .catch(() => {
        // Stay cleanly in local search mode
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const syncFromHash = () => {
      const cleanHash = window.location.hash.replace(/^#/, '').toLowerCase();
      const target = HASH_TO_SECTION[cleanHash];
      if (target) {
        setActiveSection(target);
      }
    };

    const timer = window.setTimeout(syncFromHash, 0);
    window.addEventListener('hashchange', syncFromHash);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('hashchange', syncFromHash);
    };
  }, []);

  const localHits = useMemo(() => searchWikiIndex(query, WIKI_INDEX, 6), [query]);

  const runSearch = async (rawTerm: string) => {
    const trimmed = rawTerm.trim();
    setQuery(trimmed);
    setSubmittedQuery(trimmed);

    if (!trimmed) {
      setAiResult(null);
      return;
    }

    if (!aiAvailable) {
      setAiResult(null);
      return;
    }

    setAiLoading(true);
    try {
      const res = await fetch('/api/wiki-ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed }),
      });
      if (res.ok) {
        const data = (await res.json()) as AiSearchResponse;
        if (data.mode === 'gemini_active') {
          setAiResult(data);
        } else {
          setAiResult(null);
        }
      }
    } catch {
      setAiResult(null);
    } finally {
      setAiLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(query);
  };

  const navGroups: GuideNavGroup[] = useMemo(
    () => [
      {
        id: 'overview-group',
        label: 'Übersicht',
        items: [
          {
            id: 'overview',
            label: 'Startseite & Schnellsuche',
            shortLabel: 'BOS-Wiki',
            icon: <Compass className="h-4 w-4" strokeWidth={1.75} />,
          },
          {
            id: 'methodology',
            label: 'Methodik & Disclaimer',
            shortLabel: 'Methodik',
            icon: <BookOpen className="h-4 w-4" strokeWidth={1.75} />,
          },
        ],
      },
      {
        id: 'assistants-group',
        label: 'Interaktive Assistenten',
        items: [
          {
            id: 'callsign-guide',
            label: 'Rufnamen- & Einheiten-Guide',
            shortLabel: 'Rufnamen-Guide',
            icon: <Radio className="h-4 w-4" strokeWidth={1.75} />,
          },
        ],
      },
      {
        id: 'brochure-group',
        label: 'Fahrzeugbroschüre',
        items: [
          {
            id: 'vehicles-fw',
            label: 'Feuerwehr',
            shortLabel: 'Feuerwehr',
            icon: <Flame className="h-4 w-4" strokeWidth={1.75} />,
            accentColor: '#EF4444',
          },
          {
            id: 'vehicles-rd',
            label: 'Rettungsdienst',
            shortLabel: 'Rettungsdienst',
            icon: <HeartPulse className="h-4 w-4" strokeWidth={1.75} />,
            accentColor: '#F59E0B',
          },
          {
            id: 'vehicles-pol',
            label: 'Polizei',
            shortLabel: 'Polizei',
            icon: <Shield className="h-4 w-4" strokeWidth={1.75} />,
            accentColor: '#2563EB',
          },
        ],
      },
      {
        id: 'dispatch-group',
        label: 'Leitstellen-Wissen',
        items: [
          {
            id: 'fms-status',
            label: 'Funkstatus (FMS 0 bis 9)',
            shortLabel: 'Funkstatus FMS',
            icon: <Signal className="h-4 w-4" strokeWidth={1.75} />,
          },
          {
            id: 'emergency-call',
            label: 'Notrufabfrage & Leitstellengespräch',
            shortLabel: 'Notrufabfrage',
            icon: <PhoneCall className="h-4 w-4" strokeWidth={1.75} />,
          },
        ],
      },
    ],
    []
  );

  const filteredFms = useMemo(() => {
    if (fmsFilter === 'vehicle') {
      return WIKI_FMS_STATUS_LIST.filter(
        (item) => item.direction === 'Fahrzeug → Leitstelle'
      );
    }
    if (fmsFilter === 'priority') {
      return WIKI_FMS_STATUS_LIST.filter(
        (item) => item.tone === 'danger' || item.tone === 'warn'
      );
    }
    return WIKI_FMS_STATUS_LIST;
  }, [fmsFilter]);

  const recommendedEntries = useMemo(() => {
    if (!aiResult?.recommendedSectionIds?.length) return [];
    const ids = new Set(aiResult.recommendedSectionIds);
    return WIKI_INDEX.filter((entry) => ids.has(entry.id));
  }, [aiResult]);

  const orgIconFor = (id: 'fw' | 'rd' | 'pol') => {
    if (id === 'fw') return Flame;
    if (id === 'rd') return HeartPulse;
    return Shield;
  };

  // Subpage top bar (Back to Wiki overview + Breadcrumb) & bottom Prev/Next pagination
  const activeSubpageIndex = WIKI_SUBPAGES.findIndex(
    (s) => s.id === activeSection
  );
  const activeSubpage =
    activeSubpageIndex >= 0 ? WIKI_SUBPAGES[activeSubpageIndex] : null;
  const prevSubpage =
    activeSubpageIndex > 0 ? WIKI_SUBPAGES[activeSubpageIndex - 1] : null;
  const nextSubpage =
    activeSubpageIndex >= 0 && activeSubpageIndex < WIKI_SUBPAGES.length - 1
      ? WIKI_SUBPAGES[activeSubpageIndex + 1]
      : null;

  const renderSubpageTopNav = () => {
    if (!activeSubpage) return null;
    return (
      <div
        data-testid="wiki-subpage-topnav"
        className="mx-auto w-full max-w-4xl px-4 pt-6 sm:px-8 sm:pt-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--kc-border-subtle)] bg-[var(--kc-surface-tile)]/75 px-3.5 py-2.5">
          <button
            type="button"
            onClick={() => setActiveSection('overview')}
            className="group inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--kc-text-primary)] hover:text-[var(--kc-accent-blue)] transition-colors cursor-pointer"
          >
            <ArrowLeft
              className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5"
              strokeWidth={1.9}
            />
            <span>Zurück zur Wiki-Übersicht</span>
          </button>

          <nav
            aria-label="Wiki Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-[12px] text-[var(--kc-text-muted)]"
          >
            {activeSubpage.breadcrumb.map((crumb, idx) => {
              const isLast = idx === activeSubpage.breadcrumb.length - 1;
              return (
                <React.Fragment key={`${crumb}-${idx}`}>
                  {idx > 0 && <span aria-hidden="true">/</span>}
                  {idx === 0 ? (
                    <button
                      type="button"
                      onClick={() => setActiveSection('overview')}
                      className="hover:text-[var(--kc-text-primary)] transition-colors cursor-pointer"
                    >
                      {crumb}
                    </button>
                  ) : (
                    <span
                      className={cn(
                        isLast && 'font-medium text-[var(--kc-text-primary)]'
                      )}
                    >
                      {crumb}
                    </span>
                  )}
                </React.Fragment>
              );
            })}
          </nav>
        </div>
      </div>
    );
  };

  const renderSubpageBottomPager = () => {
    if (!activeSubpage) return null;
    return (
      <div
        data-testid="wiki-subpage-pager"
        className="mx-auto w-full max-w-4xl px-4 pb-10 sm:px-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--kc-border-subtle)] pt-6">
          {prevSubpage ? (
            <button
              type="button"
              onClick={() => setActiveSection(prevSubpage.id)}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-4 py-2.5 text-[13px] font-medium text-[var(--kc-text-primary)] hover:border-[var(--kc-border-strong)] hover:bg-[var(--kc-surface-tile-hover)] transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" strokeWidth={1.85} />
              <span className="text-left">
                <span className="block text-[10.5px] font-normal text-[var(--kc-text-muted)]">
                  Vorherige Seite
                </span>
                <span>{prevSubpage.title}</span>
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveSection('overview')}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-4 py-2.5 text-[13px] font-medium text-[var(--kc-text-primary)] hover:border-[var(--kc-border-strong)] hover:bg-[var(--kc-surface-tile-hover)] transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" strokeWidth={1.85} />
              <span className="text-left">
                <span className="block text-[10.5px] font-normal text-[var(--kc-text-muted)]">
                  Vorherige Seite
                </span>
                <span>Wiki-Übersicht</span>
              </span>
            </button>
          )}

          {nextSubpage && (
            <button
              type="button"
              onClick={() => setActiveSection(nextSubpage.id)}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--kc-btn-primary-bg)] px-4 py-2.5 text-[13px] font-semibold text-[var(--kc-btn-primary-text)] hover:bg-[var(--kc-btn-primary-hover)] transition-colors cursor-pointer"
            >
              <span className="text-right">
                <span className="block text-[10.5px] font-normal opacity-75">
                  Nächste Seite
                </span>
                <span>{nextSubpage.title}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0" strokeWidth={1.9} />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <GuideShellLayout
      areaTitle="CADKit Wiki"
      shortTitle="BOS-Wiki"
      areaSubtitle="Guide & Fahrzeugbroschüre"
      groups={navGroups}
      activeId={activeSection}
      onSelect={(id) => setActiveSection(id as WikiSectionId)}
    >
      <AnimatePresence mode="wait">
        {activeSection === 'overview' && (
          <motion.div
            key="wiki-overview"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            {/* Hero Header with Subtle Grid Background */}
            <section className="relative overflow-hidden border-b border-[var(--kc-border-subtle)] kc-map-fallback-grid">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[var(--kc-bg-canvas)] to-transparent"
              />
              <div className="relative mx-auto w-full max-w-4xl px-4 pb-10 pt-10 sm:px-8 sm:pb-12 sm:pt-14">
                {/* Status Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-border-panel)] bg-[var(--kc-surface-glass)] px-3 py-1 text-[11.5px] font-medium text-[var(--kc-text-secondary)] backdrop-blur-md">
                    <BookOpen className="h-3.5 w-3.5 text-[var(--kc-accent-blue)]" strokeWidth={1.75} />
                    <span>CADKit BOS-Wissensbasis</span>
                  </span>

                  <span
                    data-testid="wiki-search-mode-pill"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-border-panel)] bg-[var(--kc-surface-glass)] px-2.5 py-1 text-[11px] font-medium text-[var(--kc-text-secondary)] backdrop-blur-md"
                  >
                    <span
                      className={cn(
                        'h-1.5 w-1.5 rounded-full',
                        aiAvailable
                          ? 'bg-[var(--kc-accent-blue)]'
                          : 'bg-[var(--kc-status-ok)]'
                      )}
                    />
                    <span>
                      {aiAvailable ? 'KI-Suche aktiv' : 'Lokale Suche aktiv'}
                    </span>
                  </span>
                </div>

                {/* Headline */}
                <h1 className="max-w-2xl text-[28px] sm:text-[38px] font-semibold leading-[1.12] tracking-[-0.025em] text-[var(--kc-text-primary)]">
                  Alles für deinen Einsatz auf dem Zweitmonitor.
                </h1>
                <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-[var(--kc-text-secondary)]">
                  Durchsuche die Fahrzeugbroschüre, schlage FMS-Funkstatus nach
                  oder plane strukturierte Funkrufnamen: ruhig, kostenlos und
                  komplett ohne Login.
                </p>

                {/* Prominent 2-Level Search Input */}
                <form
                  onSubmit={handleSearchSubmit}
                  className="mt-7 flex flex-col gap-2.5 sm:flex-row"
                  role="search"
                  aria-label="CADKit Wiki durchsuchen"
                >
                  <div className="relative flex-1">
                    <Search
                      className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[var(--kc-text-muted)]"
                      strokeWidth={1.8}
                    />
                    <label htmlFor="wiki-hero-search" className="sr-only">
                      Frage oder Suchbegriff eingeben
                    </label>
                    <input
                      id="wiki-hero-search"
                      type="text"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        if (!e.target.value.trim()) {
                          setAiResult(null);
                          setSubmittedQuery('');
                        }
                      }}
                      placeholder="Frage stellen oder Begriff suchen (z. B. HLF, Status 2, NRW) …"
                      className="w-full rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-glass-strong)] py-3 pl-10 pr-9 text-[14.5px] text-[var(--kc-text-primary)] placeholder:text-[var(--kc-text-muted)] shadow-sm backdrop-blur-xl focus:border-[var(--kc-accent-blue)] focus:outline-none"
                    />
                    {query && (
                      <button
                        type="button"
                        aria-label="Suche leeren"
                        onClick={() => {
                          setQuery('');
                          setAiResult(null);
                          setSubmittedQuery('');
                        }}
                        className="absolute right-2.5 top-1/2 z-10 -translate-y-1/2 rounded-md p-1 text-[var(--kc-text-muted)] hover:bg-[var(--kc-surface-muted)] hover:text-[var(--kc-text-primary)] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={2} />
                      </button>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--kc-btn-primary-bg)] px-5 py-3 text-[13.5px] font-semibold text-[var(--kc-btn-primary-text)] transition-colors hover:bg-[var(--kc-btn-primary-hover)] cursor-pointer"
                  >
                    {aiLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
                    ) : (
                      <Search className="h-4 w-4" strokeWidth={2} />
                    )}
                    <span>Suchen / Fragen</span>
                  </button>
                </form>

                {/* Example Chips */}
                <div className="mt-3.5 flex flex-wrap items-center gap-2">
                  <span className="text-[11.5px] text-[var(--kc-text-muted)]">
                    Beispiele:
                  </span>
                  {WIKI_SEARCH_EXAMPLES.map((example) => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => void runSearch(example)}
                      className="rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-glass)] px-2.5 py-1 text-[12px] text-[var(--kc-text-secondary)] transition-colors hover:border-[var(--kc-border-strong)] hover:text-[var(--kc-text-primary)] cursor-pointer"
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Main Content Body */}
            <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8 sm:py-10 space-y-10">
              {/* Live Search Results (Level 2 AI Box + Level 1 Local Hits) */}
              {query.trim().length > 0 && (
                <section
                  aria-label="Suchergebnisse"
                  data-testid="wiki-search-results"
                  className="space-y-4"
                >
                  {aiLoading && (
                    <div className="kc-panel p-4 flex items-center gap-3 text-[13px] text-[var(--kc-text-secondary)]">
                      <Loader2 className="h-4 w-4 animate-spin text-[var(--kc-accent-blue)]" />
                      <span>
                        KI-Antwort für „{submittedQuery}“ wird erstellt …
                      </span>
                    </div>
                  )}

                  {!aiLoading && aiResult?.mode === 'gemini_active' && aiResult.answer && (
                    <div className="rounded-2xl border border-[var(--kc-accent-blue-border)] bg-[var(--kc-accent-blue-soft)] p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-accent-blue)]">
                          <Sparkles className="h-3.5 w-3.5" strokeWidth={1.85} />
                          <span>KI-Kurzantwort auf Basis des CADKit Wiki</span>
                        </span>
                        {typeof aiResult.confidence === 'number' && (
                          <span className="font-mono-tabular text-[11px] text-[var(--kc-text-muted)]">
                            Relevanz {Math.round(aiResult.confidence * 100)} %
                          </span>
                        )}
                      </div>
                      <p className="text-[14px] leading-relaxed text-[var(--kc-text-primary)]">
                        {cleanProductDisplayText(aiResult.answer)}
                      </p>
                      {recommendedEntries.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {recommendedEntries.map((rec) => (
                            <button
                              key={rec.id}
                              type="button"
                              onClick={() => setActiveSection(rec.sectionId)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--kc-border-strong)] bg-[var(--kc-bg-canvas)]/75 px-3 py-1.5 text-[12px] font-medium text-[var(--kc-text-primary)] hover:border-[var(--kc-accent-blue)] cursor-pointer"
                            >
                              <span>{cleanProductDisplayText(rec.title)}</span>
                              <ArrowRight className="h-3 w-3" strokeWidth={1.9} />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <h2 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-text-muted)]">
                      Lokale Treffer ({localHits.length})
                    </h2>
                    <span className="text-[11.5px] text-[var(--kc-text-muted)]">
                      Direktsprung in den Bereich
                    </span>
                  </div>

                  {localHits.length > 0 ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {localHits.map(({ entry }) => (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => setActiveSection(entry.sectionId)}
                          className="group kc-panel flex flex-col items-start justify-between p-4 text-left transition-colors hover:border-[var(--kc-accent-blue-border)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        >
                          <div className="space-y-1.5">
                            <span className="inline-block rounded-md border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--kc-text-muted)]">
                              {entry.category}
                            </span>
                            <div className="text-[14.5px] font-semibold text-[var(--kc-text-primary)] group-hover:text-[var(--kc-accent-blue)] transition-colors">
                              {cleanProductDisplayText(entry.title)}
                            </div>
                            <p className="text-[12.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                              {cleanProductDisplayText(entry.contentSnippet)}
                            </p>
                          </div>
                          <div className="mt-3 inline-flex items-center gap-1 text-[12px] font-medium text-[var(--kc-accent-blue)]">
                            <span>Artikel öffnen</span>
                            <ArrowRight
                              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                              strokeWidth={1.9}
                            />
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="kc-tile p-5 text-[13.5px] text-[var(--kc-text-secondary)]">
                      Keine direkten Treffer für „{query}“ gefunden. Probiere
                      einen der Beispiel-Begriffe oben oder wähle unten direkt
                      eine Organisation oder Rubrik aus.
                    </div>
                  )}
                </section>
              )}

              {/* 3 Subtly Tinted Organization Cards */}
              <section aria-labelledby="wiki-orgs-heading" className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2
                      id="wiki-orgs-heading"
                      className="text-[18px] font-semibold tracking-tight text-[var(--kc-text-primary)]"
                    >
                      Fahrzeugbroschüre nach Organisation
                    </h2>
                    <p className="mt-0.5 text-[13px] text-[var(--kc-text-secondary)]">
                      Kompakte Kennzahlen, Besatzungen und Modulslots auf einen Blick.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {WIKI_ORG_CARDS.map((card) => {
                    const Icon = orgIconFor(card.id);
                    return (
                      <div
                        key={card.id}
                        className="relative overflow-hidden rounded-2xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-glass)] p-5 flex flex-col justify-between transition-colors hover:border-[var(--kc-border-strong)]"
                        style={{
                          backgroundImage: `linear-gradient(180deg, ${card.accentHex}14 0%, transparent 52%)`,
                        }}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <div
                              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)]/75"
                              style={{ color: card.accentHex }}
                            >
                              <Icon className="h-5 w-5" strokeWidth={1.75} />
                            </div>
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: card.accentHex }}
                            />
                          </div>

                          <div className="mt-4 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-text-muted)]">
                            {card.tags.join(' · ')}
                          </div>
                          <h3 className="mt-1.5 text-[17px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                            {card.title}
                          </h3>
                          <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--kc-text-secondary)]">
                            {cleanProductDisplayText(card.description)}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveSection(card.sectionId)}
                          className="group mt-5 inline-flex items-center gap-1.5 text-[13px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md"
                          style={{ color: card.accentHex }}
                        >
                          <span>Mehr erfahren</span>
                          <ArrowRight
                            className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                            strokeWidth={2}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Compact 3-Column Direct-Entry Grid */}
              <section aria-labelledby="wiki-direct-heading" className="space-y-4">
                <h2
                  id="wiki-direct-heading"
                  className="text-[18px] font-semibold tracking-tight text-[var(--kc-text-primary)]"
                >
                  Direkteinstiege &amp; Leitstellen-Wissen
                </h2>

                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => setActiveSection('callsign-guide')}
                    className="group kc-panel p-4 text-left transition-colors hover:border-[var(--kc-accent-blue-border)] cursor-pointer"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] text-[var(--kc-accent-blue)]">
                      <Radio className="h-4.5 w-4.5" strokeWidth={1.75} />
                    </div>
                    <div className="mt-3.5 text-[14.5px] font-semibold text-[var(--kc-text-primary)] group-hover:text-[var(--kc-accent-blue)] transition-colors">
                      Rufnamen-Assistent
                    </div>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                      4-Schritte-Guide für komplette Funkrufnamen-Listen nach
                      Organisation und Bundesland.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveSection('fms-status')}
                    className="group kc-panel p-4 text-left transition-colors hover:border-[var(--kc-accent-blue-border)] cursor-pointer"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] text-[var(--kc-status-ok)]">
                      <Signal className="h-4.5 w-4.5" strokeWidth={1.75} />
                    </div>
                    <div className="mt-3.5 text-[14.5px] font-semibold text-[var(--kc-text-primary)] group-hover:text-[var(--kc-accent-blue)] transition-colors">
                      Funkstatus (FMS 0 bis 9)
                    </div>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                      Übersicht aller Funkmeldesystem-Codes inkl. Bedeutung für
                      die Einsatzdisposition.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveSection('emergency-call')}
                    className="group kc-panel p-4 text-left transition-colors hover:border-[var(--kc-accent-blue-border)] cursor-pointer"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] text-[var(--kc-status-warn)]">
                      <PhoneCall className="h-4.5 w-4.5" strokeWidth={1.75} />
                    </div>
                    <div className="mt-3.5 text-[14.5px] font-semibold text-[var(--kc-text-primary)] group-hover:text-[var(--kc-accent-blue)] transition-colors">
                      Notrufabfrage &amp; Gespräch
                    </div>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                      Interaktives Leitstellen-Tool mit Szenario-Tabs,
                      Chat-Bausteinen, Checkliste und Red Flags.
                    </p>
                  </button>
                </div>

                {/* Methodik & Disclaimer Compact Strip */}
                <button
                  type="button"
                  onClick={() => setActiveSection('methodology')}
                  className="group flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-5 py-4 text-left transition-colors hover:border-[var(--kc-border-strong)] hover:bg-[var(--kc-surface-tile-hover)] cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FileCheck2
                      className="h-4.5 w-4.5 shrink-0 text-[var(--kc-accent-blue)]"
                      strokeWidth={1.75}
                    />
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-[var(--kc-text-primary)]">
                        Methodik &amp; Quellen-Disclaimer
                      </div>
                      <div className="text-[12.5px] text-[var(--kc-text-secondary)]">
                        Wie das BOS-Wiki aufgebaut ist und welche sensiblen
                        BOS-Daten bewusst nicht veröffentlicht werden.
                      </div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--kc-accent-blue)] shrink-0">
                    <span>Nachlesen</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      strokeWidth={1.9}
                    />
                  </span>
                </button>
              </section>
            </div>
          </motion.div>
        )}

        {activeSection !== 'overview' && (
          <motion.div
            key={`wiki-subpage-${activeSection}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            {renderSubpageTopNav()}

            {activeSection === 'methodology' && (
              <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-8 sm:py-8 space-y-6">
                <div className="space-y-2">
                  <div className="text-[11.5px] font-semibold uppercase tracking-[0.09em] text-[var(--kc-accent-blue)]">
                    Übersicht · Methodik &amp; Quellenlage
                  </div>
                  <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                    Methodik &amp; Disclaimer
                  </h1>
                  <p className="max-w-2xl text-[14.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                    Das CADKit BOS-Wiki wird als ruhige, sachliche Wissensbasis
                    für den Zweitmonitor gepflegt. Transparenz über Quellenlage
                    und Grenzen steht dabei stets im Mittelpunkt.
                  </p>
                </div>

                <GuideCallout
                  tone="warn"
                  title="Welche Daten sind bewusst nicht öffentlich?"
                >
                  Nicht alle Dienststellen-, Behörden- und taktischen Kennungen
                  von Polizei, Spezialeinheiten oder kritischer Infrastruktur
                  sind öffentlich freigegeben. CADKit veröffentlicht
                  grundsätzlich keine internen Verschlussdaten,
                  nicht-öffentlichen Rufnamenlisten oder urheberrechtlich
                  geschützten Spielgrafiken.
                </GuideCallout>

                <div className="space-y-4">
                  <div className="kc-panel p-5 space-y-2">
                    <h2 className="text-[16px] font-semibold text-[var(--kc-text-primary)]">
                      1. Einheitliche Struktur &amp; laufende Pflege
                    </h2>
                    <p className="text-[13.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                      Alle Fahrzeugdaten, Modulslots und Länderregelungen sind
                      zentral gepflegt und sachlich gegliedert, sodass sie sich
                      auf dem Zweitmonitor schnell vergleichen und bei
                      Änderungen zentral aktualisieren lassen.
                    </p>
                  </div>

                  <div className="kc-panel p-5 space-y-2">
                    <h2 className="text-[16px] font-semibold text-[var(--kc-text-primary)]">
                      2. Unabhängigkeit von Rescue Operator &amp; NORDX Studios
                    </h2>
                    <p className="text-[13.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                      CADKit ist ein freies Community-Projekt ohne Verbindung
                      zur NORDX Studios eGbR. Alle Inhalte sind eigene, neutral
                      formulierte Fachzusammenfassungen ohne Spiel-Screenshots
                      oder geschützte Grafiken.
                    </p>
                  </div>

                  <div className="kc-panel p-5 space-y-2">
                    <h2 className="text-[16px] font-semibold text-[var(--kc-text-primary)]">
                      3. Lokale Suche &amp; optionale KI-Erweiterung
                    </h2>
                    <p className="text-[13.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                      Die Volltextsuche funktioniert vollständig lokal im
                      Browser ohne Nutzerkonto. Ist serverseitig ein optionaler
                      KI-Schlüssel konfiguriert, fasst der Endpunkt Antworten
                      strikt auf Basis des Wiki-Index zusammen, ohne Fakten zu
                      erfinden.
                    </p>
                  </div>
                </div>

                <div className="pt-2">
                  <TransitionLink
                    href="/prinzipien"
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-tile)] px-4 py-2.5 text-[13px] font-medium text-[var(--kc-text-primary)] hover:border-[var(--kc-accent-blue-border)] hover:bg-[var(--kc-accent-blue-soft)] transition-colors"
                  >
                    <span>
                      Alle CADKit Prinzipien &amp; Datenschutz-Grundsätze lesen
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.85} />
                  </TransitionLink>
                </div>
              </div>
            )}

            {activeSection === 'callsign-guide' && <CallsignWizard />}
            {activeSection === 'vehicles-fw' && <VehicleBrochureView org="fw" />}
            {activeSection === 'vehicles-rd' && <VehicleBrochureView org="rd" />}
            {activeSection === 'vehicles-pol' && <VehicleBrochureView org="pol" />}

            {activeSection === 'fms-status' && (
              <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-8 sm:py-8 space-y-6">
                <div className="space-y-2">
                  <div className="text-[11.5px] font-semibold uppercase tracking-[0.09em] text-[var(--kc-accent-blue)]">
                    Leitstellen-Wissen · Funkmeldesystem
                  </div>
                  <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                    Funkstatus (FMS 0 bis 9)
                  </h1>
                  <p className="max-w-2xl text-[14.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                    Standardisierte Statusmeldungen zwischen Einsatzfahrzeug und
                    Leitstelle für eine schnelle Übersicht auf dem Zweitmonitor.
                  </p>
                </div>

                <div className="inline-flex flex-wrap gap-1.5 rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-segmented)] p-1">
                  {[
                    { id: 'all', label: 'Alle Status (0 bis 9)' },
                    { id: 'vehicle', label: 'Fahrzeug → Leitstelle' },
                    { id: 'priority', label: 'Notruf & Sprechwunsch' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() =>
                        setFmsFilter(tab.id as 'all' | 'vehicle' | 'priority')
                      }
                      className={cn(
                        'rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer',
                        fmsFilter === tab.id
                          ? 'bg-[var(--kc-tab-active-bg)] text-[var(--kc-tab-active-text)] shadow-xs'
                          : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="w-full max-w-full overflow-x-auto rounded-2xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-glass)]">
                  <table className="w-full min-w-[600px] text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[var(--kc-border-panel)] text-[11px] uppercase tracking-[0.07em] text-[var(--kc-text-muted)]">
                        <th className="px-4 py-3 font-semibold w-20">Status</th>
                        <th className="px-4 py-3 font-semibold">Bedeutung</th>
                        <th className="px-4 py-3 font-semibold">
                          Leitstellen-Hinweis
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--kc-border-subtle)]">
                      {filteredFms.map((row) => {
                        const badgeStyle = {
                          ok: 'border-[var(--kc-status-ok-border)] bg-[var(--kc-status-ok-bg)] text-[var(--kc-status-ok)]',
                          info: 'border-[var(--kc-accent-blue-border)] bg-[var(--kc-accent-blue-soft)] text-[var(--kc-accent-blue)]',
                          warn: 'border-[var(--kc-status-warn-border)] bg-[var(--kc-status-warn-bg)] text-[var(--kc-status-warn)]',
                          danger:
                            'border-[var(--kc-status-danger-border)] bg-[var(--kc-status-danger-bg)] text-[var(--kc-status-danger)]',
                          neutral:
                            'border-[var(--kc-border-strong)] bg-[var(--kc-surface-tile)] text-[var(--kc-text-secondary)]',
                        }[row.tone];

                        return (
                          <tr
                            key={row.code}
                            className="align-top transition-colors hover:bg-[var(--kc-surface-muted)]"
                          >
                            <td className="px-4 py-3.5">
                              <span
                                className={cn(
                                  'inline-flex h-8 w-11 items-center justify-center rounded-lg border font-mono-tabular text-[13.5px] font-semibold',
                                  badgeStyle
                                )}
                              >
                                S{row.code}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 space-y-1">
                              <div className="font-semibold text-[var(--kc-text-primary)]">
                                {row.title}
                              </div>
                              <p className="text-[12.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                                {row.description}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 text-[12.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                              <div className="mb-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--kc-text-muted)]">
                                {row.direction}
                              </div>
                              {row.dispatchNote}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeSection === 'emergency-call' && (
              <EmergencyCallTool embedded />
            )}

            {renderSubpageBottomPager()}
          </motion.div>
        )}
      </AnimatePresence>
    </GuideShellLayout>
  );
}
