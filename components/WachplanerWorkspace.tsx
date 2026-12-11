'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Compass,
  MapPin,
  Search,
  Sparkles,
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  RotateCcw,
  Truck,
  Building2,
  Copy,
  CheckCircle2,
  Crosshair,
  Layers,
  Shield,
  Flame,
  HeartPulse,
  SlidersHorizontal,
} from 'lucide-react';
import { TransitionLink } from '@/components/AppTransitionProvider';
import {
  WachplanerMap,
  type WachplanerViewportCommand,
} from '@/components/WachplanerMap';
import { POLYGON_STAGES } from '@/lib/kitcad-math';
import type { GeocodeResult } from '@/lib/gis-math';
import {
  DEFAULT_PLANNER_CENTER,
  DEFAULT_PLANNER_CITY,
  FLEET_STATION_KINDS,
  GAME_PHASES,
  MAP_STATION_KIND_BY_ID,
  MAP_STATION_KINDS,
  PLANNER_ORG_META,
  TACTICAL_FOCUSES,
  type FleetStationKind,
  type GamePhase,
  type MapStationKind,
  type PlannerOrg,
  type TacticalFocus,
} from '@/data/plannerData';
import {
  buildStationFleetRecommendation,
  computeCoverageMetrics,
  findOptimalNextStation,
  formatFleetRecommendationText,
  getAllowedVehiclesForStationKind,
  type OptimalLocationSuggestion,
  type PlannedStation,
} from '@/lib/stationPlanner';
import { HoldToDeleteButton } from '@/components/HoldToDeleteButton';
import { cn } from '@/lib/utils';

const STORAGE_KEY = 'cadkit-wachplaner:v1';
const QUICK_SLOT_PRESETS = [2, 4, 6, 8, 10] as const;

type PlannerTab = 'coverage' | 'fleet';

interface StoredWachplanerState {
  cityLabel: string;
  dispatchCenter: [number, number];
  stage: number;
  stations: PlannedStation[];
  fleetStationKind: FleetStationKind;
  slotCount: number;
  phase: GamePhase;
  focus: TacticalFocus;
  manualOverrides: Record<number, string>;
}

function formatPercentDE(val: number): string {
  return `${val.toFixed(1).replace('.', ',')}\u00A0%`;
}

function formatEurDE(val: number): string {
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(val);
}

