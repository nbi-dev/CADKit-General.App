'use client';

import React from 'react';
import { motion } from 'motion/react';
import {
  Radio,
  BookOpen,
  Map,
  Calculator,
  PhoneCall,
  ClipboardList,
  Compass,
  ArrowRight,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { TransitionLink } from '@/components/AppTransitionProvider';

export function ToolLaunchpad() {
  return (
    <div className="relative z-10 mx-auto max-w-[1280px] space-y-12 px-4 pb-12 sm:px-6 lg:px-8">
      {/* ================================================================
          SEKTION 1: KOMMENDE HAUPTTOOLS (IN PLANUNG / AUFBAU)
         ================================================================ */}
      <section aria-labelledby="upcoming-tools-heading">
        <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--kc-text-muted)]">
              Ausbau &amp; Dokumentation
            </p>
            <h2
              id="upcoming-tools-heading"
              className="mt-1 text-[20px] font-semibold tracking-tight text-[var(--kc-text-primary)]"
            >
              Kommende Haupttools
            </h2>
          </div>
          <p className="text-[13px] text-[var(--kc-text-secondary)]">
            Datenbestände werden ausschließlich aus verifizierten, öffentlichen
            Quellen aufgebaut.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 items-stretch">
          {/* Upcoming Tool 1: Funkrufnamen-Generator */}
          <motion.article
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
            className="kc-panel relative flex flex-col overflow-hidden transition-colors duration-150 hover:border-[var(--kc-border-strong)]"
          >
            <div className="relative flex flex-1 flex-col p-5 sm:p-6">
              <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="flex w-full sm:w-auto items-center gap-3.5 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-tile)] text-[var(--kc-text-primary)]">
                    <Radio className="h-5 w-5" strokeWidth={1.5} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[17px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                      Funkrufnamen-Generator
                    </h3>
                    <p className="text-[13px] text-[var(--kc-text-secondary)]">
                      Strukturierte BOS-Rufnamenplanung nach Bundesland
                    </p>
                  </div>
                </div>

                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0"
                  style={{
                    color: 'var(--kc-status-warn)',
                    backgroundColor: 'var(--kc-status-warn-bg)',
                    borderColor: 'var(--kc-status-warn-border)',
                  }}
                >
                  <Clock className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                  In Vorbereitung
                </span>
              </div>

              <p className="mt-4 text-[14px] leading-relaxed text-[var(--kc-text-secondary)]">
                Unterstützt künftig die systematische Zusammenstellung von
                Funkrufnamen für Feuerwehr, Rettungsdienst und Katastrophenschutz
                auf Basis dokumentierter, öffentlich zugänglicher Länderregelungen.
              </p>

              <div className="mt-auto pt-6">
                <TransitionLink
                  href="/wiki#funkrufnamen-systematik"
                  className="group flex w-full items-center justify-between rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-4 py-3 text-[13px] font-medium text-[var(--kc-text-primary)] transition-colors duration-150 hover:border-[var(--kc-border-strong)] hover:bg-[var(--kc-surface-tile-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <span>Systematik &amp; Aufbaustand im Wiki ansehen</span>
                  <ArrowRight
                    className="h-4 w-4 text-[var(--kc-text-secondary)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--kc-text-primary)]"
                    strokeWidth={1.75}
                  />
                </TransitionLink>
              </div>
            </div>
          </motion.article>

          {/* Upcoming Tool 2: CADKit Fahrzeugbroschüre & BOS-Wiki */}
          <motion.article
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="kc-panel relative flex flex-col overflow-hidden transition-colors duration-150 hover:border-[var(--kc-border-strong)]"
          >
            <div className="relative flex flex-1 flex-col p-5 sm:p-6">
              <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="flex w-full sm:w-auto items-center gap-3.5 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-tile)] text-[var(--kc-text-primary)]">
                    <BookOpen className="h-5 w-5" strokeWidth={1.5} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[17px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                      CADKit Fahrzeugbroschüre &amp; BOS-Wiki
                    </h3>
                    <p className="text-[13px] text-[var(--kc-text-secondary)]">
                      Nachschlagewerk für Feuerwehr, Rettungsdienst &amp; Polizei
                    </p>
                  </div>
                </div>

                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0"
                  style={{
                    color: 'var(--kc-status-warn)',
                    backgroundColor: 'var(--kc-status-warn-bg)',
                    borderColor: 'var(--kc-status-warn-border)',
                  }}
                >
                  <Clock className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                  In Vorbereitung
                </span>
              </div>

              <p className="mt-4 text-[14px] leading-relaxed text-[var(--kc-text-secondary)]">
                Sachlich recherchierte Dokumentationsstruktur für Fahrzeugtypen,
                taktische Grundlagen und Hinweise zu nicht-öffentlichen
                Kennungen, klar getrennt im Vollbild-Lesemodus.
              </p>

              <div className="mt-auto pt-6">
                <TransitionLink
                  href="/wiki"
                  className="group flex w-full items-center justify-between rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-4 py-3 text-[13px] font-medium text-[var(--kc-text-primary)] transition-colors duration-150 hover:border-[var(--kc-border-strong)] hover:bg-[var(--kc-surface-tile-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <span>BOS-Wiki im Dokument-Modus öffnen</span>
                  <ArrowRight
                    className="h-4 w-4 text-[var(--kc-text-secondary)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--kc-text-primary)]"
                    strokeWidth={1.75}
                  />
                </TransitionLink>
              </div>
            </div>
          </motion.article>
        </div>
      </section>

      {/* ================================================================
          SEKTION 2: VERFÜGBARE MINITOOLS (KOMPAKTE LAUNCH-CARDS)
         ================================================================ */}
      <section
        id="hub-minitools"
        aria-labelledby="minitools-heading"
        className="scroll-mt-24"
      >
        <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--kc-text-muted)]">
              Direkt nutzbar im Browser
            </p>
            <h2
              id="minitools-heading"
              className="mt-1 text-[20px] font-semibold tracking-tight text-[var(--kc-text-primary)]"
            >
              Minitools
            </h2>
          </div>
          <p className="text-[13px] text-[var(--kc-text-secondary)]">
            Eigenständige Werkzeuge mit eigener Oberfläche, komplett ohne Login-Pflicht.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 items-stretch">
          {/* Minitool 1: CADKit Map */}
          <motion.article
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
            className="kc-panel relative flex flex-col overflow-hidden transition-colors duration-150 hover:border-[var(--kc-border-strong)]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-28"
              style={{ background: 'var(--kc-ambient-map)' }}
            />

            <div className="relative flex flex-1 flex-col p-5 sm:p-6">
              <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="flex w-full sm:w-auto items-center gap-3.5 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--kc-accent-blue-border)] bg-[var(--kc-accent-blue-soft)] text-[var(--kc-accent-blue)]">
                    <Map className="h-5 w-5" strokeWidth={1.5} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[17px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                      CADKit Map
                    </h3>
                    <p className="text-[13px] text-[var(--kc-text-secondary)]">
                      Realbau-GIS &amp; Polygon-Wächter
                    </p>
                  </div>
                </div>

                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0"
                  style={{
                    color: 'var(--kc-status-ok)',
                    backgroundColor: 'var(--kc-status-ok-bg)',
                    borderColor: 'var(--kc-status-ok-border)',
                  }}
                >
                  <CheckCircle2 className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                  Verfügbar
                </span>
              </div>

              <p className="mt-4 text-[14px] leading-relaxed text-[var(--kc-text-secondary)]">
                Interaktive OpenStreetMap-Planungskarte mit Live-Overpass-Abfrage
                realer Wachenstandorte, 90-%-Flächenbudget-Prüfung,
                OSRM-Fahrzeitisochronen und GeoJSON-Export.
              </p>

              <div className="mt-auto pt-6">
                <TransitionLink
                  href="/map"
                  className="group flex w-full items-center justify-between rounded-xl border border-[var(--kc-accent-blue-border)] bg-[var(--kc-accent-blue-soft)] px-4 py-3 text-[13.5px] font-medium text-[var(--kc-text-primary)] transition-colors duration-150 hover:bg-[var(--kc-accent-blue)] hover:text-white hover:border-[var(--kc-accent-blue)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <span>CADKit Map starten</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                    strokeWidth={1.75}
                  />
                </TransitionLink>
              </div>
            </div>
          </motion.article>

          {/* Minitool 2: CADKit Calc */}
          <motion.article
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="kc-panel relative flex flex-col overflow-hidden transition-colors duration-150 hover:border-[var(--kc-border-strong)]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-28"
              style={{ background: 'var(--kc-ambient-calc)' }}
            />

            <div className="relative flex flex-1 flex-col p-5 sm:p-6">
              <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="flex w-full sm:w-auto items-center gap-3.5 min-w-0">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
                    style={{
                      color: 'var(--kc-status-info)',
                      backgroundColor: 'var(--kc-status-info-bg)',
                      borderColor: 'var(--kc-status-info-border)',
                    }}
                  >
                    <Calculator className="h-5 w-5" strokeWidth={1.5} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[17px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                      CADKit Calc
                    </h3>
                    <p className="text-[13px] text-[var(--kc-text-secondary)]">
                      Insolvenz-, Modul- &amp; Schlauchrechner
                    </p>
                  </div>
                </div>

                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0"
                  style={{
                    color: 'var(--kc-status-ok)',
                    backgroundColor: 'var(--kc-status-ok-bg)',
                    borderColor: 'var(--kc-status-ok-border)',
                  }}
                >
                  <CheckCircle2 className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                  Verfügbar
                </span>
              </div>

              <p className="mt-4 text-[14px] leading-relaxed text-[var(--kc-text-secondary)]">
                Präzise Kalkulation für Tagesbilanz, Dispo-Puffer zur
                Insolvenzgrenze, Modulslot-Verteilung und Doppelleitungs-Schlauchstrecken
                mit direkter numerischer Eingabe.
              </p>

              <div className="mt-auto pt-6">
                <TransitionLink
                  href="/calc"
                  className="group flex w-full items-center justify-between rounded-xl border border-[var(--kc-status-info-border)] bg-[var(--kc-status-info-bg)] px-4 py-3 text-[13.5px] font-medium text-[var(--kc-text-primary)] transition-colors duration-150 hover:bg-[var(--kc-status-info)] hover:text-white hover:border-[var(--kc-status-info)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <span>CADKit Calc starten</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                    strokeWidth={1.75}
                  />
                </TransitionLink>
              </div>
            </div>
          </motion.article>

          {/* Minitool 3: CADKit Notruf */}
          <motion.article
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="kc-panel relative flex flex-col overflow-hidden transition-colors duration-150 hover:border-[var(--kc-border-strong)]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-28"
              style={{
                background:
                  'linear-gradient(180deg, rgba(245, 158, 11, 0.14) 0%, rgba(245, 158, 11, 0.03) 48%, transparent 100%)',
              }}
            />

            <div className="relative flex flex-1 flex-col p-5 sm:p-6">
              <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="flex w-full sm:w-auto items-center gap-3.5 min-w-0">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
                    style={{
                      color: 'var(--kc-status-warn)',
                      backgroundColor: 'var(--kc-status-warn-bg)',
                      borderColor: 'var(--kc-status-warn-border)',
                    }}
                  >
                    <PhoneCall className="h-5 w-5" strokeWidth={1.5} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[17px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                      CADKit Notruf
                    </h3>
                    <p className="text-[13px] text-[var(--kc-text-secondary)]">
                      Notrufabfrage &amp; Leitstellengespräch
                    </p>
                  </div>
                </div>

                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0"
                  style={{
                    color: 'var(--kc-status-ok)',
                    backgroundColor: 'var(--kc-status-ok-bg)',
                    borderColor: 'var(--kc-status-ok-border)',
                  }}
                >
                  <CheckCircle2 className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                  Verfügbar
                </span>
              </div>

              <p className="mt-4 text-[14px] leading-relaxed text-[var(--kc-text-secondary)]">
                Interaktiver Abfrage-Assistent für Sprache und Spiel-Chat mit
                Szenario-Tabs, 1-Klick-Textbausteinen, abhakbarer Checkliste,
                Red Flags und lokalem Notizblock.
              </p>

              <div className="mt-auto pt-6">
                <TransitionLink
                  href="/notruf"
                  className="group flex w-full items-center justify-between rounded-xl border border-[var(--kc-status-warn-border)] bg-[var(--kc-status-warn-bg)] px-4 py-3 text-[13.5px] font-medium text-[var(--kc-text-primary)] transition-colors duration-150 hover:bg-[var(--kc-status-warn)] hover:text-white hover:border-[var(--kc-status-warn)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <span>CADKit Notruf starten</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                    strokeWidth={1.75}
                  />
                </TransitionLink>
              </div>
            </div>
          </motion.article>

          {/* Minitool 4: CADKit Bestand */}
          <motion.article
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="kc-panel relative flex flex-col overflow-hidden transition-colors duration-150 hover:border-[var(--kc-border-strong)]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-28"
              style={{
                background:
                  'linear-gradient(180deg, rgba(34, 197, 94, 0.14) 0%, rgba(34, 197, 94, 0.03) 48%, transparent 100%)',
              }}
            />

            <div className="relative flex flex-1 flex-col p-5 sm:p-6">
              <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="flex w-full sm:w-auto items-center gap-3.5 min-w-0">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
                    style={{
                      color: 'var(--kc-status-ok)',
                      backgroundColor: 'var(--kc-status-ok-bg)',
                      borderColor: 'var(--kc-status-ok-border)',
                    }}
                  >
                    <ClipboardList className="h-5 w-5" strokeWidth={1.5} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[17px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                      CADKit Bestand
                    </h3>
                    <p className="text-[13px] text-[var(--kc-text-secondary)]">
                      Wachen- &amp; Fahrzeugbestand
                    </p>
                  </div>
                </div>

                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0"
                  style={{
                    color: 'var(--kc-status-ok)',
                    backgroundColor: 'var(--kc-status-ok-bg)',
                    borderColor: 'var(--kc-status-ok-border)',
                  }}
                >
                  <CheckCircle2 className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                  Verfügbar
                </span>
              </div>

              <p className="mt-4 text-[14px] leading-relaxed text-[var(--kc-text-secondary)]">
                Copy-Paste-Importer für deine Spielübersicht: per Strg+A
                einfügen, Wachen, Fahrzeuge und Kosten sofort lokal oder
                optional per KI auswerten und im Browser sichern.
              </p>

              <div className="mt-auto pt-6">
                <TransitionLink
                  href="/bestand"
                  className="group flex w-full items-center justify-between rounded-xl border border-[var(--kc-status-ok-border)] bg-[var(--kc-status-ok-bg)] px-4 py-3 text-[13.5px] font-medium text-[var(--kc-text-primary)] transition-colors duration-150 hover:bg-[var(--kc-status-ok)] hover:text-white hover:border-[var(--kc-status-ok)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <span>CADKit Bestand starten</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                    strokeWidth={1.75}
                  />
                </TransitionLink>
              </div>
            </div>
          </motion.article>

          {/* Minitool 5: CADKit Wachplaner */}
          <motion.article
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="kc-panel relative flex flex-col overflow-hidden transition-colors duration-150 hover:border-[var(--kc-border-strong)] lg:col-span-2"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-28"
              style={{
                background:
                  'linear-gradient(180deg, rgba(6, 182, 212, 0.14) 0%, rgba(16, 185, 129, 0.04) 48%, transparent 100%)',
              }}
            />

            <div className="relative flex flex-1 flex-col p-5 sm:p-6">
              <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="flex w-full sm:w-auto items-center gap-3.5 min-w-0">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
                    style={{
                      color: '#06B6D4',
                      backgroundColor: 'rgba(6, 182, 212, 0.12)',
                      borderColor: 'rgba(6, 182, 212, 0.32)',
                    }}
                  >
                    <Compass className="h-5 w-5" strokeWidth={1.5} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[17px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                      CADKit Wachplaner
                    </h3>
                    <p className="text-[13px] text-[var(--kc-text-secondary)]">
                      Standort- &amp; Fahrzeugplaner für optimales Gameplay
                    </p>
                  </div>
                </div>

                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0"
                  style={{
                    color: 'var(--kc-status-ok)',
                    backgroundColor: 'var(--kc-status-ok-bg)',
                    borderColor: 'var(--kc-status-ok-border)',
                  }}
                >
                  <CheckCircle2 className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                  Verfügbar
                </span>
              </div>

              <p className="mt-4 max-w-3xl text-[14px] leading-relaxed text-[var(--kc-text-secondary)]">
                Interaktive Abdeckungskarte mit automatischem Lücken-Finder für
                den nächsten optimalen Wachenstandort (Feuerwehr, Rettungsdienst
                und Polizei) sowie intelligenter Stellplatz- und
                Fahrzeug-Empfehlung nach Spielphase und Schwerpunkt.
              </p>

              <div className="mt-auto pt-6">
                <TransitionLink
                  href="/wachplaner"
                  className="group flex w-full sm:max-w-md items-center justify-between rounded-xl border border-[#06B6D4]/35 bg-[#06B6D4]/12 px-4 py-3 text-[13.5px] font-medium text-[var(--kc-text-primary)] transition-colors duration-150 hover:bg-[#06B6D4] hover:text-white hover:border-[#06B6D4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <span>CADKit Wachplaner starten</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                    strokeWidth={1.75}
                  />
                </TransitionLink>
              </div>
            </div>
          </motion.article>
        </div>
      </section>
    </div>
  );
}
