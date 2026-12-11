'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ClipboardList,
  Sparkles,
  Cpu,
  CheckCircle2,
  Building2,
  Truck,
  AlertCircle,
  Eraser,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  Database,
  Plus,
} from 'lucide-react';
import {
  buildParsedFleetResult,
  buildStationsLivePreview,
  buildVehiclesLivePreview,
  parseFleetImport,
  type ParsedFleetResult,
} from '@/lib/fleetParser';
import { generateLeitstelleName } from '@/lib/leitstelleNamer';
import {
  DISPATCH_SLOT_IDS,
  getSlotNumber,
  useCadkitStore,
  type DispatchSlotData,
  type DispatchSlotId,
} from '@/context/CadkitStoreContext';
import { TransitionLink } from '@/components/AppTransitionProvider';
import { FleetInventoryDashboard } from '@/components/FleetInventoryDashboard';
import { HoldToDeleteButton } from '@/components/HoldToDeleteButton';
import {
  type BaseDataSavePayload,
  type StationSavePayload,
  type VehicleSavePayload,
} from '@/components/FleetEditorModals';
import { cn } from '@/lib/utils';

type WizardStep = 1 | 2 | 3;

function convertSlotToFleetResult(slot: DispatchSlotData): ParsedFleetResult {
  return buildParsedFleetResult({
    source: 'local',
    header: {
      moneyDisplay: slot.balanceText || null,
      moneyEur: slot.balanceText ? slot.balanceNumeric : null,
      dailyCostsDisplay: slot.dailyCostsText || null,
      dailyCostsEur: slot.dailyCostsText ? slot.dailyCostsNumeric : null,
      dispatchLevel: slot.level,
      dispatchLevelDisplay: slot.level !== null ? `Level ${slot.level}` : null,
      reportedStationCount: slot.stations.length,
      reportedAvailableCount: null,
      reportedTotalVehicles: slot.vehicles.length,
    },
    stations: slot.stations.map((s) => ({
      id: s.id,
      name: s.name,
      level: s.level,
      category: s.category,
      org: s.org,
      vehicleCount: s.vehicleCount,
      vehicles: [],
    })),
    vehicles: slot.vehicles.map((v) => ({
      id: v.id,
      callsign: v.callsign,
      status: v.status,
      typeCode: v.type,
      org: v.org,
      stationId: v.stationId,
      stationName: v.stationName,
      isCustomNamed: Boolean(v.isCustomNamed),
      modules: Array.isArray(v.modules) ? v.modules : [],
    })),
  });
}

