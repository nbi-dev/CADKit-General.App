'use client';

import React, { useState, useMemo, useRef } from 'react';
import { motion } from 'motion/react';
import {
  Flame,
  HeartPulse,
  Shield,
  Check,
  Copy,
  CopyPlus,
  Trash2,
  Plus,
  ChevronRight,
  ChevronLeft,
  Radio,
  MapPin,
  Layers,
  AlertTriangle,
  Info,
} from 'lucide-react';
import {
  WIKI_STATE_RULES_DEMO,
  type WikiOrgId,
} from '@/data/wikiData';
import {
  generateCallsignBatch,
  generateDemoCallsign,
  cleanProductDisplayText,
  type CallsignBatchRowInput,
} from '@/lib/wikiSearch';
import { GuideCallout } from '@/components/GuideShellLayout';
import { HoldToDeleteButton } from '@/components/HoldToDeleteButton';
import { cn } from '@/lib/utils';

type WizardStep = 1 | 2 | 3 | 4;

const STEP_META: Array<{ step: WizardStep; label: string }> = [
  { step: 1, label: 'Organisation' },
  { step: 2, label: 'Bundesland' },
  { step: 3, label: 'Wache & Fahrzeuge' },
  { step: 4, label: 'Rufnamen-Liste' },
];

const ORG_OPTIONS: Array<{
  id: WikiOrgId;
  title: string;
  subtitle: string;
  accentHex: string;
  tintBg: string;
  borderActive: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  {
    id: 'fw',
    title: 'Feuerwehr',
    subtitle: 'Florian · Brand, THL & Gefahrgut',
    accentHex: '#EF4444',
    tintBg: 'rgba(239, 68, 68, 0.08)',
    borderActive: 'rgba(239, 68, 68, 0.55)',
    Icon: Flame,
  },
  {
    id: 'rd',
    title: 'Rettungsdienst',
    subtitle: 'Rettung / Rotkreuz · Notfall & KTP',
    accentHex: '#F59E0B',
    tintBg: 'rgba(245, 158, 11, 0.08)',
    borderActive: 'rgba(245, 158, 11, 0.55)',
    Icon: HeartPulse,
  },
  {
    id: 'pol',
    title: 'Polizei',
    subtitle: 'Streife & Einsatz · Öffentliche Kennungen',
    accentHex: '#2563EB',
    tintBg: 'rgba(37, 99, 235, 0.08)',
    borderActive: 'rgba(37, 99, 235, 0.55)',
    Icon: Shield,
  },
];

const VEHICLE_CODES_BY_ORG: Record<WikiOrgId, Array<{ code: string; label: string }>> = {
  fw: [
    { code: 'HLF20', label: 'HLF 20: Hilfeleistungslöschgruppenfahrzeug' },
    { code: 'DLK23', label: 'DLK 23/12: Drehleiter mit Korb' },
    { code: 'LF20', label: 'LF 20: Löschgruppenfahrzeug' },
    { code: 'TLF4000', label: 'TLF 4000: Tanklöschfahrzeug' },
    { code: 'ELW1', label: 'ELW 1: Einsatzleitwagen' },
    { code: 'RW', label: 'RW: Rüstwagen' },
    { code: 'GW-G', label: 'GW-G: Gerätewagen Gefahrgut' },
    { code: 'MTW', label: 'MTW: Mannschaftstransportwagen' },
  ],
  rd: [
    { code: 'RTW', label: 'RTW: Rettungswagen' },
    { code: 'NEF', label: 'NEF: Notarzteinsatzfahrzeug' },
    { code: 'KTW', label: 'KTW: Krankentransportwagen' },
    { code: 'LNA', label: 'LNA: Leitender Notarzt' },
    { code: 'OrgL', label: 'OrgL: Organisatorischer Leiter' },
  ],
  pol: [
    { code: 'FuStW', label: 'FuStW: Funkstreifenwagen' },
    { code: 'DHfKw', label: 'DHfKw: Diensthundeführer-Kraftwagen' },
    { code: 'GruKw', label: 'GruKw: Gruppenkraftwagen' },
    { code: 'leBefKw', label: 'leBefKw: Leichter Befehlskraftwagen' },
  ],
};

function getDefaultVehicleForOrg(org: WikiOrgId): { code: string; label: string } {
  return VEHICLE_CODES_BY_ORG[org][0];
}

