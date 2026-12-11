'use client';

import React, { useState, useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  TrendingDown,
  Droplets,
  Wrench,
  Plus,
  RotateCcw,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  SAMPLE_VEHICLES,
  UPKEEP_PRESETS,
  evaluateInsolvency,
  evaluateHoseLine,
  auditModuleSlots,
  formatCurrencyDE,
  formatLengthDE,
  type OrganizationType,
} from '@/lib/kitcad-math';
import { TransitionLink } from '@/components/AppTransitionProvider';
import { AnimatedMetric } from '@/components/AnimatedMetric';
import { HoldToDeleteButton } from '@/components/HoldToDeleteButton';
import { cn } from '@/lib/utils';

type CalcTab = 'finance' | 'hose' | 'modules';

const AVAILABLE_MODULES: Record<OrganizationType, string[]> = {
  FW: ['CSA-Satz', 'Dekon-P', 'Mess-Kit', 'TH-Satz', 'Atemschutz', 'Wärmebild', 'B-Schlauch 280 m'],
  RD: ['Notfall-EKG', 'Beatmung', 'Notarzt-Kit', 'Perfusor', 'Inkubator'],
  POL: ['Verkehrssicherung', 'Digitalfunk', 'Drohne', 'Tatort-Kit'],
};

interface DirectNumericInputProps {
  id: string;
  ariaLabel: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  prefix?: string;
  allowNegative?: boolean;
  tone?: 'default' | 'danger';
  onChange: (nextValue: number) => void;
}

/**
 * Clickable & keyboard-editable numeric field paired directly with a slider.
 * Formats values with DIN-5008 thousands separators when blurred and allows
 * uninterrupted raw digit entry while focused.
 */
function DirectNumericInput({
  id,
  ariaLabel,
  value,
  min,
  max,
  unit,
  prefix = '',
  allowNegative = false,
  tone = 'default',
  onChange,
}: DirectNumericInputProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const formattedDisplay = Math.round(value).toLocaleString('de-DE');

  const clampValue = (num: number) => Math.min(max, Math.max(min, Math.round(num)));

  const parseDraft = (raw: string): number | null => {
    const cleaned = raw
      .replace(/\./g, '')
      .replace(/\s+/g, '')
      .replace(/,/g, '.');
    if (cleaned === '' || cleaned === '-') return null;
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed)) return null;
    return parsed;
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    e.currentTarget.select();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextRaw = e.target.value;
    const pattern = allowNegative ? /^-?[\d.\s]*$/ : /^[\d.\s]*$/;
    if (!pattern.test(nextRaw)) return;
    setDraft(nextRaw);
    const parsed = parseDraft(nextRaw);
    if (parsed !== null) {
      onChange(clampValue(parsed));
    }
  };

  const commitAndBlur = () => {
    if (draft !== null) {
      const parsed = parseDraft(draft);
      if (parsed !== null) {
        onChange(clampValue(parsed));
      }
      setDraft(null);
    }
  };

  const valueColor =
    tone === 'danger' && value > 0
      ? 'var(--kc-status-danger)'
      : 'var(--kc-text-primary)';

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-input)] px-2.5 py-1 transition-colors focus-within:border-[var(--kc-accent-blue)] focus-within:ring-2 focus-within:ring-blue-500/20'
      )}
    >
      {prefix && value > 0 && (
        <span
          aria-hidden="true"
          className="select-none font-mono-tabular text-[13px] font-semibold"
          style={{ color: valueColor }}
        >
          {prefix}
        </span>
      )}
      <input
        id={id}
        type="text"
        inputMode={allowNegative ? 'text' : 'numeric'}
        aria-label={ariaLabel}
        value={draft !== null ? draft : formattedDisplay}
        onFocus={handleFocus}
        onChange={handleChange}
        onBlur={commitAndBlur}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            setDraft(null);
            e.currentTarget.blur();
          }
        }}
        className="w-[98px] bg-transparent text-right font-mono-tabular text-[13px] font-semibold focus:outline-none"
        style={{ color: valueColor }}
      />
      <span className="select-none font-mono-tabular text-[11.5px] font-medium text-[var(--kc-text-muted)]">
        {unit}
      </span>
    </div>
  );
}

