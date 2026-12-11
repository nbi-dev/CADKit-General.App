'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Flame,
  HeartPulse,
  Shield,
  ChevronDown,
  AlertTriangle,
  Layers,
  Info,
} from 'lucide-react';
import { WIKI_DEMO_VEHICLES, type WikiOrgId } from '@/data/wikiData';
import { cleanProductDisplayText } from '@/lib/wikiSearch';
import { cn } from '@/lib/utils';

const ORG_HEADER_META: Record<
  WikiOrgId,
  {
    title: string;
    subtitle: string;
    accentHex: string;
    softTint: string;
    borderTint: string;
    Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }
> = {
  fw: {
    title: 'Fahrzeugbroschüre: Feuerwehr',
    subtitle:
      'Strukturierte Übersicht für Erstangriffs-, Hubrettungs- und Gefahrstoff-Einheiten inkl. Modulslots und Konflikthinweisen.',
    accentHex: '#EF4444',
    softTint: 'rgba(239, 68, 68, 0.09)',
    borderTint: 'rgba(239, 68, 68, 0.28)',
    Icon: Flame,
  },
  rd: {
    title: 'Fahrzeugbroschüre: Rettungsdienst',
    subtitle:
      'Übersicht für Notfallrettung, Rendezvous-Notarztsystem und qualifizierten Krankentransport.',
    accentHex: '#F59E0B',
    softTint: 'rgba(245, 158, 11, 0.09)',
    borderTint: 'rgba(245, 158, 11, 0.28)',
    Icon: HeartPulse,
  },
  pol: {
    title: 'Fahrzeugbroschüre: Polizei',
    subtitle:
      'Allgemein zugängliche Übersicht für Streifen- und Unterstützungsfahrzeuge ohne sensible Behördenkennungen.',
    accentHex: '#2563EB',
    softTint: 'rgba(37, 99, 235, 0.09)',
    borderTint: 'rgba(37, 99, 235, 0.28)',
    Icon: Shield,
  },
};

function formatEuroDE(value: number): string {
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(value);
}

interface VehicleBrochureViewProps {
  org: WikiOrgId;
}

