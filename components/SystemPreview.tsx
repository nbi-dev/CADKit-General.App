'use client';

import React, { useState, useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  MapPin,
  TrendingDown,
  Wrench,
  Server,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ShieldAlert,
  ArrowUpRight,
  Lock,
  Terminal,
  Droplets,
} from 'lucide-react';
import {
  POLYGON_STAGES,
  SAMPLE_VEHICLES,
  evaluatePolygonBudget,
  evaluateInsolvency,
  evaluateHoseLine,
  auditModuleSlots,
  formatAreaDE,
  formatCurrencyDE,
  formatPercentDE,
  formatLengthDE,
  formatFlowDE,
  type OrganizationType,
} from '@/lib/kitcad-math';
import { TransitionLink } from '@/components/AppTransitionProvider';
import { AnimatedMetric } from '@/components/AnimatedMetric';
import { cn } from '@/lib/utils';

type PreviewTabId = 'polygon' | 'insolvency' | 'hose' | 'api';

const PREVIEW_TABS: {
  id: PreviewTabId;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}[] = [
  { id: 'polygon', label: '90-%-Polygon-Check', icon: MapPin },
  { id: 'insolvency', label: 'Insolvenz-Stresstest', icon: TrendingDown },
  { id: 'hose', label: 'Schlauch & Module', icon: Wrench },
  { id: 'api', label: 'Self-Hosted API (v2)', icon: Server },
];

const FEATURED_STAGES = [1, 2, 3, 5, 7];