export function CallsignWizard() {
  const [step, setStep] = useState<WizardStep>(1);
  const [highestReachedStep, setHighestReachedStep] = useState<WizardStep>(1);

  // Step 1: Multi-select orgs
  const [selectedOrgs, setSelectedOrgs] = useState<WikiOrgId[]>(['fw']);

  // Step 2: State rule
  const [stateId, setStateId] = useState<string>('nrw');

  // Step 3: Shared station basics + dynamic vehicle rows
  const [stationName, setStationName] = useState<string>('Beckum');
  const [stationNumber, setStationNumber] = useState<string>('01');
  const [rows, setRows] = useState<CallsignBatchRowInput[]>([
    {
      id: 'row-1',
      org: 'fw',
      vehicleTypeCode: 'HLF20',
      vehicleLabel: 'HLF 20: Hilfeleistungslöschgruppenfahrzeug',
      mode: 'count',
      count: 2,
      startNumber: 1,
    },
    {
      id: 'row-2',
      org: 'fw',
      vehicleTypeCode: 'DLK23',
      vehicleLabel: 'DLK 23/12: Drehleiter mit Korb',
      mode: 'count',
      count: 1,
      startNumber: 1,
    },
  ]);

  // Step 4: Filter & Copy feedback
  const [resultOrgFilter, setResultOrgFilter] = useState<'all' | WikiOrgId>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const selectedState = useMemo(
    () =>
      WIKI_STATE_RULES_DEMO.find((s) => s.id === stateId) ??
      WIKI_STATE_RULES_DEMO[0],
    [stateId]
  );

  const panelTopRef = useRef<HTMLDivElement>(null);

  const goToStep = (next: WizardStep) => {
    setStep(next);
    setHighestReachedStep((prev) => (next > prev ? next : prev));
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        panelTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  const toggleOrg = (orgId: WikiOrgId) => {
    setSelectedOrgs((prev) => {
      const exists = prev.includes(orgId);
      if (exists) {
        if (prev.length === 1) return prev;
        const next = prev.filter((item) => item !== orgId);
        // Reassign any row whose org was removed
        const fallbackOrg = next[0];
        const fallbackVeh = getDefaultVehicleForOrg(fallbackOrg);
        setRows((currentRows) =>
          currentRows.map((row) =>
            row.org === orgId
              ? {
                  ...row,
                  org: fallbackOrg,
                  vehicleTypeCode: fallbackVeh.code,
                  vehicleLabel: fallbackVeh.label,
                }
              : row
          )
        );
        if (resultOrgFilter === orgId) {
          setResultOrgFilter('all');
        }
        return next;
      }
      return [...prev, orgId];
    });
  };

  const handleSelectState = (nextStateId: string) => {
    const prevRule = selectedState;
    const nextRule = WIKI_STATE_RULES_DEMO.find((s) => s.id === nextStateId);
    setStateId(nextStateId);
    if (nextRule && (!stationName.trim() || stationName === prevRule.sampleCity)) {
      setStationName(nextRule.sampleCity);
    }
  };

  // Row mutations in Step 3
  const handleAddRow = () => {
    const defaultOrg = selectedOrgs[0] ?? 'fw';
    const veh = getDefaultVehicleForOrg(defaultOrg);
    setRows((prev) => [
      ...prev,
      {
        id: `row-${Date.now()}-${prev.length + 1}`,
        org: defaultOrg,
        vehicleTypeCode: veh.code,
        vehicleLabel: veh.label,
        mode: 'count',
        count: 1,
        startNumber: 1,
      },
    ]);
  };

  const handleDuplicateRow = (rowId: string) => {
    setRows((prev) => {
      const idx = prev.findIndex((r) => r.id === rowId);
      if (idx === -1) return prev;
      const source = prev[idx];
      const copy: CallsignBatchRowInput = {
        ...source,
        id: `row-${Date.now()}-dup-${idx}`,
        startNumber:
          source.mode === 'start'
            ? Math.min(99, source.startNumber + 1)
            : source.startNumber,
      };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const handleRemoveRow = (rowId: string) => {
    setRows((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((r) => r.id !== rowId);
    });
  };

  const handleUpdateRow = (
    rowId: string,
    patch: Partial<CallsignBatchRowInput>
  ) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        const updated = { ...row, ...patch };
        if (patch.org && patch.org !== row.org) {
          const defVeh = getDefaultVehicleForOrg(patch.org);
          updated.vehicleTypeCode = defVeh.code;
          updated.vehicleLabel = defVeh.label;
        }
        if (patch.vehicleTypeCode) {
          const match = VEHICLE_CODES_BY_ORG[updated.org].find(
            (v) => v.code === patch.vehicleTypeCode
          );
          if (match) {
            updated.vehicleLabel = match.label;
          }
        }
        return updated;
      })
    );
  };

  // Batch generation
  const generatedList = useMemo(
    () =>
      generateCallsignBatch({
        stateId,
        stationName,
        stationNumber,
        rows,
      }),
    [stateId, stationName, stationNumber, rows]
  );

  // Orgs actually present in generated list
  const activeResultOrgs = useMemo(() => {
    const present = new Set<WikiOrgId>(generatedList.map((item) => item.org));
    return ORG_OPTIONS.filter((o) => present.has(o.id));
  }, [generatedList]);

  const filteredGeneratedList = useMemo(() => {
    if (resultOrgFilter === 'all') return generatedList;
    return generatedList.filter((item) => item.org === resultOrgFilter);
  }, [generatedList, resultOrgFilter]);

  // Reference structure breakdown for the selected Bundesland
  const structureSample = useMemo(() => {
    const firstItem = filteredGeneratedList[0] ?? generatedList[0];
    return generateDemoCallsign({
      org: firstItem?.org ?? selectedOrgs[0] ?? 'fw',
      stateId,
      stationName,
      stationNumber,
      vehicleTypeCode: firstItem?.vehicleTypeCode ?? 'HLF20',
      vehicleNumber: firstItem?.vehicleNumber ?? '01',
    });
  }, [filteredGeneratedList, generatedList, selectedOrgs, stateId, stationName, stationNumber]);

  const copyText = async (text: string, id?: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      }
    } catch {
      // Fallback silent
    }
    if (id) {
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 1500);
    } else {
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 1800);
    }
  };

  const hasFw = selectedOrgs.includes('fw');
  const hasRd = selectedOrgs.includes('rd');
  const hasPol = selectedOrgs.includes('pol');
  const progressPercent = (step / 4) * 100;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-8 sm:py-8 space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-3 py-1 text-[11px] font-medium text-[var(--kc-text-secondary)]">
          <Radio className="h-3.5 w-3.5 text-[var(--kc-accent-blue)]" strokeWidth={1.75} />
          <span>Interaktiver Assistent · Rufnamen-Planung</span>
        </div>
        <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
          Rufnamen- &amp; Einheiten-Guide
        </h1>
        <p className="max-w-2xl text-[14.5px] leading-relaxed text-[var(--kc-text-secondary)]">
          Stelle in vier Schritten die komplette Funkrufnamen-Liste für deine
          Wache oder Leitstelle nach Bundesland-Schema zusammen und kopiere sie
          einzeln oder gesammelt.
        </p>
      </div>

      {/* Stepper + Progress Bar Card */}
      <div className="kc-panel p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between text-[12px]">
          <span className="font-medium text-[var(--kc-text-primary)]">
            Schritt {step} von 4 · {STEP_META[step - 1].label}
          </span>
          <span className="font-mono-tabular text-[var(--kc-text-muted)]">
            {Math.round(progressPercent)} %
          </span>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--kc-surface-tile)] border border-[var(--kc-border-subtle)]">
          <motion.div
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="h-full rounded-full bg-[var(--kc-accent-blue)]"
          />
        </div>

        <div
          className="grid grid-cols-2 gap-2 sm:grid-cols-4"
          role="tablist"
          aria-label="Schritte im Rufnamen-Guide"
        >
          {STEP_META.map((item) => {
            const isCurrent = item.step === step;
            const isCompleted =
              item.step < step ||
              (item.step < highestReachedStep && item.step !== step);
            return (
              <button
                key={item.step}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                onClick={() => goToStep(item.step)}
                className={cn(
                  'flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-[12.5px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                  isCurrent
                    ? 'border-[var(--kc-accent-blue-border)] bg-[var(--kc-accent-blue-soft)] font-semibold text-[var(--kc-text-primary)]'
                    : isCompleted
                      ? 'border-[var(--kc-status-ok-border)] bg-[var(--kc-surface-tile)] text-[var(--kc-text-primary)] hover:bg-[var(--kc-surface-tile-hover)]'
                      : 'border-[var(--kc-border-subtle)] bg-[var(--kc-surface-tile)] text-[var(--kc-text-secondary)] hover:border-[var(--kc-border-strong)] hover:text-[var(--kc-text-primary)]'
                )}
              >
                <span
                  className={cn(
                    'flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono-tabular text-[11px] font-semibold',
                    isCurrent
                      ? 'bg-[var(--kc-accent-blue)] text-white'
                      : isCompleted
                        ? 'bg-[var(--kc-status-ok)] text-white'
                        : 'border border-[var(--kc-border-strong)] text-[var(--kc-text-muted)]'
                  )}
                >
                  {isCompleted ? (
                    <Check className="h-3 w-3" strokeWidth={2.5} />
                  ) : (
                    item.step
                  )}
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step Content Container */}
      <div ref={panelTopRef} className="kc-panel p-5 sm:p-7 scroll-mt-6">
          {step === 1 && (
            <motion.div
              key="wizard-step-1"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.14 }}
              className="space-y-6"
            >
              <div>
                <h2 className="text-[17px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                  1. Welche Organisationen planst du?
                </h2>
                <p className="mt-1 text-[13.5px] text-[var(--kc-text-secondary)]">
                  Mehrfachauswahl ist möglich. Die Hinweise darunter passen sich
                  sofort an deine Kombination an.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                {ORG_OPTIONS.map((org) => {
                  const isSelected = selectedOrgs.includes(org.id);
                  const Icon = org.Icon;
                  return (
                    <button
                      key={org.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => toggleOrg(org.id)}
                      style={
                        isSelected
                          ? {
                              borderColor: org.borderActive,
                              backgroundColor: org.tintBg,
                            }
                          : undefined
                      }
                      className={cn(
                        'relative flex flex-col items-start rounded-2xl border p-4 sm:p-5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                        !isSelected &&
                          'border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] hover:border-[var(--kc-border-strong)] hover:bg-[var(--kc-surface-tile-hover)]'
                      )}
                    >
                      <span
                        className={cn(
                          'absolute right-3.5 top-3.5 flex h-5 w-5 items-center justify-center rounded-full border transition-colors',
                          isSelected
                            ? 'border-transparent text-white'
                            : 'border-[var(--kc-border-strong)] bg-[var(--kc-bg-canvas)]/50'
                        )}
                        style={
                          isSelected ? { backgroundColor: org.accentHex } : undefined
                        }
                      >
                        {isSelected && <Check className="h-3 w-3" strokeWidth={2.75} />}
                      </span>

                      <div
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)]/70"
                        style={{ color: org.accentHex }}
                      >
                        <Icon className="h-5 w-5" strokeWidth={1.75} />
                      </div>

                      <div className="mt-4 text-[15px] font-semibold text-[var(--kc-text-primary)]">
                        {org.title}
                      </div>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                        {org.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-3" aria-live="polite">
                {hasPol && (
                  <GuideCallout
                    tone="warn"
                    title="Hinweis zur Polizei-Systematik (nicht öffentliche Daten)"
                  >
                    Nicht alle Dienststellen-, Behörden- und taktischen
                    Funkkennungen der Polizei sind öffentlich einsehbar. CADKit
                    bildet ausschließlich allgemein zugängliche Strukturen ab
                    und veröffentlicht keine sensiblen internen Behördenkennungen.
                  </GuideCallout>
                )}

                {hasFw && hasRd && (
                  <GuideCallout
                    tone="info"
                    title="Kombinierte Feuer- & Rettungswache erkannt"
                  >
                    Bei gemeinsamen Standorten teilen sich Feuerwehr- und
                    Rettungsdienst-Einheiten häufig dieselbe Wachennummer (z. B.
                    Wache 01), tragen aber getrennte Organisations-Rufnamen
                    (z. B. <em>Florian</em> für Löschfahrzeuge und{' '}
                    <em>Rettung / Rotkreuz</em> für RTW und NEF).
                  </GuideCallout>
                )}

                {!hasFw && hasRd && !hasPol && (
                  <GuideCallout
                    tone="info"
                    title="Rettungsdienst-Systematik aktiv"
                  >
                    Im Rettungsdienst richtet sich der Organisations-Rufname
                    regional nach dem Träger oder Hilfswerk (z. B.{' '}
                    <em>Rettung</em>, <em>Rotkreuz</em>, <em>Akkon</em>,{' '}
                    <em>Johannes</em> oder <em>Sama</em>). Im nächsten Schritt
                    wählst du das Bundesland-Schema.
                  </GuideCallout>
                )}

                {hasFw && !hasRd && !hasPol && (
                  <div className="rounded-2xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] p-4 flex items-start gap-3">
                    <Info
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--kc-accent-blue)]"
                      strokeWidth={1.75}
                    />
                    <div className="text-[13px] leading-relaxed text-[var(--kc-text-secondary)]">
                      <strong className="font-medium text-[var(--kc-text-primary)]">
                        Feuerwehr-Systematik:
                      </strong>{' '}
                      Für Feuerwehrfahrzeuge ist <em>Florian</em> als
                      Organisations-Rufname verbreitet. Trennzeichen und
                      Ziffernfolge hängen vom Bundesland ab (Schritt 2).
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="wizard-step-2"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.14 }}
              className="space-y-6"
            >
              <div>
                <h2 className="text-[17px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                  2. Bundesland &amp; Trennzeichen-Schema wählen
                </h2>
                <p className="mt-1 text-[13.5px] text-[var(--kc-text-secondary)]">
                  Wähle die passende Landesregel für deine Leitstelle. Trennzeichen
                  und Organisations-Rufnamen werden direkt übernommen.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                {WIKI_STATE_RULES_DEMO.map((rule) => {
                  const isActive = rule.id === stateId;
                  const cleanStateName = cleanProductDisplayText(rule.name);
                  return (
                    <button
                      key={rule.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => handleSelectState(rule.id)}
                      className={cn(
                        'flex flex-col items-start rounded-xl border p-3.5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                        isActive
                          ? 'border-[var(--kc-accent-blue-border)] bg-[var(--kc-accent-blue-soft)]'
                          : 'border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] hover:border-[var(--kc-border-strong)] hover:bg-[var(--kc-surface-tile-hover)]'
                      )}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="font-mono-tabular text-[12px] font-semibold text-[var(--kc-accent-blue)]">
                          {rule.code}
                        </span>
                        <span className="rounded-md border border-[var(--kc-border-subtle)] bg-[var(--kc-bg-canvas)]/70 px-1.5 py-0.5 font-mono-tabular text-[10.5px] text-[var(--kc-text-muted)]">
                          Trenner: {rule.separator === ' ' ? 'Leer' : `„${rule.separator}“`}
                        </span>
                      </div>
                      <div className="mt-1.5 text-[13.5px] font-semibold text-[var(--kc-text-primary)]">
                        {cleanStateName}
                      </div>
                      <div className="mt-1 font-mono-tabular text-[11px] text-[var(--kc-text-muted)] truncate w-full">
                        {rule.formula}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.07em] text-[var(--kc-text-muted)]">
                    <MapPin className="h-3.5 w-3.5 text-[var(--kc-accent-blue)]" strokeWidth={1.75} />
                    <span>Aktive Regel: {cleanProductDisplayText(selectedState.name)}</span>
                  </div>
                  <span className="font-mono-tabular text-[12px] text-[var(--kc-text-primary)]">
                    {selectedState.formula}
                  </span>
                </div>
                <p className="text-[13px] text-[var(--kc-text-secondary)]">
                  {cleanProductDisplayText(selectedState.exampleSummary)}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {selectedOrgs.map((orgId) => {
                    const orgMeta = ORG_OPTIONS.find((o) => o.id === orgId);
                    return (
                      <span
                        key={orgId}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)]/70 px-2.5 py-1 text-[12px]"
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: orgMeta?.accentHex }}
                        />
                        <span className="text-[var(--kc-text-muted)]">
                          {orgMeta?.title}:
                        </span>
                        <span className="font-mono-tabular font-medium text-[var(--kc-text-primary)]">
                          {selectedState.prefixes[orgId]}
                        </span>
                      </span>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="wizard-step-3"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="space-y-6"
            >
              <div>
                <h2 className="text-[17px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                  3. Wache &amp; Fahrzeugliste festlegen
                </h2>
                <p className="mt-1 text-[13.5px] text-[var(--kc-text-secondary)]">
                  Lege oben die gemeinsamen Wachendaten fest und konfiguriere
                  darunter beliebig viele Fahrzeuge gleichzeitig.
                </p>
              </div>

              {/* Shared Station Basics */}
              <div className="rounded-2xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] p-4 sm:p-5 space-y-3">
                <div className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-text-muted)]">
                  Gemeinsame Wachen-Basisdaten
                </div>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="wizard-station-name"
                      className="block text-[12px] font-medium text-[var(--kc-text-secondary)] mb-1.5"
                    >
                      Orts- / Kreisname {selectedState.id === 'be' && '(bei Berlin optional)'}
                    </label>
                    <input
                      id="wizard-station-name"
                      type="text"
                      value={stationName}
                      onChange={(e) => setStationName(e.target.value)}
                      placeholder={selectedState.sampleCity}
                      className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-input)] px-3.5 py-2.5 text-[14px] text-[var(--kc-text-primary)] placeholder:text-[var(--kc-text-muted)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="wizard-station-number"
                      className="block text-[12px] font-medium text-[var(--kc-text-secondary)] mb-1.5"
                    >
                      Wachenkennung / Nummer
                    </label>
                    <input
                      id="wizard-station-number"
                      type="text"
                      value={stationNumber}
                      onChange={(e) => setStationNumber(e.target.value.slice(0, 8))}
                      placeholder="01"
                      className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-input)] px-3.5 py-2.5 font-mono-tabular text-[14px] text-[var(--kc-text-primary)] placeholder:text-[var(--kc-text-muted)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Dynamic Vehicle Rows */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-text-muted)]">
                    Fahrzeugliste ({rows.length}{' '}
                    {rows.length === 1 ? 'Zeile' : 'Zeilen'})
                  </div>
                  <button
                    type="button"
                    onClick={handleAddRow}
                    data-testid="wizard-add-vehicle-btn"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--kc-accent-blue-border)] bg-[var(--kc-accent-blue-soft)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--kc-text-primary)] transition-colors hover:bg-[var(--kc-accent-blue)] hover:text-white cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
                    <span>Fahrzeug hinzufügen</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {rows.map((row, index) => {
                    const orgMeta = ORG_OPTIONS.find((o) => o.id === row.org);
                    const typeOptions = VEHICLE_CODES_BY_ORG[row.org];

                    return (
                      <div
                        key={row.id}
                        data-testid={`wizard-vehicle-row-${index}`}
                        className="rounded-2xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="inline-flex items-center gap-2 text-[12px] font-semibold text-[var(--kc-text-primary)]">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: orgMeta?.accentHex }}
                            />
                            <span>Eintrag {index + 1}</span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDuplicateRow(row.id)}
                              aria-label={`Eintrag ${index + 1} duplizieren`}
                              title="Zeile duplizieren"
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)]/70 px-2.5 py-1 text-[11.5px] font-medium text-[var(--kc-text-secondary)] hover:border-[var(--kc-border-strong)] hover:text-[var(--kc-text-primary)] cursor-pointer"
                            >
                              <CopyPlus className="h-3.5 w-3.5" strokeWidth={1.75} />
                              <span className="hidden sm:inline">Duplizieren</span>
                            </button>
                            <HoldToDeleteButton
                              disabled={rows.length <= 1}
                              onConfirm={() => handleRemoveRow(row.id)}
                              aria-label={`Eintrag ${index + 1} entfernen`}
                              title="Zeile entfernen (2 Sekunden halten)"
                              className={cn(
                                'inline-flex items-center gap-1 rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)]/70 px-2.5 py-1 text-[11.5px] font-medium transition-colors',
                                rows.length <= 1
                                  ? 'opacity-35 cursor-not-allowed text-[var(--kc-text-muted)]'
                                  : 'text-[var(--kc-text-secondary)] hover:border-[var(--kc-status-danger-border)] hover:bg-[var(--kc-status-danger-bg)] hover:text-[var(--kc-status-danger)] cursor-pointer'
                              )}
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                              <span className="hidden sm:inline">Entfernen</span>
                            </HoldToDeleteButton>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                          {/* Organization Select (from Step 1 active orgs) */}
                          <div className="sm:col-span-3">
                            <label
                              htmlFor={`row-org-${row.id}`}
                              className="block text-[11.5px] font-medium text-[var(--kc-text-secondary)] mb-1"
                            >
                              Organisation
                            </label>
                            <select
                              id={`row-org-${row.id}`}
                              value={row.org}
                              onChange={(e) =>
                                handleUpdateRow(row.id, {
                                  org: e.target.value as WikiOrgId,
                                })
                              }
                              className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-input)] px-3 py-2 text-[13px] text-[var(--kc-text-primary)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
                            >
                              {selectedOrgs.map((orgId) => {
                                const o = ORG_OPTIONS.find((item) => item.id === orgId);
                                return (
                                  <option key={orgId} value={orgId}>
                                    {o?.title ?? orgId}
                                  </option>
                                );
                              })}
                            </select>
                          </div>

                          {/* Vehicle Type Dropdown filtered by org */}
                          <div className="sm:col-span-5">
                            <label
                              htmlFor={`row-type-${row.id}`}
                              className="block text-[11.5px] font-medium text-[var(--kc-text-secondary)] mb-1"
                            >
                              Fahrzeugtyp
                            </label>
                            <select
                              id={`row-type-${row.id}`}
                              value={row.vehicleTypeCode}
                              onChange={(e) =>
                                handleUpdateRow(row.id, {
                                  vehicleTypeCode: e.target.value,
                                })
                              }
                              className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-input)] px-3 py-2 text-[13px] text-[var(--kc-text-primary)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
                            >
                              {typeOptions.map((opt) => (
                                <option key={opt.code} value={opt.code}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Mode (Anzahl vs Startnummer) + numeric value */}
                          <div className="sm:col-span-4">
                            <div className="flex items-center justify-between mb-1">
                              <label
                                htmlFor={`row-num-${row.id}`}
                                className="text-[11.5px] font-medium text-[var(--kc-text-secondary)]"
                              >
                                {row.mode === 'count'
                                  ? 'Anzahl (ab 01)'
                                  : 'Manuelle Nummer'}
                              </label>
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateRow(row.id, {
                                    mode: row.mode === 'count' ? 'start' : 'count',
                                  })
                                }
                                className="text-[11px] font-medium text-[var(--kc-accent-blue)] hover:underline cursor-pointer"
                              >
                                {row.mode === 'count'
                                  ? 'Auf Startnummer wechseln'
                                  : 'Auf Anzahl wechseln'}
                              </button>
                            </div>
                            <input
                              id={`row-num-${row.id}`}
                              type="number"
                              min={1}
                              max={row.mode === 'count' ? 25 : 99}
                              value={row.mode === 'count' ? row.count : row.startNumber}
                              onChange={(e) => {
                                const parsed = Number.parseInt(e.target.value, 10);
                                const safeVal = Number.isFinite(parsed)
                                  ? Math.max(1, parsed)
                                  : 1;
                                if (row.mode === 'count') {
                                  handleUpdateRow(row.id, {
                                    count: Math.min(25, safeVal),
                                  });
                                } else {
                                  handleUpdateRow(row.id, {
                                    startNumber: Math.min(99, safeVal),
                                  });
                                }
                              }}
                              className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-input)] px-3 py-2 font-mono-tabular text-[13.5px] text-[var(--kc-text-primary)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Compact Live Summary Preview */}
              <div
                data-testid="wizard-step3-live-count"
                className="rounded-xl border border-[var(--kc-accent-blue-border)] bg-[var(--kc-accent-blue-soft)] px-4 py-3.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--kc-text-primary)]">
                  <Layers className="h-4 w-4 text-[var(--kc-accent-blue)]" strokeWidth={1.8} />
                  <span>
                    Live-Vorschau:{' '}
                    <strong className="font-mono-tabular">
                      {generatedList.length}
                    </strong>{' '}
                    {generatedList.length === 1
                      ? 'Funkrufname wird erzeugt'
                      : 'Funkrufnamen werden erzeugt'}
                  </span>
                </div>
                {generatedList[0] && (
                  <span className="font-mono-tabular text-[12px] text-[var(--kc-text-secondary)]">
                    z. B. {generatedList[0].callsign}
                  </span>
                )}
              </div>
            </motion.div>
          )}

          {step === 4 && (
            <motion.div
              key="wizard-step-4"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.14 }}
              className="space-y-6"
            >
              {/* Header + Prominent Copy All Button */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-[17px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                    4. Komplette Rufnamen-Liste ({filteredGeneratedList.length})
                  </h2>
                  <p className="mt-1 text-[13.5px] text-[var(--kc-text-secondary)]">
                    Einzeln oder gesammelt zeilenweise in die Zwischenablage
                    kopierbar.
                  </p>
                </div>

                <button
                  type="button"
                  data-testid="wizard-copy-all-btn"
                  onClick={() =>
                    void copyText(
                      filteredGeneratedList.map((item) => item.callsign).join('\n')
                    )
                  }
                  className={cn(
                    'inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                    copiedAll
                      ? 'border border-[var(--kc-status-ok-border)] bg-[var(--kc-status-ok-bg)] text-[var(--kc-status-ok)]'
                      : 'bg-[var(--kc-btn-primary-bg)] text-[var(--kc-btn-primary-text)] hover:bg-[var(--kc-btn-primary-hover)]'
                  )}
                >
                  {copiedAll ? (
                    <>
                      <Check className="h-4 w-4" strokeWidth={2.2} />
                      <span>Alle kopiert</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" strokeWidth={1.85} />
                      <span>Alle Rufnamen kopieren</span>
                    </>
                  )}
                </button>
              </div>

              {/* Filter Tabs (Alle + configured orgs) */}
              {activeResultOrgs.length > 1 && (
                <div
                  role="tablist"
                  aria-label="Rufnamen nach Organisation filtern"
                  className="inline-flex flex-wrap gap-1.5 rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-segmented)] p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={resultOrgFilter === 'all'}
                    onClick={() => setResultOrgFilter('all')}
                    className={cn(
                      'rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer',
                      resultOrgFilter === 'all'
                        ? 'bg-[var(--kc-tab-active-bg)] text-[var(--kc-tab-active-text)] shadow-xs'
                        : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                    )}
                  >
                    Alle ({generatedList.length})
                  </button>
                  {activeResultOrgs.map((orgMeta) => {
                    const count = generatedList.filter(
                      (i) => i.org === orgMeta.id
                    ).length;
                    const active = resultOrgFilter === orgMeta.id;
                    return (
                      <button
                        key={orgMeta.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setResultOrgFilter(orgMeta.id)}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer',
                          active
                            ? 'bg-[var(--kc-tab-active-bg)] text-[var(--kc-tab-active-text)] shadow-xs'
                            : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                        )}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: orgMeta.accentHex }}
                        />
                        <span>
                          {orgMeta.title} ({count})
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Full Callsign List */}
              <div
                data-testid="wizard-callsign-list"
                className="divide-y divide-[var(--kc-border-subtle)] overflow-hidden rounded-2xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-tile)]"
              >
                {filteredGeneratedList.map((item) => {
                  const orgMeta = ORG_OPTIONS.find((o) => o.id === item.org);
                  const isCopied = copiedId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-[var(--kc-surface-tile-hover)]"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: orgMeta?.accentHex }}
                          title={orgMeta?.title}
                        />
                        <span className="shrink-0 rounded-md border border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)]/70 px-2 py-0.5 font-mono-tabular text-[11.5px] font-semibold text-[var(--kc-text-secondary)]">
                          {item.vehicleTypeCode}
                        </span>
                        <span className="min-w-0 truncate font-mono-tabular text-[15px] sm:text-[16px] font-semibold text-[var(--kc-text-primary)]">
                          {item.callsign}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => void copyText(item.callsign, item.id)}
                        className={cn(
                          'inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                          isCopied
                            ? 'border-[var(--kc-status-ok-border)] bg-[var(--kc-status-ok-bg)] text-[var(--kc-status-ok)]'
                            : 'border-[var(--kc-border-strong)] bg-[var(--kc-bg-canvas)]/70 text-[var(--kc-text-primary)] hover:border-[var(--kc-accent-blue-border)] hover:bg-[var(--kc-accent-blue-soft)]'
                        )}
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                            <span>Kopiert</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" strokeWidth={1.8} />
                            <span>Kopieren</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Compact State Schema Explanation */}
              <div className="space-y-2.5 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-text-muted)]">
                    Aufbau für {cleanProductDisplayText(selectedState.name)}
                  </div>
                  <span className="font-mono-tabular text-[12px] text-[var(--kc-text-secondary)]">
                    {structureSample.formula}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {structureSample.parts.map((part) => (
                    <div
                      key={part.label}
                      className="rounded-xl border border-[var(--kc-border-subtle)] bg-[var(--kc-surface-tile)] p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11.5px] font-medium text-[var(--kc-text-muted)]">
                          {part.label}
                        </span>
                        <span className="rounded-md border border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)]/70 px-2 py-0.5 font-mono-tabular text-[12px] font-semibold text-[var(--kc-text-primary)]">
                          {part.value}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                        {part.explanation}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {hasPol && (
                <div className="rounded-xl border border-[var(--kc-status-warn-border)] bg-[var(--kc-status-warn-bg)] px-4 py-3 flex items-start gap-2.5 text-[12.5px] text-[var(--kc-text-secondary)]">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--kc-status-warn)]"
                    strokeWidth={1.8}
                  />
                  <span>
                    Polizei-Rufnamen folgen in der Praxis internen
                    Länderregelungen, die nicht vollständig öffentlich sind.
                    CADKit bildet nur neutrale, öffentlich zugängliche Strukturen ab.
                  </span>
                </div>
              )}
            </motion.div>
          )}

        {/* Wizard Footer Controls */}
        <div className="mt-7 flex items-center justify-between border-t border-[var(--kc-border-subtle)] pt-5">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => goToStep((step - 1) as WizardStep)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-4 py-2 text-[13px] font-medium transition-colors',
              step === 1
                ? 'opacity-40 cursor-not-allowed text-[var(--kc-text-muted)]'
                : 'text-[var(--kc-text-primary)] hover:border-[var(--kc-border-strong)] hover:bg-[var(--kc-surface-tile-hover)] cursor-pointer'
            )}
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.8} />
            <span>Zurück</span>
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={() => goToStep((step + 1) as WizardStep)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--kc-btn-primary-bg)] px-4 py-2 text-[13px] font-semibold text-[var(--kc-btn-primary-text)] transition-colors hover:bg-[var(--kc-btn-primary-hover)] cursor-pointer"
            >
              <span>Weiter zu {STEP_META[step].label}</span>
              <ChevronRight className="h-4 w-4" strokeWidth={1.9} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => goToStep(3)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-tile)] px-4 py-2 text-[13px] font-medium text-[var(--kc-text-primary)] transition-colors hover:bg-[var(--kc-surface-tile-hover)] cursor-pointer"
            >
              <span>Fahrzeugliste anpassen</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
