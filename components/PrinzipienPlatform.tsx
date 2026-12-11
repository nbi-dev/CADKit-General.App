'use client';

import React, { useState, useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ShieldCheck,
  Compass,
  HeartHandshake,
  Lock,
  Scale,
  Map as MapIcon,
  Code2,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  HardDrive,
  FileCheck2,
  Github,
} from 'lucide-react';
import {
  GuideShellLayout,
  GuideCallout,
  type GuideNavGroup,
} from '@/components/GuideShellLayout';
import { TransitionLink } from '@/components/AppTransitionProvider';
import { DocGithubTrigger } from '@/components/DocGithubTrigger';
import { cn } from '@/lib/utils';

type PrinzipienSectionId = 'overview' | '01' | '02' | '03' | '04' | '05' | '06';

interface TransparencyCheckItem {
  id: 'local-data' | 'fair-play' | 'source-code';
  question: string;
  eyebrow: string;
  answer: string;
  highlights: string[];
  targetSection: PrinzipienSectionId;
  targetLabel: string;
  showGithubButton?: boolean;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const TRANSPARENCY_CHECKS: TransparencyCheckItem[] = [
  {
    id: 'local-data',
    question: 'Welche Daten bleiben lokal?',
    eyebrow: 'Zero-Login · Browser-Speicher',
    answer:
      'Sämtliche Eingaben in CADKit Calc und gezeichnete Einsatzgebiets-Polygone in CADKit Map bleiben ausschließlich im Arbeitsspeicher deines Browsers. Es gibt keine Benutzerkonten, keine Tracking-Cookies und keine Werbe-IDs.',
    highlights: [
      'localStorage: nur cadkit-theme (Dark/Light Mode)',
      'sessionStorage: nur 5-Minuten-Cache für den In-App GitHub Explorer',
      'Kein Account, kein Login, keine Analytics-Skripte',
    ],
    targetSection: '03',
    targetLabel: 'Kapitel 03: Zero-Login & lokaler Speicher öffnen',
    Icon: HardDrive,
  },
  {
    id: 'fair-play',
    question: 'Wie hält sich CADKit an Spielregeln?',
    eyebrow: 'Fair Play · Keine Automatisierung',
    answer:
      'CADKit arbeitet strikt außerhalb von Rescue Operator als reines Zweitmonitor-Hilfsmittel, genau wie ein Stadtplan oder ein Tabellenblatt. Es gibt weder Bots noch Browser-Injections noch Abfragen interner Spiel-APIs.',
    highlights: [
      'Keine automatisierten Klicks, Alarmierungen oder Userscripts',
      'Kein Auslesen geschützter Spiel-Tokens oder inoffizieller Endpunkte',
      '100 % manuelle Eingaben & offene OpenStreetMap-Geodaten',
    ],
    targetSection: '04',
    targetLabel: 'Kapitel 04: Spielregeln & AGB-Konformität öffnen',
    Icon: FileCheck2,
  },
  {
    id: 'source-code',
    question: 'Wo finde ich den Quellcode?',
    eyebrow: 'MIT-Lizenz · Open Source',
    answer:
      'Der gesamte Quellcode von CADKit ist öffentlich unter der MIT-Lizenz im Repository nbi-dev/CADKit-General.App einsehbar. Du kannst Dateien und Commits direkt im integrierten In-App GitHub Explorer prüfen.',
    highlights: [
      'Öffentliches Repository: nbi-dev/CADKit-General.App',
      'Transparente MIT-Lizenz ohne geschlossene Tracking-Module',
      'Direktkontakt per E-Mail an support-ck@ik.me & nbi@ik.me',
    ],
    targetSection: '06',
    targetLabel: 'Kapitel 06: Open Source & Kontakt öffnen',
    showGithubButton: true,
    Icon: Github,
  },
];

const CHAPTER_ORDER: Array<{
  id: PrinzipienSectionId;
  number: string;
  title: string;
  summary: string;
}> = [
  {
    id: '01',
    number: '01',
    title: 'Leitbild & Unabhängigkeit',
    summary: 'Eigenständiges Community-Werkzeughaus ohne Verbindung zur NORDX Studios eGbR.',
  },
  {
    id: '02',
    number: '02',
    title: 'Kostenlos & werbefrei',
    summary: 'Keine Paywalls, keine Abos, keine Werbebanner und keine Dark Patterns.',
  },
  {
    id: '03',
    number: '03',
    title: 'Zero-Login & lokaler Speicher',
    summary: 'Datensparsamkeit ab Architektur-Ebene mit transparenter Speicherübersicht.',
  },
  {
    id: '04',
    number: '04',
    title: 'Spielregeln, AGB & API-Konformität',
    summary: 'Strikt externe Planung ohne Automatisierung, Bots oder Eingriffe in das Spiel.',
  },
  {
    id: '05',
    number: '05',
    title: 'OpenStreetMap & offene Geodaten',
    summary: 'CARTO, Nominatim, Overpass & OSRM unter sauberer ODbL-1.0-Quellenangabe.',
  },
  {
    id: '06',
    number: '06',
    title: 'Open Source, MIT-Lizenz & Kontakt',
    summary: 'Quelloffen prüfbar im In-App GitHub Explorer und direkt erreichbare Ansprechpartner.',
  },
];

export function PrinzipienPlatform() {
  const [activeSection, setActiveSection] =
    useState<PrinzipienSectionId>('overview');
  const [selectedCheckId, setSelectedCheckId] =
    useState<TransparencyCheckItem['id']>('local-data');

  const activeCheck =
    TRANSPARENCY_CHECKS.find((item) => item.id === selectedCheckId) ??
    TRANSPARENCY_CHECKS[0];

  const navGroups: GuideNavGroup[] = useMemo(
    () => [
      {
        id: 'grundlagen',
        label: 'Grundlagen',
        items: [
          {
            id: 'overview',
            label: 'Übersicht & Transparenz-Check',
            shortLabel: 'Prinzipien',
            icon: <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />,
          },
          {
            id: '01',
            label: '01 Leitbild & Unabhängigkeit',
            shortLabel: '01 Leitbild',
            icon: <Compass className="h-4 w-4" strokeWidth={1.75} />,
          },
          {
            id: '02',
            label: '02 Kostenlos & werbefrei',
            shortLabel: '02 Kostenlos',
            icon: <HeartHandshake className="h-4 w-4" strokeWidth={1.75} />,
          },
        ],
      },
      {
        id: 'technik-datenschutz',
        label: 'Technik & Datenschutz',
        items: [
          {
            id: '03',
            label: '03 Zero-Login & lokaler Speicher',
            shortLabel: '03 Datenschutz',
            icon: <Lock className="h-4 w-4" strokeWidth={1.75} />,
          },
          {
            id: '04',
            label: '04 Spielregeln, AGB & API-Konformität',
            shortLabel: '04 Spielregeln',
            icon: <Scale className="h-4 w-4" strokeWidth={1.75} />,
          },
          {
            id: '05',
            label: '05 OpenStreetMap & offene Geodaten',
            shortLabel: '05 OpenStreetMap',
            icon: <MapIcon className="h-4 w-4" strokeWidth={1.75} />,
          },
          {
            id: '06',
            label: '06 Open Source, MIT-Lizenz & Kontakt',
            shortLabel: '06 Open Source',
            icon: <Code2 className="h-4 w-4" strokeWidth={1.75} />,
          },
        ],
      },
    ],
    []
  );

  const renderChapterPager = (currentId: PrinzipienSectionId) => {
    const idx = CHAPTER_ORDER.findIndex((c) => c.id === currentId);
    if (idx === -1) return null;
    const prev = idx > 0 ? CHAPTER_ORDER[idx - 1] : null;
    const next = idx < CHAPTER_ORDER.length - 1 ? CHAPTER_ORDER[idx + 1] : null;

    return (
      <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--kc-border-subtle)] pt-6">
        {prev ? (
          <button
            type="button"
            onClick={() => setActiveSection(prev.id)}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-4 py-2.5 text-[13px] font-medium text-[var(--kc-text-primary)] hover:border-[var(--kc-border-strong)] hover:bg-[var(--kc-surface-tile-hover)] transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.8} />
            <span>
              {prev.number} {prev.title}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setActiveSection('overview')}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-4 py-2.5 text-[13px] font-medium text-[var(--kc-text-primary)] hover:border-[var(--kc-border-strong)] hover:bg-[var(--kc-surface-tile-hover)] transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.8} />
            <span>Übersicht &amp; Transparenz-Check</span>
          </button>
        )}

        {next && (
          <button
            type="button"
            onClick={() => setActiveSection(next.id)}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--kc-btn-primary-bg)] px-4 py-2.5 text-[13px] font-semibold text-[var(--kc-btn-primary-text)] hover:bg-[var(--kc-btn-primary-hover)] transition-colors cursor-pointer"
          >
            <span>
              {next.number} {next.title}
            </span>
            <ChevronRight className="h-4 w-4" strokeWidth={1.85} />
          </button>
        )}
      </div>
    );
  };

  return (
    <GuideShellLayout
      areaTitle="CADKit Prinzipien"
      shortTitle="Prinzipien"
      areaSubtitle="Leitbild · Stand 2026"
      groups={navGroups}
      activeId={activeSection}
      onSelect={(id) => setActiveSection(id as PrinzipienSectionId)}
    >
      <AnimatePresence mode="wait">
        {activeSection === 'overview' && (
          <motion.div
            key="prinzipien-overview"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            {/* Hero Header */}
            <section className="relative overflow-hidden border-b border-[var(--kc-border-subtle)] kc-map-fallback-grid">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[var(--kc-bg-canvas)] to-transparent"
              />
              <div className="relative mx-auto w-full max-w-4xl px-4 pb-10 pt-10 sm:px-8 sm:pb-12 sm:pt-14">
                <div className="inline-flex items-center gap-2 rounded-full border border-[var(--kc-border-panel)] bg-[var(--kc-surface-glass)] px-3 py-1 text-[11.5px] font-medium text-[var(--kc-text-secondary)] backdrop-blur-md">
                  <ShieldCheck
                    className="h-3.5 w-3.5 text-[var(--kc-status-ok)]"
                    strokeWidth={1.8}
                  />
                  <span>Grundlagendokument · NBI-CADKit · Stand 2026</span>
                </div>
                <h1 className="mt-4 max-w-2xl text-[28px] sm:text-[36px] font-semibold leading-[1.14] tracking-[-0.025em] text-[var(--kc-text-primary)]">
                  CADKit Prinzipien &amp; Leitbild
                </h1>
                <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-[var(--kc-text-secondary)]">
                  Die verbindlichen Grundsätze hinter CADKit: strikte
                  Unabhängigkeit, dauerhafte Kostenfreiheit, lokaler Datenschutz
                  ohne Benutzerkonten sowie transparente Open-Source- und
                  Open-Data-Nutzung.
                </p>
              </div>
            </section>

            {/* Interactive Transparenz-Check + Chapter Directory */}
            <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8 sm:py-10 space-y-10">
              {/* Interactive Transparenz-Check */}
              <section
                aria-labelledby="transparency-check-heading"
                className="space-y-4"
              >
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[var(--kc-accent-blue)]">
                    Interaktiver Transparenz-Check
                  </div>
                  <h2
                    id="transparency-check-heading"
                    className="mt-1 text-[19px] font-semibold tracking-tight text-[var(--kc-text-primary)]"
                  >
                    Drei direkte Antworten, ohne Kleingedrucktes
                  </h2>
                </div>

                {/* 3 Clickable Question Cards */}
                <div
                  className="grid grid-cols-1 gap-3 md:grid-cols-3"
                  role="tablist"
                  aria-label="Transparenz-Check Fragen"
                >
                  {TRANSPARENCY_CHECKS.map((item) => {
                    const isSelected = item.id === activeCheck.id;
                    const Icon = item.Icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => setSelectedCheckId(item.id)}
                        className={cn(
                          'flex flex-col items-start rounded-2xl border p-4 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                          isSelected
                            ? 'border-[var(--kc-accent-blue-border)] bg-[var(--kc-accent-blue-soft)]'
                            : 'border-[var(--kc-border-panel)] bg-[var(--kc-surface-glass)] hover:border-[var(--kc-border-strong)]'
                        )}
                      >
                        <div
                          className={cn(
                            'flex h-9 w-9 items-center justify-center rounded-xl border',
                            isSelected
                              ? 'border-[var(--kc-accent-blue-border)] bg-[var(--kc-bg-canvas)]/75 text-[var(--kc-accent-blue)]'
                              : 'border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] text-[var(--kc-text-secondary)]'
                          )}
                        >
                          <Icon className="h-4.5 w-4.5" strokeWidth={1.75} />
                        </div>
                        <div className="mt-3 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-text-muted)]">
                          {item.eyebrow}
                        </div>
                        <div className="mt-1 text-[14.5px] font-semibold text-[var(--kc-text-primary)]">
                          {item.question}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Honest Answer Reveal Box */}
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeCheck.id}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    transition={{ duration: 0.16 }}
                    data-testid="transparency-answer-box"
                    className="kc-panel p-5 sm:p-6 space-y-4"
                  >
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-accent-blue)]">
                        {activeCheck.eyebrow}
                      </div>
                      <h3 className="text-[17px] font-semibold text-[var(--kc-text-primary)]">
                        {activeCheck.question}
                      </h3>
                      <p className="text-[14px] leading-relaxed text-[var(--kc-text-secondary)]">
                        {activeCheck.answer}
                      </p>
                    </div>

                    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {activeCheck.highlights.map((point) => (
                        <li
                          key={point}
                          className="rounded-xl border border-[var(--kc-border-subtle)] bg-[var(--kc-surface-tile)] px-3.5 py-2.5 text-[12.5px] leading-snug text-[var(--kc-text-primary)]"
                        >
                          {point}
                        </li>
                      ))}
                    </ul>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => setActiveSection(activeCheck.targetSection)}
                        className="inline-flex items-center gap-2 rounded-xl bg-[var(--kc-btn-primary-bg)] px-4 py-2.5 text-[13px] font-semibold text-[var(--kc-btn-primary-text)] hover:bg-[var(--kc-btn-primary-hover)] transition-colors cursor-pointer"
                      >
                        <span>{activeCheck.targetLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.9} />
                      </button>

                      {activeCheck.showGithubButton && (
                        <DocGithubTrigger label="GitHub Explorer direkt öffnen" />
                      )}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </section>

              {/* All 6 Chapters Directory */}
              <section aria-labelledby="chapters-overview-heading" className="space-y-4">
                <h2
                  id="chapters-overview-heading"
                  className="text-[18px] font-semibold tracking-tight text-[var(--kc-text-primary)]"
                >
                  Alle Kapitel im Überblick
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {CHAPTER_ORDER.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setActiveSection(ch.id)}
                      className="group kc-panel p-4 text-left transition-colors hover:border-[var(--kc-accent-blue-border)] cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tabular text-[12px] font-semibold text-[var(--kc-accent-blue)]">
                          {ch.number}
                        </span>
                        <ArrowRight
                          className="h-3.5 w-3.5 text-[var(--kc-text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--kc-accent-blue)]"
                          strokeWidth={1.85}
                        />
                      </div>
                      <div className="mt-2 text-[14.5px] font-semibold text-[var(--kc-text-primary)]">
                        {ch.title}
                      </div>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                        {ch.summary}
                      </p>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          </motion.div>
        )}

        {activeSection === '01' && (
          <motion.article
            key="prinzipien-01"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 sm:py-10 space-y-5"
          >
            <div className="flex items-center gap-2.5 text-[12px] font-semibold uppercase tracking-[0.09em] text-[var(--kc-accent-blue)]">
              <span className="font-mono-tabular">01</span>
              <span>Leitbild &amp; Unabhängigkeit</span>
            </div>
            <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
              Ein unabhängiges Werkzeughaus für den Zweitmonitor
            </h1>
            <p className="text-[15px] leading-[1.75] text-[var(--kc-text-secondary)]">
              CADKit ist ein eigenständiges, nicht-kommerzielles Community-Projekt
              von{' '}
              <strong className="font-medium text-[var(--kc-text-primary)]">
                Noel Binder (NBI-CADKit)
              </strong>
              . Die Plattform stellt externe Planungs-, Karten-, Dokumentations-
              und Rechenwerkzeuge bereit, die während einer Leitstellensitzung
              ruhig und aufgeräumt auf dem Zweitmonitor neben dem Spiel{' '}
              <em>Rescue Operator</em> genutzt werden können.
            </p>
            <p className="text-[15px] leading-[1.75] text-[var(--kc-text-secondary)]">
              Zwischen CADKit und der{' '}
              <strong className="font-medium text-[var(--kc-text-primary)]">
                NORDX Studios eGbR
              </strong>{' '}
              oder dem Spiel <em>Rescue Operator</em> besteht keinerlei
              geschäftliche, organisatorische, technische oder vertragliche
              Verbindung. CADKit ist ausdrücklich keine offizielle Anwendung des
              Spieleentwicklers. Sämtliche genannten Spiel- und Fachbegriffe
              dienen ausschließlich der sachlichen Einordnung der
              Nutzungskompatibilität; alle Marken-, Namens- und Urheberrechte
              verbleiben bei den jeweiligen Rechteinhabern.
            </p>

            <GuideCallout
              tone="info"
              title="Klare Trennung von Spiel und Werkzeug"
            >
              CADKit orientiert sich visuell an einer ruhigen,
              leitstellentauglichen Oberfläche, bleibt inhaltlich und rechtlich
              jedoch ein vollständig getrenntes externes Hilfsmittel ohne Zugriff
              auf Spielstände oder Betreiber-Infrastruktur.
            </GuideCallout>

            {renderChapterPager('01')}
          </motion.article>
        )}

        {activeSection === '02' && (
          <motion.article
            key="prinzipien-02"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 sm:py-10 space-y-5"
          >
            <div className="flex items-center gap-2.5 text-[12px] font-semibold uppercase tracking-[0.09em] text-[var(--kc-accent-blue)]">
              <span className="font-mono-tabular">02</span>
              <span>Dauerhaft kostenlos &amp; werbefrei</span>
            </div>
            <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
              Keine Paywalls, keine Werbung, keine Dark Patterns
            </h1>
            <p className="text-[15px] leading-[1.75] text-[var(--kc-text-secondary)]">
              Alle Werkzeuge unter dem Dach von CADKit, von den sofort
              nutzbaren Minitools bis hin zu den Hauptmodulen wie dem
              Rufnamen-Guide und dem BOS-Wiki, sind dauerhaft kostenlos
              zugänglich.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-1">
              <div className="kc-tile p-4">
                <div className="text-[13.5px] font-semibold text-[var(--kc-text-primary)]">
                  Keine Abos &amp; Paywalls
                </div>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                  Kein Premium-Modell, keine künstlich gesperrten
                  Rechenfunktionen und keine kostenpflichtigen Exporte.
                </p>
              </div>
              <div className="kc-tile p-4">
                <div className="text-[13.5px] font-semibold text-[var(--kc-text-primary)]">
                  Keine Werbebanner
                </div>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                  Kein Ad-Netzwerk, keine Pop-ups und keine gesponserten
                  Einblendungen, die vom Zweitmonitor ablenken.
                </p>
              </div>
              <div className="kc-tile p-4">
                <div className="text-[13.5px] font-semibold text-[var(--kc-text-primary)]">
                  Fokus auf Nutzwert
                </div>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                  Jede Funktion wird nur dann veröffentlicht, wenn sie sachlich
                  belastbar, präzise und direkt benutzbar ist.
                </p>
              </div>
            </div>

            {renderChapterPager('02')}
          </motion.article>
        )}

        {activeSection === '03' && (
          <motion.article
            key="prinzipien-03"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 sm:py-10 space-y-5"
          >
            <div className="flex items-center gap-2.5 text-[12px] font-semibold uppercase tracking-[0.09em] text-[var(--kc-accent-blue)]">
              <span className="font-mono-tabular">03</span>
              <span>Zero-Login &amp; lokaler Speicher</span>
            </div>
            <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
              Datensparsamkeit als technische Architektur
            </h1>
            <p className="text-[15px] leading-[1.75] text-[var(--kc-text-secondary)]">
              CADKit verzichtet bewusst vollständig auf Benutzerkonten, Logins,
              Session-Cookies, Werbe-IDs und Reichweiten-Tracker. Rechenwerte in{' '}
              <em>CADKit Calc</em> und gezeichnete Einsatzgebiets-Polygone in{' '}
              <em>CADKit Map</em> verbleiben ausschließlich im Arbeitsspeicher
              deines Browsers.
            </p>

            <div className="w-full max-w-full overflow-x-auto rounded-2xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)]">
              <table className="w-full min-w-[480px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--kc-border-panel)] text-[11px] uppercase tracking-[0.07em] text-[var(--kc-text-muted)]">
                    <th className="px-4 py-3 font-semibold">Speicherort</th>
                    <th className="px-4 py-3 font-semibold">Schlüssel</th>
                    <th className="px-4 py-3 font-semibold">
                      Zweck &amp; Lebensdauer
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--kc-border-subtle)] text-[var(--kc-text-secondary)]">
                  <tr>
                    <td className="px-4 py-3 font-medium text-[var(--kc-text-primary)]">
                      localStorage
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-[12px]">
                      cadkit-theme
                    </td>
                    <td className="px-4 py-3">
                      Merkt sich lokal deine gewählte Oberfläche (Dark oder
                      Light Mode).
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-medium text-[var(--kc-text-primary)]">
                      sessionStorage
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-[12px]">
                      cadkit-gh-cache:v1:*
                    </td>
                    <td className="px-4 py-3">
                      Kurzzeitiger 5-Minuten-Cache im In-App GitHub Explorer zur
                      Schonung der öffentlichen GitHub-API-Rate-Limits.
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-medium text-[var(--kc-text-primary)]">
                      Cookies / Tracker
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-[12px]">
                      Keine
                    </td>
                    <td className="px-4 py-3">
                      Es werden weder First-Party- noch
                      Third-Party-Tracking-Cookies gesetzt.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="text-[14px] leading-relaxed text-[var(--kc-text-secondary)]">
              Die vollständigen rechtlichen Angaben findest du jederzeit im{' '}
              <TransitionLink
                href="/datenschutz"
                className="font-medium text-[var(--kc-text-primary)] underline decoration-[var(--kc-border-strong)] underline-offset-4 hover:text-[var(--kc-accent-blue)]"
              >
                Datenschutzhinweis (DSGVO)
              </TransitionLink>{' '}
              sowie im{' '}
              <TransitionLink
                href="/impressum"
                className="font-medium text-[var(--kc-text-primary)] underline decoration-[var(--kc-border-strong)] underline-offset-4 hover:text-[var(--kc-accent-blue)]"
              >
                Impressum
              </TransitionLink>
              .
            </p>

            {renderChapterPager('03')}
          </motion.article>
        )}

        {activeSection === '04' && (
          <motion.article
            key="prinzipien-04"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 sm:py-10 space-y-5"
          >
            <div className="flex items-center gap-2.5 text-[12px] font-semibold uppercase tracking-[0.09em] text-[var(--kc-accent-blue)]">
              <span className="font-mono-tabular">04</span>
              <span>Spielregeln, AGB &amp; API-Konformität</span>
            </div>
            <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
              Strikt externe Planung: kein Eingriff in das Spiel
            </h1>
            <p className="text-[15px] leading-[1.75] text-[var(--kc-text-secondary)]">
              CADKit respektiert die Spielregeln, Fair-Play-Grundsätze und
              Allgemeinen Geschäftsbedingungen von <em>Rescue Operator</em>{' '}
              vollumfänglich. Alle CADKit-Werkzeuge arbeiten strikt außerhalb
              des Spiel-Clients als reine Planungs-, Orientierungs- und
              Rechenhilfen.
            </p>
            <ul className="space-y-2.5 text-[14.5px] leading-relaxed text-[var(--kc-text-secondary)] list-disc pl-5">
              <li>
                <strong className="font-medium text-[var(--kc-text-primary)]">
                  Keine Automatisierung oder Bots:
                </strong>{' '}
                CADKit sendet keinerlei Aktionen, Alarmierungen oder Klicks an
                das Spiel und enthält keine Userscripts oder Browser-Injections.
              </li>
              <li>
                <strong className="font-medium text-[var(--kc-text-primary)]">
                  Kein Auslesen geschützter Spiel-APIs:
                </strong>{' '}
                Es werden weder Sitzungs-Tokens noch inoffizielle Endpunkte
                abgefragt oder umgangen.
              </li>
              <li>
                <strong className="font-medium text-[var(--kc-text-primary)]">
                  Reine Handplanung:
                </strong>{' '}
                Alle Parameter in den Rechnern und auf der Karte werden bewusst
                manuell eingegeben oder aus öffentlichen Geodatenbanken
                (OpenStreetMap) bezogen.
              </li>
            </ul>

            <GuideCallout tone="ok" title="Fair-Play-Verpflichtung">
              CADKit ergänzt die eigene Leitstellenplanung ähnlich wie ein
              Tabellenkalkulationsblatt oder ein gedruckter Stadtplan auf dem
              Schreibtisch, ohne unfaire spielmechanische Vorteile oder
              Eingriffe.
            </GuideCallout>

            {renderChapterPager('04')}
          </motion.article>
        )}

        {activeSection === '05' && (
          <motion.article
            key="prinzipien-05"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 sm:py-10 space-y-5"
          >
            <div className="flex items-center gap-2.5 text-[12px] font-semibold uppercase tracking-[0.09em] text-[var(--kc-accent-blue)]">
              <span className="font-mono-tabular">05</span>
              <span>OpenStreetMap &amp; offene Geodaten</span>
            </div>
            <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
              Offene Kartengrundlagen mit sauberer Quellenangabe
            </h1>
            <p className="text-[15px] leading-[1.75] text-[var(--kc-text-secondary)]">
              Die geografischen Ansichten und Realbau-Abfragen in CADKit
              basieren vollständig auf freien, öffentlich gepflegten Geodaten
              der{' '}
              <strong className="font-medium text-[var(--kc-text-primary)]">
                OpenStreetMap-Community
              </strong>{' '}
              (lizenziert unter der{' '}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--kc-text-primary)] underline decoration-[var(--kc-border-strong)] underline-offset-4 hover:text-[var(--kc-accent-blue)]"
              >
                Open Database License ODbL 1.0
              </a>
              ).
            </p>

            <div className="w-full max-w-full overflow-x-auto rounded-2xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)]">
              <table className="w-full min-w-[520px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--kc-border-panel)] text-[11px] uppercase tracking-[0.07em] text-[var(--kc-text-muted)]">
                    <th className="px-4 py-3 font-semibold">Dienst / Quelle</th>
                    <th className="px-4 py-3 font-semibold">
                      Einsatz in CADKit
                    </th>
                    <th className="px-4 py-3 font-semibold">
                      Lizenz / Hinweis
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--kc-border-subtle)] text-[var(--kc-text-secondary)]">
                  <tr>
                    <td className="px-4 py-3 font-medium text-[var(--kc-text-primary)]">
                      CARTO Basemaps
                    </td>
                    <td className="px-4 py-3">
                      Minimalistische Kartenkacheln (Dark Matter &amp; Positron)
                      für den Hub-Hero und die GIS-Kartenansicht.
                    </td>
                    <td className="px-4 py-3">© CARTO · © OpenStreetMap</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-medium text-[var(--kc-text-primary)]">
                      Nominatim
                    </td>
                    <td className="px-4 py-3">
                      Orts-, Gemeinde- und Kreissuche inklusive realer
                      Verwaltungsgrenzen in CADKit Map.
                    </td>
                    <td className="px-4 py-3">ODbL 1.0 · OSM Foundation</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-medium text-[var(--kc-text-primary)]">
                      Overpass API
                    </td>
                    <td className="px-4 py-3">
                      Abfrage realer Standorte von Feuerwehr-, Polizei-,
                      Rettungs- und Klinik-Einrichtungen im gewählten
                      Kartenausschnitt.
                    </td>
                    <td className="px-4 py-3">ODbL 1.0 · Live-Abfrage</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-medium text-[var(--kc-text-primary)]">
                      OSRM Routing Engine
                    </td>
                    <td className="px-4 py-3">
                      Straßenbasierte Fahrzeit- und Erreichbarkeitsabschätzung
                      im Realbau-GIS.
                    </td>
                    <td className="px-4 py-3">OSM-Straßennetz (ODbL 1.0)</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {renderChapterPager('05')}
          </motion.article>
        )}

        {activeSection === '06' && (
          <motion.article
            key="prinzipien-06"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 sm:py-10 space-y-5"
          >
            <div className="flex items-center gap-2.5 text-[12px] font-semibold uppercase tracking-[0.09em] text-[var(--kc-accent-blue)]">
              <span className="font-mono-tabular">06</span>
              <span>Open Source, MIT-Lizenz &amp; Kontakt</span>
            </div>
            <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
              Quelloffen unter MIT-Lizenz &amp; direkt erreichbar
            </h1>
            <p className="text-[15px] leading-[1.75] text-[var(--kc-text-secondary)]">
              Der Quellcode von CADKit ist öffentlich einsehbar und unter der{' '}
              <strong className="font-medium text-[var(--kc-text-primary)]">
                MIT-Lizenz
              </strong>{' '}
              veröffentlicht. Du kannst die aktuelle Repository-Struktur,
              Dateien und Commit-Historie von{' '}
              <span className="font-mono-tabular text-[13.5px] text-[var(--kc-text-primary)]">
                nbi-dev/CADKit-General.App
              </span>{' '}
              direkt im integrierten In-App GitHub Explorer prüfen, ohne CADKit
              verlassen zu müssen.
            </p>

            <div className="pt-1">
              <DocGithubTrigger />
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="kc-tile p-4">
                <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-text-muted)]">
                  Support &amp; Rückmeldungen
                </div>
                <a
                  href="mailto:support-ck@ik.me"
                  className="mt-1.5 inline-block font-mono-tabular text-[14px] font-medium text-[var(--kc-text-primary)] hover:text-[var(--kc-accent-blue)] transition-colors"
                >
                  support-ck@ik.me
                </a>
                <p className="mt-1 text-[12.5px] text-[var(--kc-text-secondary)]">
                  Fehlerberichte, Quellenhinweise für das BOS-Wiki und
                  Funktionswünsche.
                </p>
              </div>
              <div className="kc-tile p-4">
                <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-text-muted)]">
                  Projektverantwortlicher
                </div>
                <a
                  href="mailto:nbi@ik.me"
                  className="mt-1.5 inline-block font-mono-tabular text-[14px] font-medium text-[var(--kc-text-primary)] hover:text-[var(--kc-accent-blue)] transition-colors"
                >
                  nbi@ik.me
                </a>
                <p className="mt-1 text-[12.5px] text-[var(--kc-text-secondary)]">
                  Noel Binder (NBI-CADKit) · Rechtliche und redaktionelle
                  Anfragen.
                </p>
              </div>
            </div>

            {renderChapterPager('06')}
          </motion.article>
        )}
      </AnimatePresence>
    </GuideShellLayout>
  );
}