function formatSlotDateShort(iso: string): string {
  try {
    return new Intl.DateTimeFormat('de-DE', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function FleetInventoryTool() {
  const {
    slots,
    activeSlotId,
    activeSlot,
    hydrated,
    dataRevision,
    setActiveSlotId,
    saveSlot,
    clearSlot,
    renameSlot,
  } = useCadkitStore();

  const [step, setStep] = useState<WizardStep>(1);
  const [stationsText, setStationsText] = useState('');
  const [vehiclesText, setVehiclesText] = useState('');
  const [result, setResult] = useState<ParsedFleetResult | null>(null);

  const [isParsingAi, setIsParsingAi] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const didInitialHydrateRef = useRef(false);

  // Check optional server-side Gemini availability
  useEffect(() => {
    let cancelled = false;
    fetch('/api/parse-fleet', { method: 'GET' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { apiConfigured?: boolean } | null) => {
        if (!cancelled && data && typeof data.apiConfigured === 'boolean') {
          setAiAvailable(data.apiConfigured);
        }
      })
      .catch(() => {
        // Local parser remains active
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const lastHandledRevisionRef = useRef(0);

  // Hydrate initial view from active slot in global CadkitStoreContext once store finishes loading
  useEffect(() => {
    if (!hydrated || didInitialHydrateRef.current) return;
    didInitialHydrateRef.current = true;
    if (!activeSlot) return;

    const timer = window.setTimeout(() => {
      setStationsText(activeSlot.rawStationsText);
      setVehiclesText(activeSlot.rawVehiclesText);
      setResult(convertSlotToFleetResult(activeSlot));
      setHasUnsavedChanges(false);
      setStep(3);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [hydrated, activeSlot]);

  // Live sync whenever external storage operations occur (e.g. selective backup import or reset in Settings Modal)
  useEffect(() => {
    if (!hydrated || dataRevision === 0 || dataRevision === lastHandledRevisionRef.current) {
      return;
    }
    lastHandledRevisionRef.current = dataRevision;

    const timer = window.setTimeout(() => {
      if (activeSlot) {
        setStationsText(activeSlot.rawStationsText);
        setVehiclesText(activeSlot.rawVehiclesText);
        setResult(convertSlotToFleetResult(activeSlot));
        setHasUnsavedChanges(false);
        setStep(3);
      } else {
        setStationsText('');
        setVehiclesText('');
        setResult(null);
        setHasUnsavedChanges(false);
        setStep(1);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, [hydrated, dataRevision, activeSlot]);

  const activeSlotNumber = getSlotNumber(activeSlotId);

  // Instant deterministic live previews for Step 1 and Step 2
  const stationsPreview = useMemo(
    () => buildStationsLivePreview(stationsText),
    [stationsText]
  );

  const vehiclesPreview = useMemo(
    () => buildVehiclesLivePreview(stationsText, vehiclesText),
    [stationsText, vehiclesText]
  );

  // Auto-generated Leitstelle name based on current evaluated result (or active slot)
  const autoGeneratedName = useMemo(() => {
    if (!result) return `Leitstelle ${activeSlotNumber}`;
    return generateLeitstelleName(result.stations, result.vehicles, activeSlotNumber);
  }, [result, activeSlotNumber]);

  const displaySlotName = useMemo(() => {
    if (activeSlot && !hasUnsavedChanges && activeSlot.name) {
      return activeSlot.name;
    }
    return autoGeneratedName;
  }, [activeSlot, hasUnsavedChanges, autoGeneratedName]);

  const handleSelectSlot = (slotId: DispatchSlotId) => {
    setActiveSlotId(slotId);
    setValidationError(null);
    setNotice(null);

    const target = slots[slotId];
    if (target) {
      setStationsText(target.rawStationsText);
      setVehiclesText(target.rawVehiclesText);
      setResult(convertSlotToFleetResult(target));
      setHasUnsavedChanges(false);
      setStep(3);
    } else {
      setStationsText('');
      setVehiclesText('');
      setResult(null);
      setHasUnsavedChanges(false);
      setStep(1);
    }
  };

  const handleStep1Continue = () => {
    setValidationError(null);
    setNotice(null);
    setStep(2);
  };

  const handleEvaluateStationsOnly = () => {
    if (!stationsText.trim()) {
      setValidationError(
        'Bitte füge zuerst den kopierten Text aus dem Tab Wachen ein.'
      );
      return;
    }
    setValidationError(null);
    setNotice(null);
    const parsed = parseFleetImport(stationsText, '');
    setResult(parsed);
    setHasUnsavedChanges(true);
    setStep(3);
  };

  const handleStartLocalEvaluation = () => {
    if (!stationsText.trim() && !vehiclesText.trim()) {
      setValidationError(
        'Bitte füge mindestens im Schritt Wachen oder Fahrzeuge kopierten Text ein.'
      );
      return;
    }
    setValidationError(null);
    setNotice(null);
    const parsed = parseFleetImport(stationsText, vehiclesText);
    setResult(parsed);
    setHasUnsavedChanges(true);
    setStep(3);
  };

  const handleStartAiEvaluation = async () => {
    if (!stationsText.trim() && !vehiclesText.trim()) {
      setValidationError(
        'Bitte füge mindestens im Schritt Wachen oder Fahrzeuge kopierten Text ein.'
      );
      return;
    }

    setValidationError(null);
    setNotice(null);
    setIsParsingAi(true);

    try {
      const response = await fetch('/api/parse-fleet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stationsText: stationsText.trim(),
          vehiclesText: vehiclesText.trim(),
        }),
      });

      const payload = (await response.json()) as {
        mode?: string;
        result?: ParsedFleetResult;
        error?: string;
      };

      if (response.ok && payload.result) {
        setResult(payload.result);
        setHasUnsavedChanges(true);
        setStep(3);
        if (payload.mode === 'local_fallback') {
          setNotice(
            'Kein KI-Schlüssel auf dem Server aktiv. Der lokale Parser hat den Bestand ausgewertet.'
          );
        }
        return;
      }

      const localResult = parseFleetImport(stationsText, vehiclesText);
      setResult(localResult);
      setHasUnsavedChanges(true);
      setStep(3);
      setNotice(
        payload.error
          ? `${payload.error} Stattdessen wurde lokal ausgewertet.`
          : 'KI-Auswertung nicht erreichbar. Stattdessen wurde lokal ausgewertet.'
      );
    } catch {
      const localResult = parseFleetImport(stationsText, vehiclesText);
      setResult(localResult);
      setHasUnsavedChanges(true);
      setStep(3);
      setNotice(
        'KI-Route momentan nicht erreichbar. Der lokale Parser hat den Bestand ausgewertet.'
      );
    } finally {
      setIsParsingAi(false);
    }
  };

  const persistFleetToActiveSlot = (
    nextResult: ParsedFleetResult,
    options?: {
      customName?: string;
      resetNameToAuto?: boolean;
      noticeMessage?: string;
    }
  ) => {
    const generated = generateLeitstelleName(
      nextResult.stations,
      nextResult.vehicles,
      activeSlotNumber
    );

    let resolvedName = generated;
    if (options?.customName && options.customName.trim()) {
      resolvedName = options.customName.trim();
    } else if (options?.resetNameToAuto) {
      resolvedName = generated;
    } else if (
      activeSlot &&
      activeSlot.name &&
      activeSlot.name !== activeSlot.autoGeneratedName
    ) {
      resolvedName = activeSlot.name;
    }

    const nowIso = new Date().toISOString();
    const persistedRawStations =
      stationsText || activeSlot?.rawStationsText || '';
    const persistedRawVehicles =
      vehiclesText || activeSlot?.rawVehiclesText || '';

    setResult(nextResult);
    saveSlot(activeSlotId, {
      name: resolvedName,
      autoGeneratedName: generated,
      updatedAt: nowIso,
      balanceText: nextResult.header.moneyDisplay ?? '',
      balanceNumeric: nextResult.header.moneyEur ?? 0,
      dailyCostsText: nextResult.header.dailyCostsDisplay ?? '',
      dailyCostsNumeric: nextResult.header.dailyCostsEur ?? 0,
      level: nextResult.header.dispatchLevel,
      stations: nextResult.stations.map((st) => ({
        id: st.id,
        name: st.name,
        level: st.level,
        category: st.category,
        org: st.org,
        vehicleCount: st.vehicleCount,
      })),
      vehicles: nextResult.vehicles.map((v) => ({
        id: v.id,
        callsign: v.callsign,
        status: v.status,
        type: v.typeCode,
        org: v.org,
        stationId: v.stationId,
        stationName: v.stationName,
        modules: Array.isArray(v.modules) ? v.modules : [],
        isCustomNamed: v.isCustomNamed,
      })),
      rawStationsText: persistedRawStations,
      rawVehiclesText: persistedRawVehicles,
    });

    setHasUnsavedChanges(false);
    if (options?.noticeMessage) {
      setNotice(options.noticeMessage);
    }
  };

  const handleSaveToActiveSlot = () => {
    if (!result) return;
    const generated = generateLeitstelleName(
      result.stations,
      result.vehicles,
      activeSlotNumber
    );
    const targetName =
      activeSlot &&
      activeSlot.name &&
      activeSlot.name !== activeSlot.autoGeneratedName
        ? activeSlot.name
        : generated;

    persistFleetToActiveSlot(result, {
      customName: targetName,
      noticeMessage: `${targetName} wurde erfolgreich in Slot ${activeSlotNumber} gespeichert.`,
    });
  };

  const handleRenameActiveSlot = (newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    if (activeSlot && !hasUnsavedChanges) {
      renameSlot(activeSlotId, trimmed);
      setNotice(`Slot ${activeSlotNumber} wurde in ${trimmed} umbenannt.`);
      return;
    }
    if (result) {
      persistFleetToActiveSlot(result, {
        customName: trimmed,
        noticeMessage: `Slot ${activeSlotNumber} wurde in ${trimmed} umbenannt.`,
      });
    }
  };

  const handleResetActiveSlotName = () => {
    if (!result) return;
    const generated = generateLeitstelleName(
      result.stations,
      result.vehicles,
      activeSlotNumber
    );
    persistFleetToActiveSlot(result, {
      resetNameToAuto: true,
      noticeMessage: `Slot-Name wurde auf ${generated} zurückgesetzt.`,
    });
  };

  const handleUpdateBaseData = (payload: BaseDataSavePayload) => {
    if (!result) return;
    const nextResult = buildParsedFleetResult({
      source: result.source,
      header: {
        ...result.header,
        moneyDisplay: payload.moneyDisplay,
        moneyEur: payload.moneyEur,
        dailyCostsDisplay: payload.dailyCostsDisplay,
        dailyCostsEur: payload.dailyCostsEur,
        dispatchLevel: payload.dispatchLevel,
        dispatchLevelDisplay:
          payload.dispatchLevel !== null
            ? `Level ${payload.dispatchLevel}`
            : null,
      },
      stations: result.stations,
      vehicles: result.vehicles,
    });
    persistFleetToActiveSlot(nextResult, {
      noticeMessage: 'Basisdaten und Finanzen wurden aktualisiert.',
    });
  };

  const handleSaveStation = (payload: StationSavePayload) => {
    if (!result) return;
    const isEdit = Boolean(payload.id);
    let nextStations = [...result.stations];
    let nextVehicles = [...result.vehicles];

    if (isEdit && payload.id) {
      nextStations = nextStations.map((st) =>
        st.id === payload.id
          ? {
              ...st,
              name: payload.name,
              level: payload.level,
              category: payload.category,
              org: payload.org,
            }
          : st
      );
      nextVehicles = nextVehicles.map((v) =>
        v.stationId === payload.id ? { ...v, stationName: payload.name } : v
      );
    } else {
      const newId = `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      nextStations.push({
        id: newId,
        name: payload.name,
        level: payload.level,
        category: payload.category,
        org: payload.org,
        vehicleCount: 0,
        vehicles: [],
      });
    }

    const nextResult = buildParsedFleetResult({
      source: result.source,
      header: {
        ...result.header,
        reportedStationCount: nextStations.length,
      },
      stations: nextStations,
      vehicles: nextVehicles,
    });

    persistFleetToActiveSlot(nextResult, {
      noticeMessage: isEdit
        ? `Wache ${payload.name} wurde aktualisiert.`
        : `Wache ${payload.name} wurde hinzugefügt.`,
    });
  };

  const handleDeleteStation = (stationId: string) => {
    if (!result) return;
    const target = result.stations.find((s) => s.id === stationId);
    const nextStations = result.stations.filter((s) => s.id !== stationId);
    const nextVehicles = result.vehicles.filter((v) => v.stationId !== stationId);

    const nextResult = buildParsedFleetResult({
      source: result.source,
      header: {
        ...result.header,
        reportedStationCount: nextStations.length,
        reportedTotalVehicles: nextVehicles.length,
      },
      stations: nextStations,
      vehicles: nextVehicles,
    });

    persistFleetToActiveSlot(nextResult, {
      noticeMessage: target
        ? `Wache ${target.name} und zugeordnete Fahrzeuge wurden entfernt.`
        : 'Wache wurde entfernt.',
    });
  };

  const handleSaveVehicle = (payload: VehicleSavePayload) => {
    if (!result) return;
    const targetStation =
      payload.stationId
        ? result.stations.find((s) => s.id === payload.stationId) ?? null
        : null;
    const isEdit = Boolean(payload.id);
    let nextVehicles = [...result.vehicles];

    if (isEdit && payload.id) {
      nextVehicles = nextVehicles.map((v) =>
        v.id === payload.id
          ? {
              ...v,
              callsign: payload.callsign,
              typeCode: payload.typeCode,
              org: payload.org,
              status: payload.status,
              stationId: targetStation?.id ?? null,
              stationName: targetStation?.name ?? 'Nicht zugeordnet',
              modules: payload.modules,
              isCustomNamed: payload.isCustomNamed,
            }
          : v
      );
    } else {
      const newId = `veh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      nextVehicles.push({
        id: newId,
        callsign: payload.callsign,
        typeCode: payload.typeCode,
        org: payload.org,
        status: payload.status,
        stationId: targetStation?.id ?? null,
        stationName: targetStation?.name ?? 'Nicht zugeordnet',
        modules: payload.modules,
        isCustomNamed: payload.isCustomNamed,
      });
    }

    const nextResult = buildParsedFleetResult({
      source: result.source,
      header: {
        ...result.header,
        reportedTotalVehicles: nextVehicles.length,
      },
      stations: result.stations,
      vehicles: nextVehicles,
    });

    persistFleetToActiveSlot(nextResult, {
      noticeMessage: isEdit
        ? `Fahrzeug ${payload.callsign} wurde aktualisiert.`
        : `Fahrzeug ${payload.callsign} wurde hinzugefügt.`,
    });
  };

  const handleDeleteVehicle = (vehicleId: string) => {
    if (!result) return;
    const target = result.vehicles.find((v) => v.id === vehicleId);
    const nextVehicles = result.vehicles.filter((v) => v.id !== vehicleId);

    const nextResult = buildParsedFleetResult({
      source: result.source,
      header: {
        ...result.header,
        reportedTotalVehicles: nextVehicles.length,
      },
      stations: result.stations,
      vehicles: nextVehicles,
    });

    persistFleetToActiveSlot(nextResult, {
      noticeMessage: target
        ? `Fahrzeug ${target.callsign} wurde gelöscht.`
        : 'Fahrzeug wurde gelöscht.',
    });
  };

  const handleEditImport = () => {
    if (activeSlot) {
      if (activeSlot.rawStationsText) {
        setStationsText(activeSlot.rawStationsText);
      }
      if (activeSlot.rawVehiclesText) {
        setVehiclesText(activeSlot.rawVehiclesText);
      }
    }
    setValidationError(null);
    setStep(1);
  };

  const handleClearActiveSlot = () => {
    clearSlot(activeSlotId);
    setStationsText('');
    setVehiclesText('');
    setResult(null);
    setHasUnsavedChanges(false);
    setValidationError(null);
    setStep(1);
    setNotice(`Slot ${activeSlotNumber} wurde vollständig geleert.`);
  };

  const stepperItems: Array<{
    id: WizardStep;
    shortLabel: string;
    completed: boolean;
    disabled: boolean;
  }> = [
    {
      id: 1,
      shortLabel: '1. Wachen',
      completed: step > 1 && stationsText.trim().length > 0,
      disabled: false,
    },
    {
      id: 2,
      shortLabel: '2. Fahrzeuge',
      completed: step > 2 && vehiclesText.trim().length > 0,
      disabled: false,
    },
    {
      id: 3,
      shortLabel: '3. Auswertung',
      completed: false,
      disabled: result === null,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1160px] px-4 py-8 sm:px-6 lg:px-8 sm:py-10 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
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
              <ClipboardList className="h-3.5 w-3.5 text-[#10B981]" strokeWidth={1.7} />
              <span>Minitool · Wachen- &amp; Fahrzeugbestand</span>
            </span>
          </div>

          <div>
            <h1 className="text-[26px] sm:text-[32px] font-semibold tracking-[-0.025em] text-[var(--kc-text-primary)] leading-tight">
              CADKit Bestand
            </h1>
            <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-[var(--kc-text-secondary)]">
              Verwalte bis zu fünf Leitstellen-Bestände direkt im Browser.
              Importiere deine Wachen- und Fahrzeugübersicht per Strg+A und
              Strg+C, werte alle Standorte, FMS-Statuswerte und Finanzen aus und
              speichere sie im gewünschten Slot.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-end">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-border-panel)] bg-[var(--kc-surface-glass)] px-3 py-1.5 text-[12px] font-medium text-[var(--kc-text-secondary)]">
            {aiAvailable ? (
              <>
                <Sparkles className="h-3.5 w-3.5 text-[#10B981]" strokeWidth={1.7} />
                <span>Lokaler Parser &amp; KI bereit</span>
              </>
            ) : (
              <>
                <Cpu className="h-3.5 w-3.5 text-[#3B82F6]" strokeWidth={1.7} />
                <span>Lokaler Browser-Parser aktiv</span>
              </>
            )}
          </span>
        </div>
      </div>

      {/* ====================================================================
          5 LEITSTELLEN-SLOTS LEISTE (SLOT 1 BIS SLOT 5)
         ==================================================================== */}
      <section aria-label="Leitstellen-Speicherslots" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex min-w-0 items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--kc-text-muted)]">
            <Database className="h-3.5 w-3.5 shrink-0 text-[var(--kc-accent-blue)]" strokeWidth={1.75} />
            <span className="truncate">Leitstellen-Slots (5 Speicherplätze)</span>
          </div>
          <span className="shrink-0 whitespace-nowrap font-mono-tabular text-[11.5px] text-[var(--kc-text-muted)]">
            Aktiv: Slot {activeSlotNumber}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {DISPATCH_SLOT_IDS.map((slotId) => {
            const slotNum = getSlotNumber(slotId);
            const data = slots[slotId];
            const isActive = activeSlotId === slotId;

            return (
              <button
                key={slotId}
                type="button"
                data-testid={`dispatch-slot-${slotNum}`}
                aria-pressed={isActive}
                onClick={() => handleSelectSlot(slotId)}
                className={cn(
                  'group relative flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-all cursor-pointer min-w-0',
                  isActive
                    ? 'border-[var(--kc-accent-blue)] bg-[var(--kc-accent-blue)]/10 shadow-sm ring-1 ring-[var(--kc-accent-blue)]/35'
                    : 'border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] hover:border-[var(--kc-border-strong)] hover:bg-[var(--kc-surface-glass)]'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 font-mono-tabular text-[10.5px] font-semibold',
                      isActive
                        ? 'bg-[var(--kc-accent-blue)] text-white'
                        : 'border border-[var(--kc-border-panel)] bg-[var(--kc-surface-glass)] text-[var(--kc-text-secondary)]'
                    )}
                  >
                    Slot {slotNum}
                  </span>

                  {data ? (
                    <span className="font-mono-tabular text-[10.5px] text-[var(--kc-text-muted)] truncate">
                      {formatSlotDateShort(data.updatedAt)}
                    </span>
                  ) : (
                    <Plus
                      className={cn(
                        'h-3.5 w-3.5 transition-colors',
                        isActive
                          ? 'text-[var(--kc-accent-blue)]'
                          : 'text-[var(--kc-text-muted)] group-hover:text-[var(--kc-text-primary)]'
                      )}
                      strokeWidth={1.8}
                    />
                  )}
                </div>

                <div className="mt-2.5 min-w-0">
                  <div
                    className={cn(
                      'truncate text-[13px] font-semibold',
                      data
                        ? 'text-[var(--kc-text-primary)]'
                        : 'text-[var(--kc-text-muted)]'
                    )}
                  >
                    {data ? data.name : 'Leerer Slot'}
                  </div>

                  <div className="mt-1 font-mono-tabular text-[11px] text-[var(--kc-text-secondary)] truncate">
                    {data
                      ? `${data.stations.length} ${
                          data.stations.length === 1 ? 'Wache' : 'Wachen'
                        } · ${data.vehicles.length} Fzg.`
                      : 'Klicken zum Importieren'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3-State Stepper */}
      <nav
        aria-label="Bestands-Import Schritte"
        className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-segmented)] p-1.5"
      >
        {stepperItems.map((item) => {
          const isActive = step === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`bestand-step-${item.id}`}
              aria-current={isActive ? 'step' : undefined}
              disabled={item.disabled}
              onClick={() => {
                if (item.disabled) return;
                setValidationError(null);
                setStep(item.id);
              }}
              className={cn(
                'min-w-0 inline-flex items-center justify-center gap-1.5 rounded-xl px-2 sm:px-4 py-2.5 text-[11.5px] sm:text-[13px] font-semibold transition-all whitespace-nowrap',
                isActive
                  ? 'bg-[var(--kc-tab-active-bg)] text-[var(--kc-tab-active-text)] shadow-xs cursor-pointer'
                  : item.disabled
                  ? 'text-[var(--kc-text-muted)] opacity-55 cursor-not-allowed'
                  : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)] cursor-pointer'
              )}
            >
              {item.completed && !isActive && (
                <Check
                  className="h-3.5 w-3.5 shrink-0 text-[#10B981]"
                  strokeWidth={2.2}
                />
              )}
              <span className="truncate">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Info Notice Banner */}
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="flex items-center justify-between gap-3 rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-4 py-2.5 text-[12.5px] text-[var(--kc-text-secondary)]"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-[11.5px] font-medium text-[var(--kc-text-muted)] hover:text-[var(--kc-text-primary)] cursor-pointer shrink-0"
            >
              Schließen
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ====================================================================
          STEP 1: WACHEN EINFÜGEN
         ==================================================================== */}
      {step === 1 && (
        <motion.section
          key={`step-1-stations-${activeSlotId}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className="kc-panel p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] text-[var(--kc-accent-blue)]">
                <Building2 className="h-4.5 w-4.5" strokeWidth={1.7} />
              </div>
              <div className="space-y-1">
                <h2 className="text-[16px] font-semibold text-[var(--kc-text-primary)]">
                  Schritt 1: Wachen einfügen (Slot {activeSlotNumber})
                </h2>
                <p className="text-[13px] leading-relaxed text-[var(--kc-text-secondary)]">
                  Öffne im Spiel den Tab{' '}
                  <strong className="font-semibold text-[var(--kc-text-primary)]">
                    Wachen
                  </strong>
                  , markiere mit{' '}
                  <kbd className="rounded border border-[var(--kc-border-strong)] bg-[var(--kc-surface-card)] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--kc-text-primary)]">
                    Strg+A
                  </kbd>{' '}
                  alles, kopiere mit{' '}
                  <kbd className="rounded border border-[var(--kc-border-strong)] bg-[var(--kc-surface-card)] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--kc-text-primary)]">
                    Strg+C
                  </kbd>{' '}
                  und füge den Text unten ein.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="bestand-stations-input"
                className="text-[13px] font-medium text-[var(--kc-text-primary)]"
              >
                Kopierter Text aus dem Tab Wachen
              </label>
              <span className="font-mono-tabular text-[11.5px] text-[var(--kc-text-muted)]">
                {stationsText.length.toLocaleString('de-DE')} Zeichen
              </span>
            </div>

            <textarea
              id="bestand-stations-input"
              data-testid="bestand-stations-textarea"
              value={stationsText}
              onChange={(e) => {
                setStationsText(e.target.value);
                if (validationError) setValidationError(null);
              }}
              rows={8}
              placeholder="Strg+V: Hier den kopierten Text aus dem Tab Wachen (inkl. Kopfzeile mit Kontostand, Kosten und Level) einfügen ..."
              className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3.5 py-3 font-mono-tabular text-[12.5px] leading-relaxed text-[var(--kc-text-primary)] placeholder:text-[var(--kc-text-muted)] focus:border-[var(--kc-accent-blue)] focus:outline-none focus:ring-2 focus:ring-[var(--kc-accent-blue)]/20 transition-colors resize-y"
            />

            {/* Live Recognition Feedback for Step 1 */}
            {stationsText.trim().length > 0 && (
              <div
                data-testid="bestand-stations-live"
                className={cn(
                  'flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-[12.5px]',
                  stationsPreview.summaryText
                    ? 'border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]'
                    : 'border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#F59E0B]'
                )}
              >
                {stationsPreview.summaryText ? (
                  <>
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0"
                      strokeWidth={1.8}
                    />
                    <span className="font-medium">{stationsPreview.summaryText}</span>
                  </>
                ) : (
                  <>
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      strokeWidth={1.8}
                    />
                    <span>
                      Noch keine Wachen mit Level-Zeile erkannt. Stelle sicher, dass
                      du im Tab Wachen mit Strg+A kopiert hast.
                    </span>
                  </>
                )}
              </div>
            )}

            {validationError && (
              <p
                role="alert"
                className="flex items-center gap-1.5 text-[12.5px] text-[#EF4444]"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
                <span>{validationError}</span>
              </p>
            )}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                data-testid="bestand-next-step2"
                onClick={handleStep1Continue}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--kc-accent-blue)] px-4 py-2.5 text-[13px] font-medium text-white shadow-sm transition-all hover:brightness-110 active:scale-[0.99] cursor-pointer"
              >
                <span>Weiter zu Schritt 2: Fahrzeuge</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </button>

              {stationsText.length > 0 && (
                <HoldToDeleteButton
                  data-testid="bestand-clear-stations"
                  onConfirm={() => {
                    setStationsText('');
                    setValidationError(null);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--kc-text-secondary)] transition-colors hover:border-[#DC2626]/40 hover:text-[#EF4444] cursor-pointer"
                >
                  <Eraser className="h-3.5 w-3.5" strokeWidth={1.7} />
                  <span>Leeren</span>
                </HoldToDeleteButton>
              )}
            </div>

            <button
              type="button"
              data-testid="bestand-stations-only"
              onClick={handleEvaluateStationsOnly}
              className="self-start sm:self-auto text-[12.5px] font-medium text-[var(--kc-text-secondary)] underline-offset-4 hover:text-[var(--kc-text-primary)] hover:underline cursor-pointer"
            >
              Nur Wachen auswerten
            </button>
          </div>
        </motion.section>
      )}

      {/* ====================================================================
          STEP 2: FAHRZEUGE EINFÜGEN
         ==================================================================== */}
      {step === 2 && (
        <motion.section
          key={`step-2-vehicles-${activeSlotId}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className="kc-panel p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] text-[#10B981]">
                <Truck className="h-4.5 w-4.5" strokeWidth={1.7} />
              </div>
              <div className="space-y-1">
                <h2 className="text-[16px] font-semibold text-[var(--kc-text-primary)]">
                  Schritt 2: Fahrzeuge einfügen (Slot {activeSlotNumber})
                </h2>
                <p className="text-[13px] leading-relaxed text-[var(--kc-text-secondary)]">
                  Wechsle im Spiel auf den Tab{' '}
                  <strong className="font-semibold text-[var(--kc-text-primary)]">
                    Fahrzeuge
                  </strong>
                  , kopiere wieder mit{' '}
                  <kbd className="rounded border border-[var(--kc-border-strong)] bg-[var(--kc-surface-card)] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--kc-text-primary)]">
                    Strg+A
                  </kbd>{' '}
                  und{' '}
                  <kbd className="rounded border border-[var(--kc-border-strong)] bg-[var(--kc-surface-card)] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--kc-text-primary)]">
                    Strg+C
                  </kbd>{' '}
                  und füge den Text unten ein.
                </p>
              </div>
            </div>

            <span
              data-testid="bestand-step2-station-badge"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3 py-1 font-mono-tabular text-[11.5px] font-medium text-[var(--kc-text-secondary)] self-start shrink-0"
            >
              <Building2 className="h-3.5 w-3.5 text-[var(--kc-accent-blue)]" strokeWidth={1.6} />
              <span>
                {stationsPreview.stations.length > 0
                  ? `${stationsPreview.stations.length} ${
                      stationsPreview.stations.length === 1 ? 'Wache' : 'Wachen'
                    } aus Schritt 1`
                  : 'Ohne Wachen aus Schritt 1'}
              </span>
            </span>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="bestand-vehicles-input"
                className="text-[13px] font-medium text-[var(--kc-text-primary)]"
              >
                Kopierter Text aus dem Tab Fahrzeuge
              </label>
              <span className="font-mono-tabular text-[11.5px] text-[var(--kc-text-muted)]">
                {vehiclesText.length.toLocaleString('de-DE')} Zeichen
              </span>
            </div>

            <textarea
              id="bestand-vehicles-input"
              data-testid="bestand-vehicles-textarea"
              value={vehiclesText}
              onChange={(e) => {
                setVehiclesText(e.target.value);
                if (validationError) setValidationError(null);
              }}
              rows={8}
              placeholder="Strg+V: Hier den kopierten Text aus dem Tab Fahrzeuge (inkl. Wachenüberschriften, Statusziffern und Funkrufnamen) einfügen ..."
              className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3.5 py-3 font-mono-tabular text-[12.5px] leading-relaxed text-[var(--kc-text-primary)] placeholder:text-[var(--kc-text-muted)] focus:border-[var(--kc-accent-blue)] focus:outline-none focus:ring-2 focus:ring-[var(--kc-accent-blue)]/20 transition-colors resize-y"
            />

            {/* Live Recognition Feedback for Step 2 */}
            {vehiclesText.trim().length > 0 && (
              <div
                data-testid="bestand-vehicles-live"
                className={cn(
                  'flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-[12.5px]',
                  vehiclesPreview.summaryText
                    ? 'border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]'
                    : 'border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#F59E0B]'
                )}
              >
                {vehiclesPreview.summaryText ? (
                  <>
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0"
                      strokeWidth={1.8}
                    />
                    <span className="font-medium">{vehiclesPreview.summaryText}</span>
                  </>
                ) : (
                  <>
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      strokeWidth={1.8}
                    />
                    <span>
                      Noch keine Fahrzeuge mit FMS-Statusziffer erkannt. Stelle sicher,
                      dass du im Tab Fahrzeuge mit Strg+A kopiert hast.
                    </span>
                  </>
                )}
              </div>
            )}

            {validationError && (
              <p
                role="alert"
                className="flex items-center gap-1.5 text-[12.5px] text-[#EF4444]"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
                <span>{validationError}</span>
              </p>
            )}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-1">
            <button
              type="button"
              data-testid="bestand-back-step1"
              onClick={() => {
                setValidationError(null);
                setStep(1);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--kc-text-secondary)] transition-colors hover:border-[var(--kc-border-strong)] hover:text-[var(--kc-text-primary)] cursor-pointer self-start"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.7} />
              <span>Zurück zu Schritt 1</span>
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              {vehiclesText.length > 0 && (
                <HoldToDeleteButton
                  data-testid="bestand-clear-vehicles"
                  onConfirm={() => {
                    setVehiclesText('');
                    setValidationError(null);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--kc-text-secondary)] transition-colors hover:border-[#DC2626]/40 hover:text-[#EF4444] cursor-pointer"
                >
                  <Eraser className="h-3.5 w-3.5" strokeWidth={1.7} />
                  <span>Leeren</span>
                </HoldToDeleteButton>
              )}

              {aiAvailable && (
                <button
                  type="button"
                  data-testid="bestand-ai-evaluate"
                  onClick={handleStartAiEvaluation}
                  disabled={isParsingAi}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#10B981]/35 bg-[#10B981]/12 px-4 py-2.5 text-[13px] font-medium text-[#10B981] transition-all hover:bg-[#10B981]/18 active:scale-[0.99] disabled:opacity-60 cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" strokeWidth={1.7} />
                  <span>
                    {isParsingAi ? 'KI wertet aus ...' : 'KI-Auswertung nutzen'}
                  </span>
                </button>
              )}

              <button
                type="button"
                data-testid="bestand-start-evaluate"
                onClick={handleStartLocalEvaluation}
                disabled={isParsingAi}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--kc-accent-blue)] px-4 py-2.5 text-[13px] font-medium text-white shadow-sm transition-all hover:brightness-110 active:scale-[0.99] disabled:opacity-60 cursor-pointer"
              >
                <BarChart3 className="h-4 w-4" strokeWidth={1.75} />
                <span>Auswertung starten</span>
              </button>
            </div>
          </div>
        </motion.section>
      )}

      {/* ====================================================================
          STEP 3: GEMEINSAME AUSWERTUNG (DASHBOARD)
         ==================================================================== */}
      {step === 3 && result && (
        <FleetInventoryDashboard
          result={result}
          activeSlotNumber={activeSlotNumber}
          suggestedSlotName={displaySlotName}
          autoGeneratedName={autoGeneratedName}
          isActiveSlotSaved={activeSlot !== null}
          savedAt={activeSlot?.updatedAt ?? null}
          hasUnsavedChanges={hasUnsavedChanges}
          onEditImport={handleEditImport}
          onSaveToSlot={handleSaveToActiveSlot}
          onClearSlot={handleClearActiveSlot}
          onRenameSlot={handleRenameActiveSlot}
          onResetSlotName={handleResetActiveSlotName}
          onUpdateBaseData={handleUpdateBaseData}
          onSaveStation={handleSaveStation}
          onDeleteStation={handleDeleteStation}
          onSaveVehicle={handleSaveVehicle}
          onDeleteVehicle={handleDeleteVehicle}
        />
      )}
    </div>
  );
}