export function WachplanerWorkspace() {
  const [activeTab, setActiveTab] = useState<PlannerTab>('coverage');

  // Tab 1 State: Map & Coverage
  const [cityLabel, setCityLabel] = useState<string>(DEFAULT_PLANNER_CITY);
  const [dispatchCenter, setDispatchCenter] = useState<[number, number]>(
    DEFAULT_PLANNER_CENTER
  );
  const [stage, setStage] = useState<number>(2); // S2 = 10 km default
  const [stations, setStations] = useState<PlannedStation[]>([]);
  const [clickMode, setClickMode] = useState<'place_station' | 'set_center'>(
    'place_station'
  );
  const [activePlaceKind, setActivePlaceKind] = useState<MapStationKind>('bf');
  const [orgFilter, setOrgFilter] = useState<'all' | PlannerOrg>('all');
  const [selectedStationId, setSelectedStationId] = useState<string | null>(
    null
  );
  const [editingStationId, setEditingStationId] = useState<string | null>(null);
  const [editingNameDraft, setEditingNameDraft] = useState<string>('');

  // Optimal Gap-Finder State
  const [targetOptimizeOrg, setTargetOptimizeOrg] = useState<PlannerOrg>('fw');
  const [suggestion, setSuggestion] =
    useState<OptimalLocationSuggestion | null>(null);

  // Nominatim Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [viewportCommand, setViewportCommand] =
    useState<WachplanerViewportCommand | null>(null);

  // Tab 2 State: Fleet Recommendation per Station
  const [linkedStationName, setLinkedStationName] = useState<string | null>(
    null
  );
  const [fleetStationKind, setFleetStationKind] =
    useState<FleetStationKind>('bf');
  const [slotCount, setSlotCount] = useState<number>(4);
  const [phase, setPhase] = useState<GamePhase>('start');
  const [focus, setFocus] = useState<TacticalFocus>('balanced');
  const [manualOverrides, setManualOverrides] = useState<
    Record<number, string>
  >({});
  const [copiedPlan, setCopiedPlan] = useState(false);

  // Persistence hydration flag & monotonic ID sequence
  const hasHydratedRef = useRef(false);
  const seqRef = useRef(1);
  const nextSeq = () => {
    seqRef.current += 1;
    return seqRef.current;
  };
  const [storageSavedNotice, setStorageSavedNotice] = useState<string | null>(
    null
  );

  // Hydrate saved plan cleanly after initial mount (no SSR mismatch) and on external backup sync
  useEffect(() => {
    const loadFromStorage = () => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<StoredWachplanerState>;
          if (
            Array.isArray(parsed.dispatchCenter) &&
            parsed.dispatchCenter.length === 2 &&
            typeof parsed.dispatchCenter[0] === 'number' &&
            typeof parsed.dispatchCenter[1] === 'number'
          ) {
            const centerTuple: [number, number] = [
              parsed.dispatchCenter[0],
              parsed.dispatchCenter[1],
            ];
            setDispatchCenter(centerTuple);
            const safeStage =
              typeof parsed.stage === 'number' &&
              parsed.stage >= 1 &&
              parsed.stage <= 7
                ? parsed.stage
                : 2;
            setStage(safeStage);
            const stageSpec =
              POLYGON_STAGES.find((s) => s.stage === safeStage) ??
              POLYGON_STAGES[1];
            setViewportCommand({
              id: nextSeq(),
              center: centerTuple,
              fitRadiusKm: stageSpec.radiusKm,
            });
          }
          if (typeof parsed.cityLabel === 'string' && parsed.cityLabel.trim()) {
            setCityLabel(parsed.cityLabel.trim());
          }
          if (Array.isArray(parsed.stations)) {
            const validStations = parsed.stations.filter(
              (s): s is PlannedStation =>
                Boolean(
                  s &&
                    typeof s.id === 'string' &&
                    typeof s.name === 'string' &&
                    typeof s.lat === 'number' &&
                    typeof s.lon === 'number' &&
                    s.kind in MAP_STATION_KIND_BY_ID
                )
            );
            setStations(validStations);
          } else {
            setStations([]);
          }
          if (parsed.fleetStationKind) {
            setFleetStationKind(parsed.fleetStationKind);
          }
          if (typeof parsed.slotCount === 'number') {
            setSlotCount(Math.max(1, Math.min(20, Math.round(parsed.slotCount))));
          }
          if (parsed.phase) {
            setPhase(parsed.phase);
          }
          if (parsed.focus) {
            setFocus(parsed.focus);
          }
          if (parsed.manualOverrides && typeof parsed.manualOverrides === 'object') {
            setManualOverrides(parsed.manualOverrides);
          } else {
            setManualOverrides({});
          }
        } else if (hasHydratedRef.current) {
          // Storage was explicitly cleared externally: reset cleanly to defaults
          setCityLabel(DEFAULT_PLANNER_CITY);
          setDispatchCenter(DEFAULT_PLANNER_CENTER);
          setStage(2);
          setStations([]);
          setSelectedStationId(null);
          setSuggestion(null);
          setManualOverrides({});
        }
      } catch {
        // Ignore invalid localStorage data
      } finally {
        hasHydratedRef.current = true;
      }
    };

    const timer = window.setTimeout(loadFromStorage, 0);
    window.addEventListener('cadkit:data-updated', loadFromStorage);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('cadkit:data-updated', loadFromStorage);
    };
  }, []);

  // Auto-save plan to localStorage whenever core planning state changes
  useEffect(() => {
    if (!hasHydratedRef.current) return;
    try {
      const payload: StoredWachplanerState = {
        cityLabel,
        dispatchCenter,
        stage,
        stations,
        fleetStationKind,
        slotCount,
        phase,
        focus,
        manualOverrides,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    cityLabel,
    dispatchCenter,
    stage,
    stations,
    fleetStationKind,
    slotCount,
    phase,
    focus,
    manualOverrides,
  ]);

  const currentStageSpec =
    POLYGON_STAGES.find((s) => s.stage === stage) ?? POLYGON_STAGES[1];

  // Coverage KPI computation (Tab 1)
  const coverage = useMemo(
    () =>
      computeCoverageMetrics(
        dispatchCenter,
        currentStageSpec.radiusKm,
        stations,
        22
      ),
    [dispatchCenter, currentStageSpec.radiusKm, stations]
  );

  const stationCountByOrg = useMemo(() => {
    const counts: Record<PlannerOrg, number> = { fw: 0, rd: 0, pol: 0 };
    for (const st of stations) {
      counts[MAP_STATION_KIND_BY_ID[st.kind].org] += 1;
    }
    return counts;
  }, [stations]);

  // Fleet recommendation computation (Tab 2)
  const fleetRecommendation = useMemo(
    () =>
      buildStationFleetRecommendation({
        stationKind: fleetStationKind,
        slotCount,
        phase,
        focus,
        manualOverrides,
      }),
    [fleetStationKind, slotCount, phase, focus, manualOverrides]
  );

  const allowedVehiclesForTab2 = useMemo(
    () => getAllowedVehiclesForStationKind(fleetStationKind),
    [fleetStationKind]
  );

  // Handlers: Tab 1
  const handleStageChange = (nextStage: number) => {
    setStage(nextStage);
    setSuggestion(null);
    const nextSpec =
      POLYGON_STAGES.find((s) => s.stage === nextStage) ?? POLYGON_STAGES[1];
    setViewportCommand({
      id: nextSeq(),
      center: dispatchCenter,
      fitRadiusKm: nextSpec.radiusKm,
    });
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchError('Bitte mindestens 2 Zeichen für die Ortssuche eingeben.');
      return;
    }
    setSearchError(null);
    setIsSearching(true);
    try {
      const res = await fetch(
        `/api/map/geocode?q=${encodeURIComponent(q)}`,
        { method: 'GET' }
      );
      const data = (await res.json()) as {
        results?: GeocodeResult[];
        error?: string;
      };
      if (!res.ok) {
        setSearchError(data.error ?? 'Ortssuche momentan nicht verfügbar.');
        setSearchResults([]);
      } else {
        const list = Array.isArray(data.results) ? data.results : [];
        setSearchResults(list);
        if (list.length === 0) {
          setSearchError('Kein passender Ort gefunden.');
        }
      }
    } catch {
      setSearchError('Verbindung zur Ortssuche fehlgeschlagen.');
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectGeocodeResult = (item: GeocodeResult) => {
    const nextCenter: [number, number] = [item.lat, item.lon];
    setDispatchCenter(nextCenter);
    setCityLabel(item.shortName);
    setSearchResults([]);
    setSearchQuery(item.shortName);
    setSuggestion(null);
    setViewportCommand({
      id: nextSeq(),
      center: nextCenter,
      fitRadiusKm: currentStageSpec.radiusKm,
    });
  };

  const handleMapClick = (lat: number, lon: number) => {
    if (clickMode === 'set_center') {
      const nextCenter: [number, number] = [lat, lon];
      setDispatchCenter(nextCenter);
      setSuggestion(null);
      return;
    }

    const kindSpec = MAP_STATION_KIND_BY_ID[activePlaceKind];
    const sameKindCount = stations.filter((s) => s.kind === activePlaceKind).length;
    const newStation: PlannedStation = {
      id: `st-${nextSeq()}`,
      name: `${kindSpec.label} ${sameKindCount + 1}`,
      kind: activePlaceKind,
      lat,
      lon,
    };

    setStations((prev) => [...prev, newStation]);
    setSelectedStationId(newStation.id);
    setSuggestion(null);
  };

  const handleComputeOptimalStation = () => {
    const preferredKind =
      MAP_STATION_KIND_BY_ID[activePlaceKind].org === targetOptimizeOrg
        ? activePlaceKind
        : undefined;

    const computed = findOptimalNextStation(
      dispatchCenter,
      currentStageSpec.radiusKm,
      stations,
      targetOptimizeOrg,
      preferredKind
    );

    setSuggestion(computed);
    setViewportCommand({
      id: nextSeq(),
      center: [computed.lat, computed.lon],
    });
  };

  const handleAdoptSuggestion = () => {
    if (!suggestion) return;
    const kindSpec = MAP_STATION_KIND_BY_ID[suggestion.recommendedKind];
    const sameKindCount = stations.filter(
      (s) => s.kind === suggestion.recommendedKind
    ).length;

    const adopted: PlannedStation = {
      id: `st-${nextSeq()}`,
      name: `${kindSpec.label} ${sameKindCount + 1}`,
      kind: suggestion.recommendedKind,
      lat: suggestion.lat,
      lon: suggestion.lon,
    };

    setStations((prev) => [...prev, adopted]);
    setSelectedStationId(adopted.id);
    setSuggestion(null);
  };

  const handleStartRename = (st: PlannedStation) => {
    setEditingStationId(st.id);
    setEditingNameDraft(st.name);
  };

  const handleCommitRename = (stationId: string) => {
    const clean = editingNameDraft.trim();
    if (clean.length > 0) {
      setStations((prev) =>
        prev.map((s) => (s.id === stationId ? { ...s, name: clean } : s))
      );
    }
    setEditingStationId(null);
    setEditingNameDraft('');
  };

  const handleDeleteStation = (stationId: string) => {
    setStations((prev) => prev.filter((s) => s.id !== stationId));
    if (selectedStationId === stationId) {
      setSelectedStationId(null);
    }
    setSuggestion(null);
  };

  const handleOpenStationInFleetTab = (st: PlannedStation) => {
    const spec = MAP_STATION_KIND_BY_ID[st.kind];
    setFleetStationKind(spec.defaultFleetKind);
    setLinkedStationName(st.name);
    setManualOverrides({});
    setActiveTab('fleet');
  };

  const handleResetPlan = () => {
    setStations([]);
    setSelectedStationId(null);
    setSuggestion(null);
    setEditingStationId(null);
    setDispatchCenter(DEFAULT_PLANNER_CENTER);
    setCityLabel(DEFAULT_PLANNER_CITY);
    setStage(2);
    setOrgFilter('all');
    setSearchQuery('');
    setSearchResults([]);
    setLinkedStationName(null);
    setManualOverrides({});
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setViewportCommand({
      id: nextSeq(),
      center: DEFAULT_PLANNER_CENTER,
      fitRadiusKm: 10,
    });
    setStorageSavedNotice('Plan wurde vollständig zurückgesetzt.');
    window.setTimeout(() => setStorageSavedNotice(null), 2500);
  };

  // Handlers: Tab 2
  const handleChangeFleetStationKind = (nextKind: FleetStationKind) => {
    setFleetStationKind(nextKind);
    setManualOverrides({});
  };

  const handleManualSlotOverride = (slotIndex: number, vehicleId: string) => {
    setManualOverrides((prev) => ({
      ...prev,
      [slotIndex]: vehicleId,
    }));
  };

  const handleCopyFleetPlan = async () => {
    const text = formatFleetRecommendationText(
      fleetRecommendation,
      linkedStationName ?? undefined
    );
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      }
    } catch {
      // fallback silent
    }
    setCopiedPlan(true);
    window.setTimeout(() => setCopiedPlan(false), 1800);
  };

  const hasCustomOverrides = Object.keys(manualOverrides).length > 0;

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8 sm:py-10 space-y-6">
      {/* Top Header + 2-Tab Segmented Switcher */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <TransitionLink
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-border-panel)] bg-[var(--kc-surface-glass)] px-3 py-1 text-[12px] font-medium text-[var(--kc-text-secondary)] transition-colors hover:border-[var(--kc-border-strong)] hover:text-[var(--kc-text-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>Übersicht</span>
            </TransitionLink>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-2.5 py-1 text-[11px] font-medium tracking-[0.04em] text-[var(--kc-text-secondary)]">
              <Compass className="h-3.5 w-3.5 text-[#06B6D4]" strokeWidth={1.7} />
              <span>Minitool · Standort- &amp; Fahrzeugplaner</span>
            </span>
          </div>

          <div>
            <h1 className="text-[26px] sm:text-[32px] font-semibold tracking-[-0.025em] text-[var(--kc-text-primary)] leading-tight">
              CADKit Wachplaner
            </h1>
            <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-[var(--kc-text-secondary)]">
              Standort- &amp; Fahrzeugplaner für optimales Gameplay: Finde
              Abdeckungslücken im Einsatzgebiet und stelle passende
              Fahrzeugkonzepte pro Wache zusammen.
            </p>
          </div>
        </div>

        {/* 2-Tab Navigation */}
        <div
          role="tablist"
          aria-label="Wachplaner Bereiche"
          className="inline-grid grid-cols-2 gap-1 rounded-2xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-segmented)] p-1 self-start lg:self-end w-full sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'coverage'}
            data-testid="tab-coverage"
            onClick={() => setActiveTab('coverage')}
            className={cn(
              'min-w-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl px-2 sm:px-4 py-2.5 text-[11.5px] sm:text-[13px] font-semibold transition-all cursor-pointer whitespace-nowrap',
              activeTab === 'coverage'
                ? 'bg-[var(--kc-tab-active-bg)] text-[var(--kc-tab-active-text)] shadow-xs'
                : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
            )}
          >
            <MapPin className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" strokeWidth={1.75} />
            <span className="truncate">Standorte &amp; Abdeckung</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'fleet'}
            data-testid="tab-fleet"
            onClick={() => setActiveTab('fleet')}
            className={cn(
              'min-w-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl px-2 sm:px-4 py-2.5 text-[11.5px] sm:text-[13px] font-semibold transition-all cursor-pointer whitespace-nowrap',
              activeTab === 'fleet'
                ? 'bg-[var(--kc-tab-active-bg)] text-[var(--kc-tab-active-text)] shadow-xs'
                : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
            )}
          >
            <Truck className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" strokeWidth={1.75} />
            <span className="truncate">Fahrzeug-Empfehlung</span>
          </button>
        </div>
      </div>

      {/* ====================================================================
          TAB 1: STANDORTE & ABDECKUNG (INTERAKTIVE KARTE)
         ==================================================================== */}
      {activeTab === 'coverage' && (
        <motion.div
          key="tab-coverage-panel"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16 }}
          className="space-y-5"
        >
          {/* 1.4 KPI Bar */}
          <section
            aria-label="Abdeckungs-Kennzahlen"
            className="grid grid-cols-2 gap-3.5 lg:grid-cols-4"
          >
            {/* FW */}
            <div className="kc-panel p-4 sm:p-5">
              <div className="flex items-center justify-between text-[11.5px] font-medium text-[var(--kc-text-muted)]">
                <span>Abdeckung Feuerwehr</span>
                <Flame className="h-4 w-4 text-[#EF4444]" strokeWidth={1.7} />
              </div>
              <div
                data-testid="kpi-cov-fw"
                className="mt-2 font-mono-tabular text-[24px] sm:text-[28px] font-semibold tracking-tight text-[var(--kc-text-primary)]"
              >
                {formatPercentDE(coverage.byOrg.fw)}
              </div>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--kc-surface-tile)]">
                <div
                  className="h-full rounded-full bg-[#DC2626] transition-all duration-300"
                  style={{ width: `${Math.min(100, coverage.byOrg.fw)}%` }}
                />
              </div>
            </div>

            {/* RD */}
            <div className="kc-panel p-4 sm:p-5">
              <div className="flex items-center justify-between text-[11.5px] font-medium text-[var(--kc-text-muted)]">
                <span>Abdeckung Rettungsdienst</span>
                <HeartPulse
                  className="h-4 w-4 text-[#F59E0B]"
                  strokeWidth={1.7}
                />
              </div>
              <div
                data-testid="kpi-cov-rd"
                className="mt-2 font-mono-tabular text-[24px] sm:text-[28px] font-semibold tracking-tight text-[var(--kc-text-primary)]"
              >
                {formatPercentDE(coverage.byOrg.rd)}
              </div>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--kc-surface-tile)]">
                <div
                  className="h-full rounded-full bg-[#F59E0B] transition-all duration-300"
                  style={{ width: `${Math.min(100, coverage.byOrg.rd)}%` }}
                />
              </div>
            </div>

            {/* POL */}
            <div className="kc-panel p-4 sm:p-5">
              <div className="flex items-center justify-between text-[11.5px] font-medium text-[var(--kc-text-muted)]">
                <span>Abdeckung Polizei</span>
                <Shield className="h-4 w-4 text-[#3B82F6]" strokeWidth={1.7} />
              </div>
              <div
                data-testid="kpi-cov-pol"
                className="mt-2 font-mono-tabular text-[24px] sm:text-[28px] font-semibold tracking-tight text-[var(--kc-text-primary)]"
              >
                {formatPercentDE(coverage.byOrg.pol)}
              </div>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--kc-surface-tile)]">
                <div
                  className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
                  style={{ width: `${Math.min(100, coverage.byOrg.pol)}%` }}
                />
              </div>
            </div>

            {/* Total Stations */}
            <div className="kc-panel p-4 sm:p-5">
              <div className="flex items-center justify-between text-[11.5px] font-medium text-[var(--kc-text-muted)]">
                <span>Gesetzte Wachen</span>
                <Building2
                  className="h-4 w-4 text-[#10B981]"
                  strokeWidth={1.7}
                />
              </div>
              <div
                data-testid="kpi-total-stations"
                className="mt-2 font-mono-tabular text-[24px] sm:text-[28px] font-semibold tracking-tight text-[var(--kc-text-primary)]"
              >
                {stations.length}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono-tabular text-[11.5px] text-[var(--kc-text-secondary)]">
                <span>FW {stationCountByOrg.fw}</span>
                <span>·</span>
                <span>RD {stationCountByOrg.rd}</span>
                <span>·</span>
                <span>POL {stationCountByOrg.pol}</span>
              </div>
            </div>
          </section>

          {/* 1.1 Map Top Controls: City Search, Stage S1-S7, Click Mode */}
          <section className="kc-panel p-4 flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
            {/* Nominatim City Search */}
            <div className="relative flex-1 max-w-md">
              <form
                onSubmit={handleSearchSubmit}
                className="flex items-center gap-2"
              >
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--kc-text-muted)]"
                    strokeWidth={1.65}
                  />
                  <label htmlFor="wachplaner-city-search" className="sr-only">
                    Ort oder Region suchen
                  </label>
                  <input
                    id="wachplaner-city-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (searchError) setSearchError(null);
                    }}
                    placeholder={`Spielgebiet suchen (aktuell: ${cityLabel}) ...`}
                    className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] py-2 pl-9 pr-3 text-[13px] text-[var(--kc-text-primary)] placeholder:text-[var(--kc-text-muted)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSearching}
                  className="shrink-0 rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-tile)] px-3.5 py-2 text-[12.5px] font-medium text-[var(--kc-text-primary)] transition-colors hover:bg-[var(--kc-surface-tile-hover)] cursor-pointer disabled:opacity-60"
                >
                  {isSearching ? 'Suche ...' : 'Springen'}
                </button>
              </form>

              {searchError && (
                <p className="mt-1.5 text-[12px] text-[#EF4444]">
                  {searchError}
                </p>
              )}

              {searchResults.length > 0 && (
                <div
                  role="listbox"
                  aria-label="Suchergebnisse"
                  className="absolute left-0 right-0 top-[calc(100%+6px)] z-[500] max-h-60 overflow-y-auto rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-bg-elevated)] p-1.5 shadow-xl"
                >
                  {searchResults.map((item) => (
                    <button
                      key={item.placeId}
                      type="button"
                      onClick={() => handleSelectGeocodeResult(item)}
                      className="flex w-full flex-col items-start rounded-lg px-3 py-2 text-left transition-colors hover:bg-[var(--kc-surface-tile)] cursor-pointer"
                    >
                      <span className="text-[13px] font-medium text-[var(--kc-text-primary)]">
                        {item.shortName}
                      </span>
                      <span className="text-[11px] text-[var(--kc-text-muted)] line-clamp-1">
                        {item.displayName}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Stage Selector + Click Mode Toggle */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="wachplaner-stage-select"
                  className="text-[12px] font-medium text-[var(--kc-text-secondary)] whitespace-nowrap"
                >
                  Leitstelle:
                </label>
                <select
                  id="wachplaner-stage-select"
                  value={stage}
                  onChange={(e) => handleStageChange(Number(e.target.value))}
                  className="rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3 py-2 font-mono-tabular text-[12.5px] font-medium text-[var(--kc-text-primary)] focus:border-[var(--kc-accent-blue)] focus:outline-none cursor-pointer"
                >
                  {POLYGON_STAGES.map((spec) => (
                    <option key={spec.stage} value={spec.stage}>
                      S{spec.stage} ({spec.radiusKm} km Radius)
                    </option>
                  ))}
                </select>
              </div>

              <div
                role="group"
                aria-label="Karten-Klickmodus"
                className="inline-flex rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-segmented)] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => setClickMode('place_station')}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap',
                    clickMode === 'place_station'
                      ? 'bg-[var(--kc-tab-active-bg)] text-[var(--kc-tab-active-text)] shadow-xs'
                      : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                  )}
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
                  <span>Wache setzen</span>
                </button>
                <button
                  type="button"
                  onClick={() => setClickMode('set_center')}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap',
                    clickMode === 'set_center'
                      ? 'bg-[var(--kc-tab-active-bg)] text-[var(--kc-tab-active-text)] shadow-xs'
                      : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                  )}
                >
                  <Crosshair className="h-3.5 w-3.5" strokeWidth={1.8} />
                  <span>Mittelpunkt</span>
                </button>
              </div>
            </div>
          </section>

          {/* Main Split: Map (8 cols) + Optimizer & Station List (4 cols) */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
            {/* Left/Main Map Column */}
            <div className="lg:col-span-8 space-y-3.5">
              {/* Filter & Station Type Picker Row */}
              <div className="kc-panel p-3.5 space-y-3">
                {/* Station Type to Place */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[var(--kc-text-muted)] mr-1">
                    Wachentyp:
                  </span>
                  {MAP_STATION_KINDS.map((kind) => {
                    const active =
                      clickMode === 'place_station' &&
                      activePlaceKind === kind.id;
                    return (
                      <button
                        key={kind.id}
                        type="button"
                        onClick={() => {
                          setActivePlaceKind(kind.id);
                          setClickMode('place_station');
                          setTargetOptimizeOrg(kind.org);
                        }}
                        className={cn(
                          'inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-[12px] font-medium transition-colors cursor-pointer',
                          active
                            ? 'border-[var(--kc-border-strong)] bg-[var(--kc-surface-tile-hover)] text-[var(--kc-text-primary)] shadow-xs'
                            : 'border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                        )}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: kind.colorHex }}
                        />
                        <span>{kind.label}</span>
                        <span className="font-mono-tabular text-[11px] text-[var(--kc-text-muted)]">
                          {kind.coverageRadiusKm.toFixed(1).replace('.', ',')} km
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Org Visibility Filter */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--kc-border-subtle)] pt-2.5">
                  <div
                    role="tablist"
                    aria-label="Karten-Filter nach Organisation"
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    <span className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[var(--kc-text-muted)] mr-1">
                      Ansicht:
                    </span>
                    {(
                      [
                        { id: 'all', label: 'Alle' },
                        { id: 'fw', label: 'Feuerwehr' },
                        { id: 'rd', label: 'Rettungsdienst' },
                        { id: 'pol', label: 'Polizei' },
                      ] as const
                    ).map((item) => {
                      const active = orgFilter === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => {
                            setOrgFilter(item.id);
                            if (item.id !== 'all') {
                              setTargetOptimizeOrg(item.id);
                            }
                          }}
                          className={cn(
                            'rounded-full px-3 py-1 text-[12px] font-medium transition-colors cursor-pointer',
                            active
                              ? 'bg-[var(--kc-accent-blue)] text-white'
                              : 'border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                          )}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>

                  <span className="text-[11.5px] text-[var(--kc-text-muted)]">
                    Tippe oder klicke auf die Karte, um Wachen zu setzen.
                  </span>
                </div>
              </div>

              {/* Interactive Leaflet Map */}
              <WachplanerMap
                dispatchCenter={dispatchCenter}
                stageRadiusKm={currentStageSpec.radiusKm}
                stations={stations}
                orgFilter={orgFilter}
                selectedStationId={selectedStationId}
                clickMode={clickMode}
                activePlaceKind={activePlaceKind}
                suggestion={suggestion}
                viewportCommand={viewportCommand}
                onMapClick={handleMapClick}
                onSelectStation={(id) => setSelectedStationId(id)}
              />
            </div>

            {/* Right Sidebar: Gap-Finder + Placed Stations */}
            <div className="lg:col-span-4 space-y-4">
              {/* 1.3 Optimal Gap-Finder Card */}
              <section className="kc-panel p-4 sm:p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.07em] text-[#10B981]">
                      <Sparkles className="h-3.5 w-3.5" strokeWidth={1.8} />
                      <span>Lücken-Finder</span>
                    </div>
                    <h2 className="mt-1 text-[15.5px] font-semibold text-[var(--kc-text-primary)]">
                      Automatische Standort-Empfehlung
                    </h2>
                  </div>
                </div>

                {/* Target Org Selection */}
                <div className="space-y-1.5">
                  <span className="block text-[12px] font-medium text-[var(--kc-text-secondary)]">
                    Ziel-Organisation analysieren
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['fw', 'rd', 'pol'] as const).map((orgId) => {
                      const meta = PLANNER_ORG_META[orgId];
                      const active = targetOptimizeOrg === orgId;
                      return (
                        <button
                          key={orgId}
                          type="button"
                          onClick={() => {
                            setTargetOptimizeOrg(orgId);
                            setSuggestion(null);
                          }}
                          className={cn(
                            'flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[12px] font-medium transition-colors cursor-pointer',
                            active
                              ? 'border-[var(--kc-accent-blue-border)] bg-[var(--kc-accent-blue-soft)] text-[var(--kc-text-primary)]'
                              : 'border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                          )}
                        >
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: meta.colorHex }}
                          />
                          <span className="truncate">{meta.short}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="calc-optimal-station-btn"
                  onClick={handleComputeOptimalStation}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--kc-accent-blue)] px-4 py-2.5 text-[13px] font-semibold text-white shadow-sm transition-all hover:brightness-110 active:scale-[0.99] cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" strokeWidth={1.8} />
                  <span>Nächsten optimalen Standort berechnen</span>
                </button>

                {/* Suggestion Result Card */}
                {suggestion && (
                  <div
                    data-testid="optimal-suggestion-card"
                    className="rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 p-3.5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#10B981]">
                          Empfohlener Standort (
                          {
                            MAP_STATION_KIND_BY_ID[suggestion.recommendedKind]
                              .label
                          }
                          )
                        </div>
                        <div className="mt-1 font-mono-tabular text-[14px] font-semibold text-[var(--kc-text-primary)]">
                          Abdeckung steigt von{' '}
                          {formatPercentDE(suggestion.currentCoveragePercent)}{' '}
                          auf{' '}
                          {formatPercentDE(suggestion.projectedCoveragePercent)}{' '}
                          <span className="text-[#10B981]">
                            (+{formatPercentDE(suggestion.gainPercent)})
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSuggestion(null)}
                        aria-label="Vorschlag verwerfen"
                        className="rounded-lg p-1 text-[var(--kc-text-muted)] hover:text-[var(--kc-text-primary)] cursor-pointer"
                      >
                        <X className="h-4 w-4" strokeWidth={1.8} />
                      </button>
                    </div>

                    <p className="text-[12.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                      {suggestion.rationale}
                    </p>

                    <button
                      type="button"
                      data-testid="adopt-suggestion-btn"
                      onClick={handleAdoptSuggestion}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#10B981] px-3.5 py-2 text-[12.5px] font-semibold text-white transition-all hover:brightness-110 cursor-pointer"
                    >
                      <Check className="h-4 w-4" strokeWidth={2.2} />
                      <span>Vorschlag als Wache übernehmen</span>
                    </button>
                  </div>
                )}
              </section>

              {/* Placed Stations List */}
              <section className="kc-panel overflow-hidden">
                <div className="flex items-center justify-between border-b border-[var(--kc-border-panel)] px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Building2
                      className="h-4 w-4 text-[var(--kc-accent-blue)]"
                      strokeWidth={1.7}
                    />
                    <h2 className="text-[14px] font-semibold text-[var(--kc-text-primary)]">
                      Gesetzte Wachen ({stations.length})
                    </h2>
                  </div>
                  <HoldToDeleteButton
                    data-testid="reset-plan-btn"
                    onConfirm={handleResetPlan}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--kc-text-secondary)] transition-colors hover:border-[#EF4444]/40 hover:text-[#EF4444] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" strokeWidth={1.8} />
                    <span>Plan zurücksetzen</span>
                  </HoldToDeleteButton>
                </div>

                {storageSavedNotice && (
                  <div className="border-b border-[var(--kc-border-subtle)] bg-[var(--kc-surface-card)] px-4 py-2 text-[12px] text-[#10B981]">
                    {storageSavedNotice}
                  </div>
                )}

                {stations.length > 0 ? (
                  <ul className="divide-y divide-[var(--kc-border-subtle)] max-h-[340px] overflow-y-auto">
                    {stations.map((st) => {
                      const spec = MAP_STATION_KIND_BY_ID[st.kind];
                      const isSelected = st.id === selectedStationId;
                      const isEditing = st.id === editingStationId;

                      return (
                        <li
                          key={st.id}
                          className={cn(
                            'p-3.5 transition-colors space-y-2.5',
                            isSelected
                              ? 'bg-[var(--kc-accent-blue-soft)]'
                              : 'hover:bg-[var(--kc-surface-card)]/70'
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 flex-1 items-start gap-2.5">
                              <span
                                className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: spec.colorHex }}
                              />
                              <div className="min-w-0 flex-1">
                                {isEditing ? (
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="text"
                                      value={editingNameDraft}
                                      onChange={(e) =>
                                        setEditingNameDraft(e.target.value)
                                      }
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          handleCommitRename(st.id);
                                        } else if (e.key === 'Escape') {
                                          setEditingStationId(null);
                                        }
                                      }}
                                      aria-label="Wachennamen bearbeiten"
                                      className="w-full rounded-lg border border-[var(--kc-accent-blue)] bg-[var(--kc-surface-input)] px-2 py-1 text-[12.5px] text-[var(--kc-text-primary)] focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleCommitRename(st.id)}
                                      aria-label="Namen speichern"
                                      className="rounded-lg bg-[#10B981] p-1 text-white cursor-pointer"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedStationId(st.id);
                                      setViewportCommand({
                                        id: nextSeq(),
                                        center: [st.lat, st.lon],
                                      });
                                    }}
                                    className="block w-full truncate text-left text-[13.5px] font-semibold text-[var(--kc-text-primary)] cursor-pointer hover:underline"
                                  >
                                    {st.name}
                                  </button>
                                )}

                                <div className="mt-0.5 text-[11.5px] text-[var(--kc-text-muted)]">
                                  {spec.label} · Radius{' '}
                                  <span className="font-mono-tabular">
                                    {spec.coverageRadiusKm
                                      .toFixed(1)
                                      .replace('.', ',')}{' '}
                                    km
                                  </span>
                                </div>
                              </div>
                            </div>

                            {!isEditing && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleStartRename(st)}
                                  aria-label={`${st.name} umbenennen`}
                                  title="Umbenennen"
                                  className="rounded-lg p-1.5 text-[var(--kc-text-muted)] transition-colors hover:bg-[var(--kc-surface-tile)] hover:text-[var(--kc-text-primary)] cursor-pointer"
                                >
                                  <Pencil className="h-3.5 w-3.5" strokeWidth={1.7} />
                                </button>
                                <HoldToDeleteButton
                                  iconOnly
                                  onConfirm={() => handleDeleteStation(st.id)}
                                  aria-label={`${st.name} löschen`}
                                  title="Wache löschen (2 Sekunden halten)"
                                  className="rounded-lg p-1.5 text-[var(--kc-text-muted)] transition-colors hover:bg-[#DC2626]/15 hover:text-[#EF4444] cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} />
                                </HoldToDeleteButton>
                              </div>
                            )}
                          </div>

                          <div className="pl-5">
                            <button
                              type="button"
                              onClick={() => handleOpenStationInFleetTab(st)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--kc-text-primary)] transition-colors hover:border-[var(--kc-accent-blue-border)] hover:bg-[var(--kc-accent-blue-soft)] cursor-pointer"
                            >
                              <Truck className="h-3.5 w-3.5 text-[var(--kc-accent-blue)]" strokeWidth={1.7} />
                              <span>Fahrzeuge planen</span>
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="px-4 py-7 text-center space-y-1.5">
                    <p className="text-[13px] font-medium text-[var(--kc-text-primary)]">
                      Noch keine Wachen gesetzt
                    </p>
                    <p className="text-[12px] leading-relaxed text-[var(--kc-text-secondary)]">
                      Klicke direkt auf die Karte oder nutze oben den
                      Lücken-Finder für deinen ersten Standort.
                    </p>
                  </div>
                )}

                <div className="border-t border-[var(--kc-border-subtle)] bg-[var(--kc-surface-card)] px-4 py-2 text-[11px] text-[var(--kc-text-muted)]">
                  Änderungen werden automatisch lokal im Browser gespeichert.
                </div>
              </section>
            </div>
          </div>
        </motion.div>
      )}

      {/* ====================================================================
          TAB 2: FAHRZEUG-EMPFEHLUNG PRO WACHE
         ==================================================================== */}
      {activeTab === 'fleet' && (
        <motion.div
          key="tab-fleet-panel"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16 }}
          className="space-y-5"
        >
          {linkedStationName && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--kc-accent-blue-border)] bg-[var(--kc-accent-blue-soft)] px-4 py-3 text-[13px]">
              <div className="flex items-center gap-2 text-[var(--kc-text-primary)]">
                <MapPin className="h-4 w-4 text-[var(--kc-accent-blue)]" strokeWidth={1.8} />
                <span>
                  Fahrzeugplanung für Kartenstandort:{' '}
                  <strong className="font-semibold">{linkedStationName}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLinkedStationName(null)}
                className="text-[12px] font-medium text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)] cursor-pointer"
              >
                Verknüpfung lösen
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
            {/* 2.1 Konfigurations-Leiste (Left on Desktop, Top on Mobile) */}
            <section className="lg:col-span-4 kc-panel p-5 space-y-5">
              <div className="flex items-center gap-2">
                <SlidersHorizontal
                  className="h-4 w-4 text-[var(--kc-accent-blue)]"
                  strokeWidth={1.8}
                />
                <h2 className="text-[15.5px] font-semibold text-[var(--kc-text-primary)]">
                  Wachen-Konfiguration
                </h2>
              </div>

              {/* Station Kind Selection */}
              <div className="space-y-2">
                <span className="block text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--kc-text-muted)]">
                  Wachentyp
                </span>
                <div className="space-y-2">
                  {FLEET_STATION_KINDS.map((kind) => {
                    const active = fleetStationKind === kind.id;
                    return (
                      <button
                        key={kind.id}
                        type="button"
                        onClick={() => handleChangeFleetStationKind(kind.id)}
                        className={cn(
                          'flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer',
                          active
                            ? 'border-[var(--kc-accent-blue-border)] bg-[var(--kc-accent-blue-soft)]'
                            : 'border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] hover:border-[var(--kc-border-strong)]'
                        )}
                      >
                        <span
                          className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: kind.accentHex }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] font-semibold text-[var(--kc-text-primary)]">
                            {kind.label}
                          </div>
                          <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--kc-text-secondary)]">
                            {kind.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Slot Count Input + Quick Buttons */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="fleet-slot-count"
                    className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--kc-text-muted)]"
                  >
                    Verfügbare Stellplätze
                  </label>
                  <span className="font-mono-tabular text-[12px] font-semibold text-[var(--kc-text-primary)]">
                    {slotCount} Plätze
                  </span>
                </div>

                <input
                  id="fleet-slot-count"
                  type="number"
                  min={1}
                  max={20}
                  value={slotCount}
                  onChange={(e) => {
                    const parsed = Number.parseInt(e.target.value, 10);
                    if (Number.isFinite(parsed)) {
                      setSlotCount(Math.max(1, Math.min(20, parsed)));
                    }
                  }}
                  className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-input)] px-3.5 py-2 font-mono-tabular text-[14px] font-semibold text-[var(--kc-text-primary)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
                />

                <div className="grid grid-cols-5 gap-1.5">
                  {QUICK_SLOT_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setSlotCount(preset)}
                      className={cn(
                        'rounded-lg border py-1.5 font-mono-tabular text-[12.5px] font-semibold transition-colors cursor-pointer',
                        slotCount === preset
                          ? 'border-[var(--kc-accent-blue)] bg-[var(--kc-accent-blue)] text-white'
                          : 'border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                      )}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Game Phase */}
              <div className="space-y-2">
                <span className="block text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--kc-text-muted)]">
                  Spielphase
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {GAME_PHASES.map((item) => {
                    const active = phase === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setPhase(item.id);
                          setManualOverrides({});
                        }}
                        className={cn(
                          'rounded-xl border px-2 py-2 text-[12px] font-medium transition-colors cursor-pointer text-center',
                          active
                            ? 'border-[var(--kc-accent-blue-border)] bg-[var(--kc-accent-blue-soft)] text-[var(--kc-text-primary)] font-semibold'
                            : 'border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                        )}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11.5px] leading-snug text-[var(--kc-text-muted)]">
                  {GAME_PHASES.find((p) => p.id === phase)?.description}
                </p>
              </div>

              {/* Tactical Focus */}
              <div className="space-y-2">
                <span className="block text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--kc-text-muted)]">
                  Schwerpunkt
                </span>
                <div className="flex flex-col gap-1.5">
                  {TACTICAL_FOCUSES.map((item) => {
                    const active = focus === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setFocus(item.id);
                          setManualOverrides({});
                        }}
                        className={cn(
                          'rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer',
                          active
                            ? 'border-[var(--kc-accent-blue-border)] bg-[var(--kc-accent-blue-soft)]'
                            : 'border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] hover:border-[var(--kc-border-strong)]'
                        )}
                      >
                        <div className="text-[12.5px] font-semibold text-[var(--kc-text-primary)]">
                          {item.label}
                        </div>
                        <div className="text-[11.5px] text-[var(--kc-text-secondary)]">
                          {item.description}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 2.2 Intelligente Stellplatz-Belegung (Right on Desktop, Below on Mobile) */}
            <div className="lg:col-span-8 space-y-4">
              {/* Summed KPI Cards */}
              <section
                aria-label="Flotten-Kennzahlen"
                className="grid grid-cols-1 gap-3.5 sm:grid-cols-3"
              >
                <div className="kc-panel p-4">
                  <div className="text-[11.5px] font-medium text-[var(--kc-text-muted)]">
                    Belegte Stellplätze
                  </div>
                  <div
                    data-testid="fleet-kpi-slots"
                    className="mt-1.5 font-mono-tabular text-[24px] font-semibold text-[var(--kc-text-primary)]"
                  >
                    {fleetRecommendation.slots.length} / {slotCount}
                  </div>
                </div>

                <div className="kc-panel p-4">
                  <div className="text-[11.5px] font-medium text-[var(--kc-text-muted)]">
                    Geschätzte Kaufkosten
                  </div>
                  <div
                    data-testid="fleet-kpi-purchase"
                    className="mt-1.5 font-mono-tabular text-[24px] font-semibold text-[var(--kc-text-primary)]"
                  >
                    {formatEurDE(fleetRecommendation.totalPurchaseCostEur)}
                  </div>
                </div>

                <div className="kc-panel p-4">
                  <div className="text-[11.5px] font-medium text-[var(--kc-text-muted)]">
                    Geschätzter Tagesunterhalt
                  </div>
                  <div
                    data-testid="fleet-kpi-upkeep"
                    className="mt-1.5 font-mono-tabular text-[24px] font-semibold text-[var(--kc-text-primary)]"
                  >
                    {formatEurDE(fleetRecommendation.totalDailyUpkeepEur)}/Tag
                  </div>
                </div>
              </section>

              {/* Covered Capabilities Strip */}
              <section className="kc-panel p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--kc-text-muted)]">
                    <Layers className="h-3.5 w-3.5 text-[#10B981]" strokeWidth={1.8} />
                    <span>Abgedeckte Aufgabenbereiche</span>
                  </div>
                  {hasCustomOverrides && (
                    <HoldToDeleteButton
                      onConfirm={() => setManualOverrides({})}
                      className="inline-flex items-center rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-2.5 py-1 text-[12px] font-medium text-[var(--kc-accent-blue)] transition-colors hover:border-[#EF4444]/40 hover:text-[#EF4444] cursor-pointer"
                    >
                      Auf Standard-Empfehlung zurücksetzen
                    </HoldToDeleteButton>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {fleetRecommendation.capabilities.map((cap) => (
                    <span
                      key={cap}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-1 text-[12px] font-medium text-[#10B981]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                      <span>{cap}</span>
                    </span>
                  ))}
                </div>
              </section>

              {/* Recommended Slot Cards */}
              <section
                aria-label="Empfohlene Stellplatz-Belegung"
                className="space-y-3"
              >
                {fleetRecommendation.slots.map((slot) => {
                  const orgMeta = PLANNER_ORG_META[slot.vehicle.org];
                  return (
                    <article
                      key={slot.slotIndex}
                      data-testid={`fleet-slot-card-${slot.slotIndex}`}
                      className="kc-panel p-4 sm:p-5 space-y-3"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-lg border border-[var(--kc-border-strong)] bg-[var(--kc-surface-tile)] px-2.5 py-0.5 font-mono-tabular text-[11.5px] font-semibold text-[var(--kc-text-primary)]">
                              Stellplatz {slot.slotIndex}
                            </span>

                            <span
                              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                              style={{
                                borderColor: `${orgMeta.colorHex}45`,
                                backgroundColor: `${orgMeta.colorHex}18`,
                                color: orgMeta.colorHex,
                              }}
                            >
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: orgMeta.colorHex }}
                              />
                              {orgMeta.label}
                            </span>

                            {slot.isCustomized && (
                              <span className="rounded-full border border-[var(--kc-accent-blue-border)] bg-[var(--kc-accent-blue-soft)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--kc-accent-blue)]">
                                Angepasst
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-baseline gap-2">
                            <h3 className="font-mono-tabular text-[16px] font-semibold text-[var(--kc-text-primary)]">
                              {slot.vehicle.code}
                            </h3>
                            <span className="text-[13px] text-[var(--kc-text-secondary)]">
                              {slot.vehicle.name}
                            </span>
                          </div>

                          <p className="text-[13px] leading-relaxed text-[var(--kc-text-secondary)]">
                            {slot.rationale}
                          </p>
                        </div>

                        {/* Manual Override Dropdown + Cost Meta */}
                        <div className="flex flex-col gap-2 sm:w-56 shrink-0">
                          <label
                            htmlFor={`slot-select-${slot.slotIndex}`}
                            className="text-[11px] font-medium text-[var(--kc-text-muted)]"
                          >
                            Fahrzeug tauschen
                          </label>
                          <select
                            id={`slot-select-${slot.slotIndex}`}
                            value={slot.vehicle.id}
                            onChange={(e) =>
                              handleManualSlotOverride(
                                slot.slotIndex,
                                e.target.value
                              )
                            }
                            className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-input)] px-3 py-2 text-[12.5px] font-medium text-[var(--kc-text-primary)] focus:border-[var(--kc-accent-blue)] focus:outline-none cursor-pointer"
                          >
                            {allowedVehiclesForTab2.map((veh) => (
                              <option key={veh.id} value={veh.id}>
                                {veh.code}: {veh.name}
                              </option>
                            ))}
                          </select>

                          <div className="flex items-center justify-between font-mono-tabular text-[11.5px] text-[var(--kc-text-muted)]">
                            <span>
                              Kauf: {formatEurDE(slot.vehicle.purchaseCostEur)}
                            </span>
                            <span>
                              {formatEurDE(slot.vehicle.dailyUpkeepEur)}/Tag
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Recommended Module Tags */}
                      {slot.vehicle.recommendedModules.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--kc-border-subtle)] pt-2.5">
                          <span className="text-[11px] font-medium text-[var(--kc-text-muted)] mr-1">
                            Empfohlene Module ({slot.vehicle.moduleSlots}{' '}
                            {slot.vehicle.moduleSlots === 1 ? 'Slot' : 'Slots'}):
                          </span>
                          {slot.vehicle.recommendedModules.map((mod) => (
                            <span
                              key={mod}
                              className="rounded-md border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--kc-text-primary)]"
                            >
                              {mod}
                            </span>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </section>

              {/* Bottom Copy Button */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 kc-panel p-4">
                <p className="text-[12.5px] text-[var(--kc-text-secondary)]">
                  Kopiere die komplette Stellplatz-Aufstellung samt Modulen und
                  Kostenübersicht als strukturierten Text.
                </p>
                <button
                  type="button"
                  data-testid="copy-fleet-plan-btn"
                  onClick={handleCopyFleetPlan}
                  className={cn(
                    'inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold transition-all cursor-pointer',
                    copiedPlan
                      ? 'border border-[#10B981]/35 bg-[#10B981]/15 text-[#10B981]'
                      : 'bg-[var(--kc-accent-blue)] text-white hover:brightness-110'
                  )}
                >
                  {copiedPlan ? (
                    <>
                      <Check className="h-4 w-4" strokeWidth={2.2} />
                      <span>Aufstellung kopiert</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" strokeWidth={1.8} />
                      <span>Aufstellung als Text kopieren</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