export function CalcWorkspace() {
  const [activeTab, setActiveTab] = useState<CalcTab>('finance');

  // Finance / Insolvency State
  const [balanceEur, setBalanceEur] = useState<number>(92500);
  const [dailyUpkeepEur, setDailyUpkeepEur] = useState<number>(17500);
  const [dailyLoanRateEur, setDailyLoanRateEur] = useState<number>(0);
  const [orgBonusPercent, setOrgBonusPercent] = useState<0 | 15 | 30>(0);
  const [restModeActive, setRestModeActive] = useState<boolean>(false);
  const [resetPulse, setResetPulse] = useState<boolean>(false);

  // Hose Calculator State
  const [totalHoseLengthM, setTotalHoseLengthM] = useState<number>(550);
  const [doubleLine, setDoubleLine] = useState<boolean>(true);
  const [flowRateLMin, setFlowRateLMin] = useState<number>(200);
  const [pumpPressureBar, setPumpPressureBar] = useState<number>(8);

  // Module Slot Auditor State
  const [orgFilter, setOrgFilter] = useState<'ALLE' | OrganizationType>('ALLE');
  const [vehicleModules, setVehicleModules] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(SAMPLE_VEHICLES.map((v) => [v.id, [...v.equippedModules]]))
  );

  const insolvency = useMemo(
    () =>
      evaluateInsolvency({
        balanceEur,
        dailyUpkeepEur,
        dailyLoanRateEur,
        orgBonusPercent,
        restModeActive,
      }),
    [balanceEur, dailyUpkeepEur, dailyLoanRateEur, orgBonusPercent, restModeActive]
  );

  const hose = useMemo(
    () =>
      evaluateHoseLine({
        totalHoseLengthM,
        doubleLine,
        flowRateLMin,
        pumpPressureBar,
      }),
    [totalHoseLengthM, doubleLine, flowRateLMin, pumpPressureBar]
  );

  const filteredVehicles = useMemo(
    () =>
      orgFilter === 'ALLE'
        ? SAMPLE_VEHICLES
        : SAMPLE_VEHICLES.filter((v) => v.org === orgFilter),
    [orgFilter]
  );

  const toggleVehicleModule = (vehicleId: string, mod: string) => {
    setVehicleModules((prev) => {
      const current = prev[vehicleId] ?? [];
      const exists = current.includes(mod);
      return {
        ...prev,
        [vehicleId]: exists ? current.filter((m) => m !== mod) : [...current, mod],
      };
    });
  };

  const resetFinance = () => {
    setBalanceEur(92500);
    setDailyUpkeepEur(17500);
    setDailyLoanRateEur(0);
    setOrgBonusPercent(0);
    setRestModeActive(false);
    setResetPulse(true);
    window.setTimeout(() => setResetPulse(false), 750);
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Workspace Header */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <TransitionLink
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-border-panel)] bg-[var(--kc-surface-glass)] px-3 py-1.5 text-[12.5px] font-medium text-[var(--kc-text-secondary)] transition-colors hover:text-[var(--kc-text-primary)] hover:border-[var(--kc-border-strong)] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>Übersicht</span>
          </TransitionLink>
          <div>
            <h1 className="text-[20px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
              CADKit Calc
            </h1>
            <p className="text-[12.5px] text-[var(--kc-text-secondary)]">
              Insolvenz-Stresstest, Doppelleitungs-Schlauchrechner &amp; Modulslot-Prüfung
            </p>
          </div>
        </div>

        {/* Leitstellen Mode Tabs with sliding layoutId white active pill */}
        <div
          role="tablist"
          aria-label="CADKit Calc Rechner-Module"
          className="inline-flex items-center gap-1 rounded-full border border-[var(--kc-border-panel)] bg-[var(--kc-surface-segmented)] p-1 self-start sm:self-auto"
        >
          {[
            { id: 'finance' as const, label: 'Insolvenz & Unterhalt', icon: TrendingDown },
            { id: 'hose' as const, label: 'Schlauchrechner', icon: Droplets },
            { id: 'modules' as const, label: 'Modulslots', icon: Wrench },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap',
                  active
                    ? 'text-[var(--kc-tab-active-text)]'
                    : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="calc-active-tab"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-0 rounded-full border border-[var(--kc-border-panel)] bg-[var(--kc-tab-active-bg)] shadow-xs"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Animated Workspace Tab Panels */}
      <AnimatePresence mode="wait" initial={false}>
        {/* TAB 1: INSOLVENCY & UPKEEP CALCULATOR */}
        {activeTab === 'finance' && (
          <motion.div
            key="calc-finance"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="grid grid-cols-1 gap-6 lg:grid-cols-12"
          >
            <div className="kc-panel p-5 sm:p-6 space-y-5 lg:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[15px] font-semibold text-[var(--kc-text-primary)]">
                  Finanz- &amp; Unterhaltsparameter
                </h2>
                <div className="flex items-center gap-2">
                  <AnimatePresence>
                    {resetPulse && (
                      <motion.span
                        initial={{ opacity: 0, x: 6 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 6 }}
                        transition={{ duration: 0.18 }}
                        className="text-[11.5px] font-medium text-[var(--kc-status-ok)]"
                      >
                        Standardwerte aktiv
                      </motion.span>
                    )}
                  </AnimatePresence>
                  <HoldToDeleteButton
                    onConfirm={resetFinance}
                    data-testid="calc-reset-btn"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--kc-border-panel)] px-2.5 py-1 text-[12px] text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)] transition-colors cursor-pointer"
                  >
                    <RotateCcw
                      className={cn(
                        'h-3.5 w-3.5 transition-transform duration-300',
                        resetPulse && '-rotate-180'
                      )}
                      strokeWidth={1.5}
                    />
                    <span>Zurücksetzen</span>
                  </HoldToDeleteButton>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-3 text-[13px]">
                    <label htmlFor="calc-balance-input" className="text-[var(--kc-text-secondary)]">
                      Aktueller Kontostand
                    </label>
                    <DirectNumericInput
                      id="calc-balance-input"
                      ariaLabel="Aktueller Kontostand in Euro"
                      value={balanceEur}
                      min={-50000}
                      max={10000000}
                      unit="€"
                      allowNegative
                      onChange={setBalanceEur}
                    />
                  </div>
                  <input
                    id="calc-balance"
                    type="range"
                    aria-label="Aktueller Kontostand Schieberegler"
                    className="kc-slider mt-2"
                    min={-50000}
                    max={10000000}
                    step={5000}
                    value={balanceEur}
                    onChange={(e) => setBalanceEur(Number(e.target.value))}
                  />
                  <div className="mt-1 flex justify-between font-mono-tabular text-[10.5px] text-[var(--kc-text-muted)]">
                    <span>-50.000&nbsp;€</span>
                    <span>10.000.000&nbsp;€</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-3 text-[13px]">
                    <label htmlFor="calc-upkeep-input" className="text-[var(--kc-text-secondary)]">
                      Tagesunterhalt Gebäude &amp; Flotte
                    </label>
                    <DirectNumericInput
                      id="calc-upkeep-input"
                      ariaLabel="Tagesunterhalt Gebäude und Flotte in Euro pro Tag"
                      value={dailyUpkeepEur}
                      min={0}
                      max={250000}
                      unit="€/Tag"
                      prefix="-"
                      tone="danger"
                      onChange={setDailyUpkeepEur}
                    />
                  </div>
                  <input
                    id="calc-upkeep"
                    type="range"
                    aria-label="Tagesunterhalt Schieberegler"
                    className="kc-slider mt-2"
                    min={0}
                    max={250000}
                    step={500}
                    value={dailyUpkeepEur}
                    onChange={(e) => setDailyUpkeepEur(Number(e.target.value))}
                  />
                  <div className="mt-1 flex justify-between font-mono-tabular text-[10.5px] text-[var(--kc-text-muted)]">
                    <span>0&nbsp;€/Tag</span>
                    <span>250.000&nbsp;€/Tag</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-3 text-[13px]">
                    <label htmlFor="calc-loan-input" className="text-[var(--kc-text-secondary)]">
                      Tägliche Kreditrate
                    </label>
                    <DirectNumericInput
                      id="calc-loan-input"
                      ariaLabel="Tägliche Kreditrate in Euro pro Tag"
                      value={dailyLoanRateEur}
                      min={0}
                      max={100000}
                      unit="€/Tag"
                      prefix="-"
                      onChange={setDailyLoanRateEur}
                    />
                  </div>
                  <input
                    id="calc-loan"
                    type="range"
                    aria-label="Tägliche Kreditrate Schieberegler"
                    className="kc-slider mt-2"
                    min={0}
                    max={100000}
                    step={500}
                    value={dailyLoanRateEur}
                    onChange={(e) => setDailyLoanRateEur(Number(e.target.value))}
                  />
                  <div className="mt-1 flex justify-between font-mono-tabular text-[10.5px] text-[var(--kc-text-muted)]">
                    <span>0&nbsp;€/Tag</span>
                    <span>100.000&nbsp;€/Tag</span>
                  </div>
                </div>
              </div>

              {/* Quick-Add Building Presets */}
              <div className="border-t border-[var(--kc-border-subtle)] pt-4">
                <div className="mb-2.5 text-[11.5px] font-medium tracking-[0.05em] text-[var(--kc-text-muted)]">
                  GEBÄUDE-SIMULATION HINZUFÜGEN (BAUKOSTEN &amp; UNTERHALT)
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {UPKEEP_PRESETS.map((preset) => (
                    <motion.button
                      key={preset.id}
                      type="button"
                      whileTap={{ scale: 0.985 }}
                      onClick={() => {
                        setBalanceEur((b) => Math.max(-50000, b - preset.buildCostEur));
                        setDailyUpkeepEur((u) => Math.min(250000, u + preset.dailyUpkeepEur));
                      }}
                      className="kc-tile flex items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--kc-surface-tile-hover)] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[12.5px] font-medium text-[var(--kc-text-primary)]">
                          {preset.name}
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[var(--kc-text-muted)]">
                          Bau {formatCurrencyDE(preset.buildCostEur)} · {formatCurrencyDE(preset.dailyUpkeepEur)}/Tag
                        </div>
                      </div>
                      <Plus className="h-4 w-4 shrink-0 text-[var(--kc-accent-blue)]" strokeWidth={1.75} />
                    </motion.button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Live Output Panel */}
            <div className="space-y-4 lg:col-span-5">
              <div className="kc-panel p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-semibold text-[var(--kc-text-primary)]">
                    Insolvenz-Auswertung
                  </h2>
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors duration-200"
                    style={
                      insolvency.status === 'solvent'
                        ? {
                            color: 'var(--kc-status-ok)',
                            backgroundColor: 'var(--kc-status-ok-bg)',
                            borderColor: 'var(--kc-status-ok-border)',
                          }
                        : insolvency.status === 'warning'
                          ? {
                              color: 'var(--kc-status-warn)',
                              backgroundColor: 'var(--kc-status-warn-bg)',
                              borderColor: 'var(--kc-status-warn-border)',
                            }
                          : {
                              color: 'var(--kc-status-danger)',
                              backgroundColor: 'var(--kc-status-danger-bg)',
                              borderColor: 'var(--kc-status-danger-border)',
                            }
                    }
                  >
                    {insolvency.statusLabel}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="kc-tile p-4">
                    <div className="text-[11px] font-medium text-[var(--kc-text-muted)]">
                      TAGESBILANZ
                    </div>
                    <AnimatedMetric
                      value={insolvency.netDailyBalanceEur}
                      formatter={(v) => formatCurrencyDE(v)}
                      className="mt-1.5 block font-mono-tabular text-[22px] font-semibold transition-colors duration-200"
                      style={{
                        color:
                          insolvency.effectiveDailyCostEur === 0
                            ? 'var(--kc-status-ok)'
                            : 'var(--kc-status-danger)',
                      }}
                    />
                  </div>

                  <div className="kc-tile p-4">
                    <div className="text-[11px] font-medium text-[var(--kc-text-muted)]">
                      DISPO-PUFFER
                    </div>
                    <AnimatedMetric
                      value={insolvency.dispoBufferEur}
                      formatter={(v) => formatCurrencyDE(v, true)}
                      className="mt-1.5 block font-mono-tabular text-[22px] font-semibold transition-colors duration-200"
                      style={{
                        color:
                          insolvency.dispoBufferEur > 30000
                            ? 'var(--kc-status-ok)'
                            : insolvency.dispoBufferEur > 0
                              ? 'var(--kc-status-warn)'
                              : 'var(--kc-status-danger)',
                      }}
                    />
                  </div>
                </div>

                <div className="kc-tile p-4">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="text-[var(--kc-text-muted)]">
                      Reichweite bis -50.000&nbsp;€ Insolvenzgrenze
                    </span>
                    <span className="font-mono-tabular text-[15px] font-semibold text-[var(--kc-text-primary)]">
                      {insolvency.daysToInsolvency === null
                        ? 'Unbegrenzt (Ruhemodus)'
                        : `${insolvency.daysToInsolvency} Tage`}
                    </span>
                  </div>
                </div>

                {/* Modifiers */}
                <div className="space-y-3 border-t border-[var(--kc-border-subtle)] pt-4">
                  <div>
                    <div className="mb-1.5 text-[11px] font-medium text-[var(--kc-text-muted)]">
                      ORG-BONUS
                    </div>
                    <div className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--kc-surface-segmented)] p-1">
                      {([0, 15, 30] as const).map((pct) => {
                        const selected = orgBonusPercent === pct;
                        return (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => setOrgBonusPercent(pct)}
                            className={cn(
                              'relative rounded-md py-1.5 font-mono-tabular text-[12px] font-medium transition-colors cursor-pointer',
                              selected
                                ? 'text-white'
                                : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                            )}
                          >
                            {selected && (
                              <motion.span
                                layoutId="calc-org-bonus"
                                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                                className="absolute inset-0 rounded-md bg-[var(--kc-accent-blue)]"
                              />
                            )}
                            <span className="relative z-10">
                              {pct === 0 ? '0 %' : `+${pct} %`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[13px] text-[var(--kc-text-secondary)]">
                      3-Tage-Ruhemodus (Unterhalt pausiert)
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={restModeActive}
                      aria-label="Ruhemodus umschalten"
                      onClick={() => setRestModeActive((v) => !v)}
                      className={cn(
                        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer',
                        restModeActive ? 'bg-[var(--kc-accent-blue)]' : 'bg-[var(--kc-border-strong)]'
                      )}
                    >
                      <span
                        className={cn(
                          'inline-block h-4 w-4 rounded-full bg-white transition-transform duration-200',
                          restModeActive ? 'translate-x-6' : 'translate-x-1'
                        )}
                      />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* TAB 2: HOSE CALCULATOR */}
        {activeTab === 'hose' && (
          <motion.div
            key="calc-hose"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="grid grid-cols-1 gap-6 lg:grid-cols-12"
          >
            <div className="kc-panel p-5 sm:p-6 space-y-5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[15px] font-semibold text-[var(--kc-text-primary)]">
                  Schlauch- &amp; Förderstrecken-Rechner
                </h2>
                <div className="inline-flex items-center gap-1 rounded-lg bg-[var(--kc-surface-segmented)] p-1">
                  {[
                    { val: true, label: 'Doppelleitung (÷ 2)' },
                    { val: false, label: 'Einfachleitung' },
                  ].map((opt) => {
                    const selected = doubleLine === opt.val;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setDoubleLine(opt.val)}
                        className={cn(
                          'relative rounded-md px-3 py-1 text-[12px] font-medium transition-colors cursor-pointer',
                          selected
                            ? 'text-white'
                            : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                        )}
                      >
                        {selected && (
                          <motion.span
                            layoutId="calc-hose-mode"
                            transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                            className="absolute inset-0 rounded-md bg-[var(--kc-accent-blue)]"
                          />
                        )}
                        <span className="relative z-10">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-3 text-[13px]">
                    <label htmlFor="hose-length-input" className="text-[var(--kc-text-secondary)]">
                      Gesamter Schlauchpool aller Fahrzeuge
                    </label>
                    <DirectNumericInput
                      id="hose-length-input"
                      ariaLabel="Gesamter Schlauchpool in Metern"
                      value={totalHoseLengthM}
                      min={100}
                      max={5000}
                      unit="m"
                      onChange={setTotalHoseLengthM}
                    />
                  </div>
                  <input
                    id="hose-length"
                    type="range"
                    aria-label="Gesamter Schlauchpool Schieberegler"
                    className="kc-slider mt-2"
                    min={100}
                    max={5000}
                    step={10}
                    value={totalHoseLengthM}
                    onChange={(e) => setTotalHoseLengthM(Number(e.target.value))}
                  />
                  <div className="mt-1 flex justify-between font-mono-tabular text-[10.5px] text-[var(--kc-text-muted)]">
                    <span>100&nbsp;m</span>
                    <span>5.000&nbsp;m</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-3 text-[13px]">
                    <label htmlFor="hose-flow-input" className="text-[var(--kc-text-secondary)]">
                      Förderstrom
                    </label>
                    <DirectNumericInput
                      id="hose-flow-input"
                      ariaLabel="Förderstrom in Litern pro Minute"
                      value={flowRateLMin}
                      min={100}
                      max={3200}
                      unit="L/min"
                      onChange={setFlowRateLMin}
                    />
                  </div>
                  <input
                    id="hose-flow"
                    type="range"
                    aria-label="Förderstrom Schieberegler"
                    className="kc-slider mt-2"
                    min={100}
                    max={3200}
                    step={50}
                    value={flowRateLMin}
                    onChange={(e) => setFlowRateLMin(Number(e.target.value))}
                  />
                  <div className="mt-1 flex justify-between font-mono-tabular text-[10.5px] text-[var(--kc-text-muted)]">
                    <span>100&nbsp;L/min</span>
                    <span>3.200&nbsp;L/min</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-3 text-[13px]">
                    <label htmlFor="hose-pressure-input" className="text-[var(--kc-text-secondary)]">
                      Pumpen-Ausgangsdruck
                    </label>
                    <DirectNumericInput
                      id="hose-pressure-input"
                      ariaLabel="Pumpen-Ausgangsdruck in bar"
                      value={pumpPressureBar}
                      min={4}
                      max={16}
                      unit="bar"
                      onChange={setPumpPressureBar}
                    />
                  </div>
                  <input
                    id="hose-pressure"
                    type="range"
                    aria-label="Pumpen-Ausgangsdruck Schieberegler"
                    className="kc-slider mt-2"
                    min={4}
                    max={16}
                    step={1}
                    value={pumpPressureBar}
                    onChange={(e) => setPumpPressureBar(Number(e.target.value))}
                  />
                  <div className="mt-1 flex justify-between font-mono-tabular text-[10.5px] text-[var(--kc-text-muted)]">
                    <span>4&nbsp;bar</span>
                    <span>16&nbsp;bar</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="kc-panel p-5 sm:p-6 space-y-4 lg:col-span-5">
              <h2 className="text-[15px] font-semibold text-[var(--kc-text-primary)]">
                Ergebnis
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <div className="kc-tile p-4">
                  <div className="text-[11px] font-medium text-[var(--kc-text-muted)]">
                    SCHLAUCH-RADIUS
                  </div>
                  <AnimatedMetric
                    value={hose.effectiveRadiusM}
                    formatter={(v) => formatLengthDE(v)}
                    className="mt-1.5 block font-mono-tabular text-[24px] font-semibold"
                    style={{ color: 'var(--kc-accent-blue)' }}
                  />
                </div>
                <div className="kc-tile p-4">
                  <div className="text-[11px] font-medium text-[var(--kc-text-muted)]">
                    B-SCHLÄUCHE (20 M)
                  </div>
                  <AnimatedMetric
                    value={hose.bHoseCount20m}
                    formatter={(v) => `${Math.round(v)}`}
                    className="mt-1.5 block font-mono-tabular text-[24px] font-semibold text-[var(--kc-text-primary)]"
                  />
                </div>
              </div>

              <div className="kc-tile p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[12px] text-[var(--kc-text-muted)]">
                    Reibungsverlust über Förderstrecke
                  </div>
                  <div className="font-mono-tabular text-[16px] font-semibold text-[var(--kc-text-primary)]">
                    {hose.pressureLossBar.toLocaleString('de-DE')}&nbsp;bar
                  </div>
                </div>
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors duration-200"
                  style={
                    hose.boosterPumpNeeded
                      ? {
                          color: 'var(--kc-status-warn)',
                          backgroundColor: 'var(--kc-status-warn-bg)',
                          borderColor: 'var(--kc-status-warn-border)',
                        }
                      : {
                          color: 'var(--kc-status-ok)',
                          backgroundColor: 'var(--kc-status-ok-bg)',
                          borderColor: 'var(--kc-status-ok-border)',
                        }
                  }
                >
                  {hose.boosterPumpNeeded ? (
                    <>
                      <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Verstärkerpumpe nötig
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Druck ausreichend
                    </>
                  )}
                </span>
              </div>
            </div>
          </motion.div>
        )}

        {/* TAB 3: MODULE SLOT AUDITOR */}
        {activeTab === 'modules' && (
          <motion.div
            key="calc-modules"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="kc-panel p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-[var(--kc-text-primary)]">
                  Interaktiver Modulslot-Prüfer
                </h2>
                <p className="text-[12.5px] text-[var(--kc-text-secondary)]">
                  Klicke Module an oder ab, um Slot-Konflikte (z.&nbsp;B. GW-G 2-Slot-Limit) live zu prüfen.
                </p>
              </div>

              <div className="inline-flex items-center gap-1 rounded-xl bg-[var(--kc-surface-segmented)] p-1 border border-[var(--kc-border-subtle)]">
                {(['ALLE', 'FW', 'RD', 'POL'] as const).map((org) => {
                  const selected = orgFilter === org;
                  return (
                    <button
                      key={org}
                      type="button"
                      onClick={() => setOrgFilter(org)}
                      className={cn(
                        'relative rounded-lg px-3 py-1 text-[12px] font-medium transition-colors cursor-pointer',
                        selected
                          ? 'text-white'
                          : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                      )}
                    >
                      {selected && (
                        <motion.span
                          layoutId="calc-modules-filter"
                          transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                          className="absolute inset-0 rounded-lg bg-[var(--kc-accent-blue)]"
                        />
                      )}
                      <span className="relative z-10">
                        {org === 'ALLE' ? 'Alle' : org}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <motion.div layout className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              <AnimatePresence mode="popLayout">
                {filteredVehicles.map((vehicle) => {
                  const currentMods = vehicleModules[vehicle.id] ?? [];
                  const audit = auditModuleSlots(vehicle.maxSlots, currentMods);
                  const catalog = AVAILABLE_MODULES[vehicle.org];

                  return (
                    <motion.div
                      key={vehicle.id}
                      layout
                      initial={{ opacity: 0, scale: 0.97 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      className="kc-tile p-4 space-y-3 transition-colors duration-200"
                      style={
                        audit.hasConflict
                          ? { borderColor: 'var(--kc-status-danger-border)' }
                          : undefined
                      }
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="inline-flex h-5 w-5 items-center justify-center rounded-full font-mono-tabular text-[11px] font-bold text-white"
                            style={{ backgroundColor: 'var(--kc-status-ok)' }}
                          >
                            {vehicle.fmsStatus}
                          </span>
                          <div>
                            <div className="text-[13.5px] font-semibold text-[var(--kc-text-primary)]">
                              {vehicle.callsign}
                            </div>
                            <div className="text-[11.5px] text-[var(--kc-text-muted)]">
                              {vehicle.type} · {vehicle.station}
                            </div>
                          </div>
                        </div>

                        <span
                          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono-tabular text-[11.5px] font-semibold transition-colors duration-200"
                          style={
                            audit.hasConflict
                              ? {
                                  color: 'var(--kc-status-danger)',
                                  backgroundColor: 'var(--kc-status-danger-bg)',
                                }
                              : {
                                  color: 'var(--kc-status-ok)',
                                  backgroundColor: 'var(--kc-status-ok-bg)',
                                }
                          }
                        >
                          {audit.hasConflict && <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.75} />}
                          {audit.usedSlots}/{audit.maxSlots} Slots
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {catalog.map((mod) => {
                          const equipped = currentMods.includes(mod);
                          return (
                            <motion.button
                              key={mod}
                              type="button"
                              whileTap={{ scale: 0.96 }}
                              onClick={() => toggleVehicleModule(vehicle.id, mod)}
                              className={cn(
                                'rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition-colors duration-150 cursor-pointer',
                                equipped
                                  ? 'border-[var(--kc-accent-blue)] bg-[var(--kc-accent-blue)] text-white'
                                  : 'border-[var(--kc-border-panel)] bg-[var(--kc-surface-input)] text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                              )}
                            >
                              {mod}
                            </motion.button>
                          );
                        })}
                      </div>

                      <div
                        className="text-[12px] transition-colors duration-200"
                        style={{
                          color: audit.hasConflict
                            ? 'var(--kc-status-danger)'
                            : 'var(--kc-text-muted)',
                        }}
                      >
                        {audit.message}
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