export function VehicleBrochureView({ org }: VehicleBrochureViewProps) {
  const meta = ORG_HEADER_META[org];
  const Icon = meta.Icon;
  const vehicles = WIKI_DEMO_VEHICLES.filter((v) => v.org === org);

  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>({});

  const toggleAccordion = (vehicleId: string) => {
    setExpandedMap((prev) => ({
      ...prev,
      [vehicleId]: !prev[vehicleId],
    }));
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-8 sm:py-8 space-y-6">
      {/* Org Header */}
      <div className="space-y-2.5">
        <div
          className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11.5px] font-semibold"
          style={{
            backgroundColor: meta.softTint,
            borderColor: meta.borderTint,
            color: meta.accentHex,
          }}
        >
          <Icon className="h-3.5 w-3.5" strokeWidth={1.85} />
          <span>Fahrzeugbroschüre · {vehicles.length} Fahrzeuge</span>
        </div>
        <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
          {meta.title}
        </h1>
        <p className="max-w-2xl text-[14.5px] leading-relaxed text-[var(--kc-text-secondary)]">
          {meta.subtitle}
        </p>
      </div>

      {org === 'pol' && (
        <div className="rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-4 py-3 flex items-start gap-2.5 text-[12.5px] text-[var(--kc-text-secondary)]">
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--kc-accent-blue)]"
            strokeWidth={1.75}
          />
          <span>
            Aus Transparenz- und Sicherheitsgründen enthält die Polizei-Rubrik
            ausschließlich öffentlich bekannte Fahrzeugkategorien ohne interne
            Spezial- oder Behördenkennungen.
          </span>
        </div>
      )}

      {/* Vehicle Brochure Cards */}
      <div className="space-y-4">
        {vehicles.map((vehicle) => {
          const isExpanded = Boolean(expandedMap[vehicle.id]);
          const cleanName = cleanProductDisplayText(vehicle.name);
          const cleanDescription = cleanProductDisplayText(vehicle.description);

          return (
            <article
              key={vehicle.id}
              className="kc-panel overflow-hidden transition-colors"
            >
              <div className="p-5 sm:p-6 space-y-5">
                {/* Title & Category */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="inline-flex items-center rounded-lg border px-2.5 py-0.5 font-mono-tabular text-[12px] font-semibold"
                        style={{
                          backgroundColor: meta.softTint,
                          borderColor: meta.borderTint,
                          color: meta.accentHex,
                        }}
                      >
                        {vehicle.shortName}
                      </span>
                      <span className="rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--kc-text-secondary)]">
                        {vehicle.category}
                      </span>
                    </div>
                    <h2 className="text-[18px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                      {cleanName}
                    </h2>
                    <p className="text-[13.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                      {cleanDescription}
                    </p>
                  </div>
                </div>

                {/* 4 KPI Mini-Boxes */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="kc-tile p-3.5">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-text-muted)]">
                      Kaufpreis
                    </div>
                    <div className="mt-1 font-mono-tabular text-[16px] font-semibold text-[var(--kc-text-primary)]">
                      {formatEuroDE(vehicle.purchasePriceEur)}
                    </div>
                  </div>
                  <div className="kc-tile p-3.5">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-text-muted)]">
                      Unterhalt / Tag
                    </div>
                    <div className="mt-1 font-mono-tabular text-[16px] font-semibold text-[var(--kc-text-primary)]">
                      {formatEuroDE(vehicle.dailyUpkeepEur)}
                    </div>
                  </div>
                  <div className="kc-tile p-3.5">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-text-muted)]">
                      Besatzung
                    </div>
                    <div className="mt-1 font-mono-tabular text-[16px] font-semibold text-[var(--kc-text-primary)]">
                      {vehicle.crewLabel}
                    </div>
                  </div>
                  <div className="kc-tile p-3.5">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-text-muted)]">
                      Modulslots
                    </div>
                    <div className="mt-1 font-mono-tabular text-[16px] font-semibold text-[var(--kc-text-primary)]">
                      {vehicle.moduleSlots}{' '}
                      <span className="text-[12px] font-normal text-[var(--kc-text-muted)]">
                        {vehicle.moduleSlots === 1 ? 'Slot' : 'Slots'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Collapsible Compatible Modules Accordion */}
                <div className="border-t border-[var(--kc-border-subtle)] pt-3.5">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleAccordion(vehicle.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--kc-border-subtle)] bg-[var(--kc-surface-tile)] px-4 py-2.5 text-left text-[13px] font-medium text-[var(--kc-text-primary)] transition-colors hover:border-[var(--kc-border-strong)] hover:bg-[var(--kc-surface-tile-hover)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Layers
                        className="h-4 w-4 text-[var(--kc-text-muted)]"
                        strokeWidth={1.75}
                      />
                      <span>
                        Kompatible Module ·{' '}
                        <span className="font-mono-tabular text-[var(--kc-text-secondary)]">
                          {vehicle.compatibleModules.length}
                        </span>
                      </span>
                    </span>
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 shrink-0 text-[var(--kc-text-muted)] transition-transform duration-200',
                        isExpanded && 'rotate-180'
                      )}
                      strokeWidth={1.8}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        key={`modules-${vehicle.id}`}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="pt-3 space-y-2.5">
                          {vehicle.compatibleModules.map((mod) => {
                            const cleanModName = cleanProductDisplayText(mod.name);
                            const cleanModSummary = cleanProductDisplayText(mod.summary);
                            const cleanConflicts = mod.conflictWith?.map(
                              cleanProductDisplayText
                            );

                            return (
                              <div
                                key={mod.id}
                                className="rounded-xl border border-[var(--kc-border-subtle)] bg-[var(--kc-bg-canvas)]/55 p-3.5 space-y-1.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-[13.5px] font-semibold text-[var(--kc-text-primary)]">
                                    {cleanModName}
                                  </span>
                                  <span className="rounded-md border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-2 py-0.5 font-mono-tabular text-[11px] font-medium text-[var(--kc-text-secondary)]">
                                    {mod.slotsRequired}{' '}
                                    {mod.slotsRequired === 1 ? 'Slot' : 'Slots'}
                                  </span>
                                </div>
                                <p className="text-[12.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                                  {cleanModSummary}
                                </p>
                                {cleanConflicts && cleanConflicts.length > 0 && (
                                  <div className="pt-1 flex flex-wrap items-center gap-1.5">
                                    <span className="inline-flex items-center gap-1 rounded-md border border-[var(--kc-status-warn-border)] bg-[var(--kc-status-warn-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--kc-status-warn)]">
                                      <AlertTriangle
                                        className="h-3 w-3 shrink-0"
                                        strokeWidth={2}
                                      />
                                      <span>
                                        Konflikt mit: {cleanConflicts.join(', ')}
                                      </span>
                                    </span>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