export function SystemPreview() {
  const [activeTab, setActiveTab] = useState<PreviewTabId>('polygon');

  // Tab 1: Polygon Check state
  const [selectedStage, setSelectedStage] = useState<number>(2);
  const [polygonAreaKm2, setPolygonAreaKm2] = useState<number>(296.2);

  // Tab 2: Insolvency Stress Test state
  const [balanceEur, setBalanceEur] = useState<number>(92500);
  const [dailyUpkeepEur, setDailyUpkeepEur] = useState<number>(17500);
  const [orgBonus, setOrgBonus] = useState<0 | 15 | 30>(0);
  const [restMode, setRestMode] = useState<boolean>(false);

  // Tab 3: Hose & Module Slot Filter state
  const [orgFilter, setOrgFilter] = useState<'ALLE' | OrganizationType>('ALLE');
  const [doubleLine, setDoubleLine] = useState<boolean>(true);

  const stageSpec = useMemo(
    () => POLYGON_STAGES.find((s) => s.stage === selectedStage) ?? POLYGON_STAGES[1],
    [selectedStage]
  );

  const polygonEval = useMemo(
    () => evaluatePolygonBudget(selectedStage, polygonAreaKm2),
    [selectedStage, polygonAreaKm2]
  );

  const insolvencyEval = useMemo(
    () =>
      evaluateInsolvency({
        balanceEur,
        dailyUpkeepEur,
        dailyLoanRateEur: 0,
        orgBonusPercent: orgBonus,
        restModeActive: restMode,
      }),
    [balanceEur, dailyUpkeepEur, orgBonus, restMode]
  );

  const hoseEval = useMemo(
    () =>
      evaluateHoseLine({
        totalHoseLengthM: 550,
        doubleLine,
        flowRateLMin: 200,
        pumpPressureBar: 8,
      }),
    [doubleLine]
  );

  const filteredVehicles = useMemo(
    () =>
      orgFilter === 'ALLE'
        ? SAMPLE_VEHICLES
        : SAMPLE_VEHICLES.filter((v) => v.org === orgFilter),
    [orgFilter]
  );

  const handleStageSelect = (stage: number) => {
    setSelectedStage(stage);
    const spec = POLYGON_STAGES.find((s) => s.stage === stage);
    if (spec) {
      setPolygonAreaKm2(Number((spec.fullCircleAreaKm2 * 0.942).toFixed(2)));
    }
  };

  return (
    <section
      aria-labelledby="system-preview-heading"
      className="mx-auto max-w-[1280px] px-4 pb-10 sm:px-6 lg:px-8"
    >
      <div className="kc-panel overflow-hidden">
        {/* Leitstellenmodus Top Bar with sliding layoutId active white pill */}
        <div className="flex flex-col gap-3 border-b border-[var(--kc-border-panel)] bg-[var(--kc-surface-segmented)] px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3 overflow-x-auto pb-0.5 lg:pb-0">
            <h2
              id="system-preview-heading"
              className="text-[12px] font-semibold tracking-tight text-[var(--kc-text-muted)] whitespace-nowrap shrink-0 pr-1 hidden sm:block"
            >
              System-Vorschau
            </h2>

            <div
              role="tablist"
              aria-label="System-Vorschau Module"
              className="flex items-center gap-1.5"
            >
              {PREVIEW_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    id={`tab-${tab.id}`}
                    aria-selected={active}
                    aria-controls={`panel-${tab.id}`}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      'relative inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                      active
                        ? 'text-[var(--kc-tab-active-text)]'
                        : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="system-preview-active-tab"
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

          <div className="hidden xl:flex items-center gap-2 text-[12px] text-[var(--kc-text-muted)] whitespace-nowrap shrink-0">
            <span>Interaktive Live-Berechnung · Alle Werte DIN 5008</span>
          </div>
        </div>

        {/* Animated Tab Panels */}
        <div className="p-5 sm:p-6">
          <AnimatePresence mode="wait" initial={false}>
            {/* TAB 1: 90-%-POLYGON-CHECK */}
            {activeTab === 'polygon' && (
              <motion.div
                key="polygon"
                id="panel-polygon"
                role="tabpanel"
                aria-labelledby="tab-polygon"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="grid grid-cols-1 gap-6 lg:grid-cols-12"
              >
                {/* Left Column: Context & Interactive Slider */}
                <div className="flex flex-col justify-between gap-5 lg:col-span-5">
                  <div>
                    <h3 className="text-[17px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                      Ranglisten-Schutz bei Gebietszuschnitt
                    </h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-[var(--kc-text-secondary)]">
                      Unterschreitet dein Einsatzgebiets-Polygon beim Realbau die
                      90-%-Flächengrenze der jeweiligen Ausbaustufe, wird der Spielstand
                      dauerhaft aus der Rangliste genommen. CADKit Map prüft jedes Polygon
                      vor dem Übernehmen live gegen den Schwellenwert.
                    </p>
                  </div>

                  {/* Live Interactive Area Tester */}
                  <div className="kc-tile p-4">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="preview-polygon-slider"
                        className="text-[12px] font-medium text-[var(--kc-text-secondary)]"
                      >
                        Test-Fläche ({stageSpec.label}, Radius {stageSpec.radiusKm}&nbsp;km)
                      </label>
                      <AnimatedMetric
                        value={polygonEval.currentAreaKm2}
                        formatter={(v) => formatAreaDE(v, 2)}
                        className="font-mono-tabular text-[13px] font-semibold text-[var(--kc-text-primary)]"
                      />
                    </div>

                    <input
                      id="preview-polygon-slider"
                      type="range"
                      className="kc-slider mt-3"
                      min={Math.round(stageSpec.fullCircleAreaKm2 * 0.72)}
                      max={Math.round(stageSpec.fullCircleAreaKm2)}
                      step={stageSpec.stage >= 5 ? 5 : 0.5}
                      value={polygonAreaKm2}
                      onChange={(e) => setPolygonAreaKm2(Number(e.target.value))}
                    />

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-tabular text-[12px] text-[var(--kc-text-muted)]">
                        Auslastung:{' '}
                        <strong className="text-[var(--kc-text-primary)]">
                          <AnimatedMetric
                            value={polygonEval.ratioPercent}
                            formatter={(v) => formatPercentDE(v, 1)}
                          />
                        </strong>{' '}
                        (Min.&nbsp;{formatAreaDE(polygonEval.minAreaKm2, 2)})
                      </span>

                      <span
                        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors duration-200"
                        style={
                          polygonEval.status === 'safe'
                            ? {
                                color: 'var(--kc-status-ok)',
                                backgroundColor: 'var(--kc-status-ok-bg)',
                                borderColor: 'var(--kc-status-ok-border)',
                              }
                            : polygonEval.status === 'warning'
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
                        {polygonEval.status === 'safe' && (
                          <CheckCircle2 className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                        )}
                        {polygonEval.status === 'warning' && (
                          <AlertTriangle className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                        )}
                        {polygonEval.status === 'disqualified' && (
                          <XCircle className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                        )}
                        {polygonEval.statusLabel}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[13px]">
                    <span className="text-[var(--kc-text-muted)]">
                      Klicke rechts auf eine Ausbaustufe, um den Grenzwert zu testen.
                    </span>
                    <TransitionLink
                      href="/map"
                      className="inline-flex items-center gap-1 font-medium text-[var(--kc-accent-blue)] hover:underline whitespace-nowrap shrink-0"
                    >
                      <span>Im GIS prüfen</span>
                      <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </TransitionLink>
                  </div>
                </div>

                {/* Right Column: Compact Interactive Stage Table */}
                <div className="lg:col-span-7">
                  <div className="kc-tile overflow-hidden">
                    <div className="flex items-center justify-between border-b border-[var(--kc-border-subtle)] px-4 py-3">
                      <span className="text-[12px] font-semibold text-[var(--kc-text-primary)]">
                        Stufen-Referenz (90-%-Flächenbudget)
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[var(--kc-text-muted)]">
                        Min. = 0,9 × π × r²
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[13px]">
                        <thead>
                          <tr className="border-b border-[var(--kc-border-subtle)] text-[11px] font-medium text-[var(--kc-text-muted)]">
                            <th className="px-4 py-2.5">Stufe</th>
                            <th className="px-4 py-2.5 text-right">Radius</th>
                            <th className="px-4 py-2.5 text-right">Vollkreis</th>
                            <th className="px-4 py-2.5 text-right">90-%-Minimum</th>
                            <th className="px-4 py-2.5 text-right">Check</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--kc-border-subtle)]">
                          {POLYGON_STAGES.filter((s) =>
                            FEATURED_STAGES.includes(s.stage)
                          ).map((row) => {
                            const isSelected = row.stage === selectedStage;
                            const rowEval = isSelected
                              ? polygonEval
                              : evaluatePolygonBudget(
                                  row.stage,
                                  Number((row.fullCircleAreaKm2 * 0.942).toFixed(2))
                                );

                            return (
                              <tr
                                key={row.stage}
                                onClick={() => handleStageSelect(row.stage)}
                                className={cn(
                                  'cursor-pointer transition-colors duration-150',
                                  isSelected
                                    ? 'bg-[var(--kc-accent-blue-soft)]'
                                    : 'hover:bg-[var(--kc-surface-tile-hover)]'
                                )}
                              >
                                <td className="px-4 py-2.5 font-medium text-[var(--kc-text-primary)] whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => handleStageSelect(row.stage)}
                                    className="inline-flex items-center gap-2 text-left focus-visible:outline-none focus-visible:underline cursor-pointer"
                                  >
                                    <span>{row.label}</span>
                                    {isSelected && (
                                      <span className="rounded bg-[var(--kc-accent-blue)] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                        Aktiv
                                      </span>
                                    )}
                                  </button>
                                </td>
                                <td className="px-4 py-2.5 text-right font-mono-tabular text-[var(--kc-text-secondary)] whitespace-nowrap">
                                  {row.radiusKm}&nbsp;km
                                </td>
                                <td className="px-4 py-2.5 text-right font-mono-tabular text-[var(--kc-text-muted)] whitespace-nowrap">
                                  {formatAreaDE(row.fullCircleAreaKm2, 2)}
                                </td>
                                <td className="px-4 py-2.5 text-right font-mono-tabular font-semibold text-[var(--kc-text-primary)] whitespace-nowrap">
                                  {formatAreaDE(row.minAreaKm2, 2)}
                                </td>
                                <td className="px-4 py-2.5 text-right whitespace-nowrap">
                                  <span
                                    className="inline-flex items-center justify-end font-mono-tabular text-[12px] font-medium transition-colors duration-150"
                                    style={{
                                      color:
                                        rowEval.status === 'safe'
                                          ? 'var(--kc-status-ok)'
                                          : rowEval.status === 'warning'
                                            ? 'var(--kc-status-warn)'
                                            : 'var(--kc-status-danger)',
                                    }}
                                  >
                                    {formatPercentDE(rowEval.ratioPercent, 1)}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* TAB 2: INSOLVENZ-STRESSTEST */}
            {activeTab === 'insolvency' && (
              <motion.div
                key="insolvency"
                id="panel-insolvency"
                role="tabpanel"
                aria-labelledby="tab-insolvency"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="grid grid-cols-1 gap-6 lg:grid-cols-12"
              >
                {/* Left Column: Upkeep Trap & Modifiers */}
                <div className="flex flex-col justify-between gap-5 lg:col-span-5">
                  <div>
                    <h3 className="text-[17px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                      Unterhaltsfalle &amp; -50.000-€-Grenze
                    </h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-[var(--kc-text-secondary)]">
                      Ein Krankenhaus Stufe&nbsp;1 kostet nur{' '}
                      <span className="font-mono-tabular text-[var(--kc-text-primary)]">
                        25.000&nbsp;€
                      </span>{' '}
                      im Bau, zieht aber dauerhaft{' '}
                      <span
                        className="font-mono-tabular font-medium"
                        style={{ color: 'var(--kc-status-danger)' }}
                      >
                        15.000&nbsp;€/Tag
                      </span>{' '}
                      Unterhalt ab. Mit Org-Bonus (+15&nbsp;% / +30&nbsp;%) und
                      3-Tage-Ruhemodus simulierst du vorab, wie viele Tage Puffer bis zur
                      Insolvenz bleiben.
                    </p>
                  </div>

                  {/* Quick Modifiers: Org Bonus + Rest Mode */}
                  <div className="space-y-3">
                    <div className="kc-tile p-3.5">
                      <div className="mb-2 text-[11px] font-medium tracking-[0.05em] text-[var(--kc-text-muted)]">
                        ORGANISATIONS-BONUS (ENTLASTUNG)
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-[var(--kc-surface-segmented)] p-1">
                        {([0, 15, 30] as const).map((pct) => {
                          const selected = orgBonus === pct;
                          return (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => setOrgBonus(pct)}
                              className={cn(
                                'relative rounded-md py-1.5 font-mono-tabular text-[12px] font-medium transition-colors cursor-pointer',
                                selected
                                  ? 'text-white'
                                  : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                              )}
                            >
                              {selected && (
                                <motion.span
                                  layoutId="preview-org-bonus"
                                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                                  className="absolute inset-0 rounded-md bg-[var(--kc-accent-blue)]"
                                />
                              )}
                              <span className="relative z-10">
                                {pct === 0 ? 'Kein Bonus' : `+${pct} %`}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="kc-tile flex items-center justify-between gap-3 px-4 py-3">
                      <div>
                        <div className="text-[13px] font-medium text-[var(--kc-text-primary)]">
                          3-Tage-Ruhemodus aktivieren
                        </div>
                        <div className="text-[12px] text-[var(--kc-text-muted)]">
                          Pausiert tägliche Unterhaltskosten nach der ersten Nacht
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={restMode}
                        aria-label="3-Tage-Ruhemodus umschalten"
                        onClick={() => setRestMode((v) => !v)}
                        className={cn(
                          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                          restMode ? 'bg-[var(--kc-accent-blue)]' : 'bg-[var(--kc-border-strong)]'
                        )}
                      >
                        <span
                          className={cn(
                            'inline-block h-4 w-4 rounded-full bg-white transition-transform duration-200',
                            restMode ? 'translate-x-6' : 'translate-x-1'
                          )}
                        />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right Column: Live Interactive Mini-KPI Widget with Sliders */}
                <div className="lg:col-span-7">
                  <div className="kc-tile p-5 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[var(--kc-text-primary)]">
                        Live-Insolvenz-Rechner
                      </span>
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors duration-200"
                        style={
                          insolvencyEval.status === 'solvent'
                            ? {
                                color: 'var(--kc-status-ok)',
                                backgroundColor: 'var(--kc-status-ok-bg)',
                                borderColor: 'var(--kc-status-ok-border)',
                              }
                            : insolvencyEval.status === 'warning'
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
                        {insolvencyEval.statusLabel}
                      </span>
                    </div>

                    {/* Sliders */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <div className="flex items-center justify-between text-[12px]">
                          <label
                            htmlFor="preview-balance-slider"
                            className="text-[var(--kc-text-secondary)]"
                          >
                            Kontostand
                          </label>
                          <AnimatedMetric
                            value={balanceEur}
                            formatter={(v) => formatCurrencyDE(v)}
                            className="font-mono-tabular font-semibold text-[var(--kc-text-primary)]"
                          />
                        </div>
                        <input
                          id="preview-balance-slider"
                          type="range"
                          className="kc-slider mt-2.5"
                          min={-50000}
                          max={350000}
                          step={2500}
                          value={balanceEur}
                          onChange={(e) => setBalanceEur(Number(e.target.value))}
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-[12px]">
                          <label
                            htmlFor="preview-upkeep-slider"
                            className="text-[var(--kc-text-secondary)]"
                          >
                            Tageskosten (brutto)
                          </label>
                          <AnimatedMetric
                            value={dailyUpkeepEur}
                            formatter={(v) =>
                              Math.round(v) > 0
                                ? `-${formatCurrencyDE(v)}`
                                : formatCurrencyDE(0)
                            }
                            className="font-mono-tabular font-semibold"
                            style={{ color: 'var(--kc-status-danger)' }}
                          />
                        </div>
                        <input
                          id="preview-upkeep-slider"
                          type="range"
                          className="kc-slider mt-2.5"
                          min={0}
                          max={45000}
                          step={500}
                          value={dailyUpkeepEur}
                          onChange={(e) => setDailyUpkeepEur(Number(e.target.value))}
                        />
                      </div>
                    </div>

                    {/* Output KPI Grid */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-1">
                      <div className="rounded-xl border border-[var(--kc-border-subtle)] bg-[var(--kc-surface-input)] p-3.5">
                        <div className="text-[11px] font-medium text-[var(--kc-text-muted)]">
                          DISPO-PUFFER
                        </div>
                        <AnimatedMetric
                          value={insolvencyEval.dispoBufferEur}
                          formatter={(v) => formatCurrencyDE(v, true)}
                          className="mt-1 block font-mono-tabular text-[18px] font-semibold transition-colors duration-200"
                          style={{
                            color:
                              insolvencyEval.dispoBufferEur > 30000
                                ? 'var(--kc-status-ok)'
                                : insolvencyEval.dispoBufferEur > 0
                                  ? 'var(--kc-status-warn)'
                                  : 'var(--kc-status-danger)',
                          }}
                        />
                        <div className="mt-1 text-[11px] text-[var(--kc-text-muted)] font-mono-tabular">
                          Grenze: -50.000&nbsp;€
                        </div>
                      </div>

                      <div className="rounded-xl border border-[var(--kc-border-subtle)] bg-[var(--kc-surface-input)] p-3.5">
                        <div className="text-[11px] font-medium text-[var(--kc-text-muted)]">
                          EFFEKTIVE KOSTEN / TAG
                        </div>
                        <AnimatedMetric
                          value={insolvencyEval.netDailyBalanceEur}
                          formatter={(v) => formatCurrencyDE(v)}
                          className="mt-1 block font-mono-tabular text-[18px] font-semibold transition-colors duration-200"
                          style={{
                            color:
                              insolvencyEval.effectiveDailyCostEur === 0
                                ? 'var(--kc-status-ok)'
                                : 'var(--kc-status-danger)',
                          }}
                        />
                        <div className="mt-1 text-[11px] text-[var(--kc-text-muted)]">
                          {restMode
                            ? 'Ruhemodus aktiv'
                            : orgBonus > 0
                              ? `inkl. +${orgBonus} % Bonus`
                              : 'Ohne Bonus'}
                        </div>
                      </div>

                      <div className="rounded-xl border border-[var(--kc-border-subtle)] bg-[var(--kc-surface-input)] p-3.5">
                        <div className="text-[11px] font-medium text-[var(--kc-text-muted)]">
                          REICHWEITE
                        </div>
                        <div className="mt-1 font-mono-tabular text-[18px] font-semibold text-[var(--kc-text-primary)]">
                          {insolvencyEval.daysToInsolvency === null
                            ? 'Pausiert'
                            : `${insolvencyEval.daysToInsolvency} Tage`}
                        </div>
                        <div className="mt-1 text-[11px] text-[var(--kc-text-muted)]">
                          bis -50.000&nbsp;€ Limit
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* TAB 3: SCHLAUCH & MODULE */}
            {activeTab === 'hose' && (
              <motion.div
                key="hose"
                id="panel-hose"
                role="tabpanel"
                aria-labelledby="tab-hose"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="grid grid-cols-1 gap-6 lg:grid-cols-12"
              >
                {/* Left Column: Double-Line Rule & Slot Conflict Explanation */}
                <div className="flex flex-col justify-between gap-4 lg:col-span-5">
                  <div>
                    <h3 className="text-[17px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                      Doppelleitungs-Regel &amp; Modulslot-Audit
                    </h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-[var(--kc-text-secondary)]">
                      Bei einer Doppelleitung halbiert sich die nutzbare Förderstrecke
                      auf exakt die Hälfte des Schlauchpools. Gleichzeitig erkennt der
                      Slot-Prüfer Ausrüstungs-Konflikte — etwa das 2-Slot-Limit beim GW-G.
                    </p>
                  </div>

                  {/* Compact Hose Rule Demo Card */}
                  <div className="kc-tile p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--kc-text-secondary)]">
                        <Droplets className="h-3.5 w-3.5 text-[var(--kc-accent-blue)]" strokeWidth={1.6} />
                        Schlauchpool 550&nbsp;m · {formatFlowDE(200)}
                      </span>
                      <div className="flex items-center gap-1 rounded-lg bg-[var(--kc-surface-segmented)] p-0.5">
                        {[
                          { val: true, label: 'Doppelleitung' },
                          { val: false, label: 'Einfach' },
                        ].map((opt) => {
                          const selected = doubleLine === opt.val;
                          return (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => setDoubleLine(opt.val)}
                              className={cn(
                                'relative rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                                selected
                                  ? 'text-white'
                                  : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                              )}
                            >
                              {selected && (
                                <motion.span
                                  layoutId="preview-hose-mode"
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

                    <div className="flex items-baseline justify-between border-t border-[var(--kc-border-subtle)] pt-3">
                      <div>
                        <div className="text-[11px] text-[var(--kc-text-muted)]">
                          EFFEKTIVER RADIUS
                        </div>
                        <AnimatedMetric
                          value={hoseEval.effectiveRadiusM}
                          formatter={(v) => formatLengthDE(v)}
                          className="font-mono-tabular text-[22px] font-semibold text-[var(--kc-text-primary)]"
                        />
                      </div>
                      <div className="text-right font-mono-tabular text-[12px] text-[var(--kc-text-secondary)]">
                        <div>{hoseEval.bHoseCount20m} × B-Schlauch (20&nbsp;m)</div>
                        <div className="text-[var(--kc-text-muted)]">
                          Druckverlust: {hoseEval.pressureLossBar.toLocaleString('de-DE')}&nbsp;bar
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: Vehicle / Slot Cards styled like chrome_tn7XgyHlnq.jpg */}
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div
                      className="inline-flex items-center gap-1 rounded-xl bg-[var(--kc-surface-segmented)] p-1 border border-[var(--kc-border-subtle)]"
                      role="group"
                      aria-label="Fahrzeuge nach Organisation filtern"
                    >
                      {(['ALLE', 'FW', 'RD', 'POL'] as const).map((org) => {
                        const isSelected = orgFilter === org;
                        return (
                          <button
                            key={org}
                            type="button"
                            onClick={() => setOrgFilter(org)}
                            className={cn(
                              'relative rounded-lg px-3 py-1 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap',
                              isSelected
                                ? 'text-white'
                                : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                            )}
                          >
                            {isSelected && (
                              <motion.span
                                layoutId="preview-org-filter"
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

                    <span className="font-mono-tabular text-[12px] text-[var(--kc-text-muted)]">
                      {filteredVehicles.length} Fahrzeuge angezeigt
                    </span>
                  </div>

                  {/* Animated Vehicle Cards Grid */}
                  <motion.div layout className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <AnimatePresence mode="popLayout">
                      {filteredVehicles.map((vehicle) => {
                        const audit = auditModuleSlots(
                          vehicle.maxSlots,
                          vehicle.equippedModules
                        );
                        return (
                          <motion.div
                            key={vehicle.id}
                            layout
                            initial={{ opacity: 0, scale: 0.97 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.96 }}
                            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                            className="kc-tile p-3.5 transition-colors hover:bg-[var(--kc-surface-tile-hover)]"
                            style={
                              audit.hasConflict
                                ? { borderColor: 'var(--kc-status-danger-border)' }
                                : undefined
                            }
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono-tabular text-[11px] font-bold text-white"
                                  style={{ backgroundColor: 'var(--kc-status-ok)' }}
                                  title={`FMS Status ${vehicle.fmsStatus}`}
                                >
                                  {vehicle.fmsStatus}
                                </span>
                                <div className="min-w-0">
                                  <div className="truncate text-[13px] font-semibold text-[var(--kc-text-primary)]">
                                    {vehicle.callsign}
                                  </div>
                                  <div className="text-[11px] text-[var(--kc-text-muted)]">
                                    {vehicle.type} · {vehicle.org}
                                  </div>
                                </div>
                              </div>

                              <span
                                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono-tabular text-[11px] font-semibold shrink-0"
                                style={
                                  audit.hasConflict
                                    ? {
                                        color: 'var(--kc-status-danger)',
                                        backgroundColor: 'var(--kc-status-danger-bg)',
                                      }
                                    : {
                                        color: 'var(--kc-text-secondary)',
                                        backgroundColor: 'var(--kc-surface-muted)',
                                      }
                                }
                              >
                                {audit.hasConflict && (
                                  <ShieldAlert className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                                )}
                                {audit.usedSlots}/{audit.maxSlots} Slots
                              </span>
                            </div>

                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {vehicle.equippedModules.map((mod, idx) => {
                                const isOverflow = idx >= vehicle.maxSlots;
                                return (
                                  <span
                                    key={mod}
                                    className="rounded-md border px-2 py-0.5 text-[11px] font-medium"
                                    style={
                                      isOverflow
                                        ? {
                                            color: 'var(--kc-status-danger)',
                                            backgroundColor: 'var(--kc-status-danger-bg)',
                                            borderColor: 'var(--kc-status-danger-border)',
                                          }
                                        : {
                                            color: 'var(--kc-text-secondary)',
                                            backgroundColor: 'var(--kc-accent-blue-soft)',
                                            borderColor: 'var(--kc-accent-blue-border)',
                                          }
                                    }
                                  >
                                    {mod}
                                  </span>
                                );
                              })}
                            </div>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </motion.div>
                </div>
              </motion.div>
            )}

            {/* TAB 4: SELF-HOSTED API (v2) */}
            {activeTab === 'api' && (
              <motion.div
                key="api"
                id="panel-api"
                role="tabpanel"
                aria-labelledby="tab-api"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="grid grid-cols-1 gap-6 lg:grid-cols-12"
              >
                <div className="flex flex-col justify-between gap-4 lg:col-span-6">
                  <div>
                    <div
                      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium mb-3"
                      style={{
                        color: 'var(--kc-status-info)',
                        backgroundColor: 'var(--kc-status-info-bg)',
                        borderColor: 'var(--kc-status-info-border)',
                      }}
                    >
                      Geplant für v2 · CADKit Node
                    </div>
                    <h3 className="text-[17px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                      Lokales Einsatz-Log via Open-Source-Docker
                    </h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-[var(--kc-text-secondary)]">
                      Für Spieler, die eine langfristige Einsatz-Statistik und eigene
                      Auswertungen führen möchten, entsteht mit{' '}
                      <strong className="font-medium text-[var(--kc-text-primary)]">
                        CADKit Node
                      </strong>{' '}
                      ein reines Self-Hosting-Container-Image. Es arbeitet strikt
                      Read-Only mit deinem persönlichen API-Token — ausschließlich auf
                      deiner eigenen Hardware.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="kc-tile p-3.5">
                      <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--kc-text-primary)]">
                        <Lock className="h-4 w-4 text-[var(--kc-status-ok)]" strokeWidth={1.5} />
                        <span>Token bleibt lokal</span>
                      </div>
                      <p className="mt-1 text-[12px] text-[var(--kc-text-muted)]">
                        Keine Übermittlung an CADKit-Server oder Drittanbieter.
                      </p>
                    </div>
                    <div className="kc-tile p-3.5">
                      <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--kc-text-primary)]">
                        <Terminal className="h-4 w-4 text-[var(--kc-accent-blue)]" strokeWidth={1.5} />
                        <span>Strikt Read-Only</span>
                      </div>
                      <p className="mt-1 text-[12px] text-[var(--kc-text-muted)]">
                        Kein automatisches Alarmieren, kein Eingriff ins Spiel.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="kc-tile overflow-hidden h-full flex flex-col">
                    <div className="flex items-center justify-between border-b border-[var(--kc-border-subtle)] px-4 py-2.5">
                      <span className="font-mono-tabular text-[12px] font-medium text-[var(--kc-text-secondary)]">
                        docker-compose.yml (Vorschau)
                      </span>
                      <span className="text-[11px] text-[var(--kc-text-muted)]">
                        MIT-Lizenz · lokal
                      </span>
                    </div>
                    <pre className="flex-1 overflow-x-auto p-4 font-mono-tabular text-[12px] leading-relaxed text-[var(--kc-text-secondary)]">
{`services:
  cadkit-node:
    image: ghcr.io/nbi-dev/cadkit-node:v2
    restart: unless-stopped
    ports:
      - "127.0.0.1:4120:4120"
    environment:
      - CADKIT_MODE=read-only
      - CADKIT_API_TOKEN=\${LOCAL_TOKEN}
      - CADKIT_TELEMETRY=disabled
    volumes:
      - ./data:/var/lib/cadkit`}
                    </pre>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
