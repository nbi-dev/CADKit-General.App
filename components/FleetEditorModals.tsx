'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Building2,
  Check,
  Cpu,
  Plus,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import {
  parseGermanMoneyValue,
  type ParsedStationItem,
  type ParsedVehicleItem,
  type StationOrgId,
  type VehicleOrgId,
} from '@/lib/fleetParser';
import { cn } from '@/lib/utils';

export const STATION_CATEGORY_OPTIONS = [
  'Feuer- und Rettungswache',
  'Freiwillige Feuerwehr',
  'Feuerwache',
  'Rettungswache',
  'Polizeiwache',
  'Krankenhaus / Klinik',
  'Sonstige Wache',
] as const;

export const STATION_ORG_OPTIONS: Array<{ id: StationOrgId; label: string }> = [
  { id: 'fw', label: 'Feuerwehr' },
  { id: 'rd', label: 'Rettungsdienst' },
  { id: 'pol', label: 'Polizei' },
  { id: 'fw_rd', label: 'Feuerwehr / RD' },
  { id: 'klinik', label: 'Klinik' },
  { id: 'sonstige', label: 'Sonstige' },
];

export const VEHICLE_ORG_OPTIONS: Array<{ id: VehicleOrgId; label: string }> = [
  { id: 'fw', label: 'Feuerwehr' },
  { id: 'rd', label: 'Rettungsdienst' },
  { id: 'pol', label: 'Polizei' },
  { id: 'klinik', label: 'Klinik' },
  { id: 'sonstige', label: 'Sonstige' },
];

export const VEHICLE_TYPE_PRESETS = [
  'HLF 20',
  'LF 20',
  'LF 10',
  'TLF 3000',
  'TLF 4000',
  'DLK 23',
  'ELW 1',
  'ELW 2',
  'RW',
  'SW 2000',
  'GW-G',
  'GW-A',
  'GW-L',
  'MTW',
  'KdoW',
  'RTW',
  'NEF',
  'KTW',
  'ITW',
  'FuStW',
  'FuStW Bus',
  'GruKw',
  'PKW',
] as const;

export const VEHICLE_MODULE_SUGGESTIONS = [
  'TH-Satz Standard',
  'TH-Satz Schwer',
  'Wärmebildkamera',
  'Krankentragenlagerung',
  'Atemschutz',
  'Gefahrgut-Ausrüstung',
  'Wasserrettung',
  'Hochwasser / Pumpe',
  'Führung / Funk',
  'Notarzt-Ausrüstung',
  'Beleuchtung',
] as const;

const FMS_STATUS_OPTIONS = [
  { value: '0', label: 'Status 0: Notruf / Prio' },
  { value: '1', label: 'Status 1: Einsatzbereit über Funk' },
  { value: '2', label: 'Status 2: Einsatzbereit auf Wache' },
  { value: '3', label: 'Status 3: Einsatz übernommen' },
  { value: '4', label: 'Status 4: Am Einsatzort' },
  { value: '5', label: 'Status 5: Sprechwunsch' },
  { value: '6', label: 'Status 6: Nicht einsatzbereit' },
  { value: '7', label: 'Status 7: Patient aufgenommen' },
  { value: '8', label: 'Status 8: Am Transportziel' },
  { value: '9', label: 'Status 9: Sonderstatus' },
] as const;

const CUSTOM_TYPE_SENTINEL = '__custom__';

function inferOrgFromCategory(category: string): StationOrgId {
  const lower = category.toLowerCase();
  if (lower.includes('feuer- und rettung') || lower.includes('feuer- & rettung')) {
    return 'fw_rd';
  }
  if (lower.includes('feuerwehr') || lower.includes('feuerwache')) return 'fw';
  if (lower.includes('rettung')) return 'rd';
  if (lower.includes('polizei')) return 'pol';
  if (lower.includes('krankenhaus') || lower.includes('klinik')) return 'klinik';
  return 'sonstige';
}

function inferOrgFromVehicleType(typeCode: string): VehicleOrgId | null {
  if (['RTW', 'NEF', 'KTW', 'ITW'].includes(typeCode)) return 'rd';
  if (['FuStW', 'FuStW Bus', 'GruKw'].includes(typeCode)) return 'pol';
  if (
    [
      'HLF 20',
      'LF 20',
      'LF 10',
      'TLF 3000',
      'TLF 4000',
      'DLK 23',
      'ELW 1',
      'ELW 2',
      'RW',
      'SW 2000',
      'GW-G',
      'GW-A',
      'GW-L',
      'MTW',
      'KdoW',
    ].includes(typeCode)
  ) {
    return 'fw';
  }
  return null;
}

function formatEuroInputDisplay(rawInput: string): {
  display: string | null;
  numeric: number | null;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { display: null, numeric: null };
  }
  const parsed = parseGermanMoneyValue(trimmed);
  if (parsed === null) {
    return { display: trimmed, numeric: null };
  }
  // If user typed a short unit like "2,4 Mio €" or already included € / EUR, keep their readable label
  if (/€|eur|mio|tsd/i.test(trimmed)) {
    return { display: trimmed, numeric: parsed };
  }
  const formatted = new Intl.NumberFormat('de-DE', {
    maximumFractionDigits: 0,
  }).format(parsed);
  return { display: `${formatted} €`, numeric: parsed };
}

/* ============================================================================
   SHARED MODAL SHELL
   ============================================================================ */

function EditorModalShell({
  open,
  onClose,
  title,
  subtitle,
  icon,
  testId,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  testId: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-[1050] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-md p-0 sm:p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            data-testid={testId}
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="flex max-h-[92vh] w-full sm:max-w-xl flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-[var(--kc-border-strong)] bg-[var(--kc-bg-canvas)] shadow-[0_24px_72px_rgba(0,0,0,0.58)]"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[var(--kc-border-panel)] px-5 py-4">
              <div className="flex items-start gap-3 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)]">
                  {icon}
                </span>
                <div className="min-w-0">
                  <h2 className="text-[16px] font-semibold tracking-tight text-[var(--kc-text-primary)] truncate">
                    {title}
                  </h2>
                  <p className="mt-0.5 text-[12px] text-[var(--kc-text-secondary)]">
                    {subtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Dialog schließen"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] text-[var(--kc-text-secondary)] transition-colors hover:text-[var(--kc-text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="overflow-y-auto px-5 py-4">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ============================================================================
   1. BASISDATEN & FINANZEN MODAL
   ============================================================================ */

export interface BaseDataSavePayload {
  moneyDisplay: string | null;
  moneyEur: number | null;
  dailyCostsDisplay: string | null;
  dailyCostsEur: number | null;
  dispatchLevel: number | null;
}

interface BaseDataEditorModalProps {
  open: boolean;
  onClose: () => void;
  initialMoneyDisplay: string | null;
  initialDailyCostsDisplay: string | null;
  initialDispatchLevel: number | null;
  onSave: (data: BaseDataSavePayload) => void;
}

export function BaseDataEditorModal({
  open,
  onClose,
  initialMoneyDisplay,
  initialDailyCostsDisplay,
  initialDispatchLevel,
  onSave,
}: BaseDataEditorModalProps) {
  return (
    <EditorModalShell
      open={open}
      onClose={onClose}
      title="Basisdaten & Finanzen bearbeiten"
      subtitle="Kontostand, laufende Tageskosten und Leitstellenlevel direkt anpassen."
      icon={<Wallet className="h-4.5 w-4.5 text-[#10B981]" strokeWidth={1.75} />}
      testId="modal-base-data-editor"
    >
      {open && (
        <BaseDataEditorForm
          key={`${initialMoneyDisplay ?? ''}|${initialDailyCostsDisplay ?? ''}|${initialDispatchLevel ?? ''}`}
          initialMoneyDisplay={initialMoneyDisplay}
          initialDailyCostsDisplay={initialDailyCostsDisplay}
          initialDispatchLevel={initialDispatchLevel}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </EditorModalShell>
  );
}

function BaseDataEditorForm({
  initialMoneyDisplay,
  initialDailyCostsDisplay,
  initialDispatchLevel,
  onClose,
  onSave,
}: Omit<BaseDataEditorModalProps, 'open'>) {
  const [moneyInput, setMoneyInput] = useState(initialMoneyDisplay ?? '');
  const [costsInput, setCostsInput] = useState(initialDailyCostsDisplay ?? '');
  const [levelInput, setLevelInput] = useState(
    initialDispatchLevel !== null ? String(initialDispatchLevel) : ''
  );

  const moneyPreview = formatEuroInputDisplay(moneyInput);
  const costsPreview = formatEuroInputDisplay(costsInput);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedLevel =
      levelInput.trim() === ''
        ? null
        : Math.max(1, Math.round(Number(levelInput)));

    onSave({
      moneyDisplay: moneyPreview.display,
      moneyEur: moneyPreview.numeric,
      dailyCostsDisplay: costsPreview.display,
      dailyCostsEur: costsPreview.numeric,
      dispatchLevel:
        parsedLevel !== null && Number.isFinite(parsedLevel)
          ? parsedLevel
          : null,
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="editor-balance-input"
            className="block text-[12.5px] font-medium text-[var(--kc-text-primary)]"
          >
            Kontostand
          </label>
          <input
            id="editor-balance-input"
            data-testid="input-base-money"
            type="text"
            value={moneyInput}
            onChange={(e) => setMoneyInput(e.target.value)}
            placeholder="z. B. 2,4 Mio € oder 450.000 €"
            className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3.5 py-2.5 text-[13.5px] text-[var(--kc-text-primary)] placeholder:text-[var(--kc-text-muted)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
          />
          {moneyPreview.numeric !== null && (
            <p className="font-mono-tabular text-[11.5px] text-[var(--kc-text-muted)]">
              Erkannter Betrag:{' '}
              {new Intl.NumberFormat('de-DE', {
                style: 'currency',
                currency: 'EUR',
                maximumFractionDigits: 0,
              }).format(moneyPreview.numeric)}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="editor-costs-input"
            className="block text-[12.5px] font-medium text-[var(--kc-text-primary)]"
          >
            Tägliche Kosten
          </label>
          <input
            id="editor-costs-input"
            data-testid="input-base-costs"
            type="text"
            value={costsInput}
            onChange={(e) => setCostsInput(e.target.value)}
            placeholder="z. B. -124.450 € oder -18.500 €"
            className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3.5 py-2.5 text-[13.5px] text-[var(--kc-text-primary)] placeholder:text-[var(--kc-text-muted)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
          />
          {costsPreview.numeric !== null && (
            <p className="font-mono-tabular text-[11.5px] text-[var(--kc-text-muted)]">
              Erkannter Tageswert:{' '}
              {new Intl.NumberFormat('de-DE', {
                style: 'currency',
                currency: 'EUR',
                maximumFractionDigits: 0,
              }).format(costsPreview.numeric)}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="editor-level-input"
            className="block text-[12.5px] font-medium text-[var(--kc-text-primary)]"
          >
            Leitstellenlevel
          </label>
          <input
            id="editor-level-input"
            data-testid="input-base-level"
            type="number"
            min={1}
            max={99}
            value={levelInput}
            onChange={(e) => setLevelInput(e.target.value)}
            placeholder="z. B. 2"
            className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3.5 py-2.5 font-mono-tabular text-[13.5px] text-[var(--kc-text-primary)] placeholder:text-[var(--kc-text-muted)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--kc-border-panel)]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-4 py-2 text-[13px] font-medium text-[var(--kc-text-secondary)] transition-colors hover:text-[var(--kc-text-primary)] cursor-pointer"
          >
            Abbrechen
          </button>
          <button
            type="submit"
            data-testid="submit-base-data"
            className="rounded-xl bg-[var(--kc-accent-blue)] px-4 py-2 text-[13px] font-medium text-white shadow-sm transition-all hover:brightness-110 cursor-pointer"
          >
            Änderungen speichern
          </button>
        </div>
      </form>
  );
}

/* ============================================================================
   2. WACHE HINZUFUEGEN / BEARBEITEN MODAL
   ============================================================================ */

export interface StationSavePayload {
  id?: string;
  name: string;
  level: number;
  category: string;
  org: StationOrgId;
}

interface StationEditorModalProps {
  open: boolean;
  onClose: () => void;
  initialStation: ParsedStationItem | null;
  onSave: (data: StationSavePayload) => void;
}

export function StationEditorModal({
  open,
  onClose,
  initialStation,
  onSave,
}: StationEditorModalProps) {
  const isEditing = initialStation !== null;
  return (
    <EditorModalShell
      open={open}
      onClose={onClose}
      title={isEditing ? 'Wache bearbeiten' : 'Neue Wache hinzufügen'}
      subtitle={
        isEditing
          ? 'Name, Ausbaustufe, Kategorie und Organisation der Wache aktualisieren.'
          : 'Erstelle eine neue Wache im aktiven Leitstellen-Slot.'
      }
      icon={
        <Building2
          className="h-4.5 w-4.5 text-[var(--kc-accent-blue)]"
          strokeWidth={1.75}
        />
      }
      testId="modal-station-editor"
    >
      {open && (
        <StationEditorForm
          key={initialStation?.id ?? 'new-station'}
          initialStation={initialStation}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </EditorModalShell>
  );
}

function StationEditorForm({
  initialStation,
  onClose,
  onSave,
}: Omit<StationEditorModalProps, 'open'>) {
  const isEditing = initialStation !== null;

  const initialCategory = (() => {
    if (!initialStation) return 'Feuer- und Rettungswache';
    const normalizedCat =
      initialStation.category === 'Feuer- & Rettungswache'
        ? 'Feuer- und Rettungswache'
        : initialStation.category;
    return (STATION_CATEGORY_OPTIONS as readonly string[]).includes(normalizedCat)
      ? normalizedCat
      : 'Sonstige Wache';
  })();

  const [name, setName] = useState(initialStation?.name ?? '');
  const [level, setLevel] = useState(
    initialStation && initialStation.level !== null
      ? String(initialStation.level)
      : '1'
  );
  const [category, setCategory] = useState<string>(initialCategory);
  const [org, setOrg] = useState<StationOrgId>(initialStation?.org ?? 'fw_rd');
  const [error, setError] = useState<string | null>(null);

  const handleCategoryChange = (nextCategory: string) => {
    setCategory(nextCategory);
    if (!isEditing) {
      setOrg(inferOrgFromCategory(nextCategory));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Bitte gib einen Wachennamen ein.');
      return;
    }
    const parsedLevel = Math.max(1, Math.round(Number(level) || 1));

    onSave({
      id: initialStation?.id,
      name: trimmed,
      level: parsedLevel,
      category,
      org,
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="editor-station-name"
            className="block text-[12.5px] font-medium text-[var(--kc-text-primary)]"
          >
            Wachenname
          </label>
          <input
            id="editor-station-name"
            data-testid="input-station-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
            placeholder="z. B. Feuer- und Rettungswache Nord"
            className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3.5 py-2.5 text-[13.5px] text-[var(--kc-text-primary)] placeholder:text-[var(--kc-text-muted)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
          />
          {error && <p className="text-[12px] text-[#EF4444]">{error}</p>}
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="editor-station-level"
              className="block text-[12.5px] font-medium text-[var(--kc-text-primary)]"
            >
              Wachenlevel
            </label>
            <input
              id="editor-station-level"
              data-testid="input-station-level"
              type="number"
              min={1}
              max={99}
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3.5 py-2.5 font-mono-tabular text-[13.5px] text-[var(--kc-text-primary)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="editor-station-category"
              className="block text-[12.5px] font-medium text-[var(--kc-text-primary)]"
            >
              Kategorie
            </label>
            <select
              id="editor-station-category"
              data-testid="select-station-category"
              value={category}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3 py-2.5 text-[13.5px] text-[var(--kc-text-primary)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
            >
              {STATION_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="editor-station-org"
            className="block text-[12.5px] font-medium text-[var(--kc-text-primary)]"
          >
            Organisation
          </label>
          <select
            id="editor-station-org"
            data-testid="select-station-org"
            value={org}
            onChange={(e) => setOrg(e.target.value as StationOrgId)}
            className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3 py-2.5 text-[13.5px] text-[var(--kc-text-primary)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
          >
            {STATION_ORG_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--kc-border-panel)]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-4 py-2 text-[13px] font-medium text-[var(--kc-text-secondary)] transition-colors hover:text-[var(--kc-text-primary)] cursor-pointer"
          >
            Abbrechen
          </button>
          <button
            type="submit"
            data-testid="submit-station"
            className="rounded-xl bg-[var(--kc-accent-blue)] px-4 py-2 text-[13px] font-medium text-white shadow-sm transition-all hover:brightness-110 cursor-pointer"
          >
            {isEditing ? 'Änderungen speichern' : 'Wache hinzufügen'}
          </button>
        </div>
      </form>
  );
}

/* ============================================================================
   3. FAHRZEUG & MODULE HINZUFUEGEN / BEARBEITEN MODAL
   ============================================================================ */

export interface VehicleSavePayload {
  id?: string;
  callsign: string;
  typeCode: string;
  org: VehicleOrgId;
  status: string;
  stationId: string | null;
  modules: string[];
  isCustomNamed: boolean;
}

interface VehicleEditorModalProps {
  open: boolean;
  onClose: () => void;
  stations: ParsedStationItem[];
  defaultStationId: string | null;
  initialVehicle: ParsedVehicleItem | null;
  onSave: (data: VehicleSavePayload) => void;
}

export function VehicleEditorModal({
  open,
  onClose,
  stations,
  defaultStationId,
  initialVehicle,
  onSave,
}: VehicleEditorModalProps) {
  const isEditing = initialVehicle !== null;

  return (
    <EditorModalShell
      open={open}
      onClose={onClose}
      title={isEditing ? 'Fahrzeug bearbeiten' : 'Neues Fahrzeug hinzufügen'}
      subtitle={
        isEditing
          ? 'Funkrufname, Typ, Status, Wachenzuordnung und Module anpassen.'
          : 'Fahrzeug direkt einer Wache zuordnen und bei Bedarf mit Modulen ausstatten.'
      }
      icon={<Truck className="h-4.5 w-4.5 text-[#10B981]" strokeWidth={1.75} />}
      testId="modal-vehicle-editor"
    >
      {open && (
        <VehicleEditorForm
          key={`${initialVehicle?.id ?? 'new-veh'}|${defaultStationId ?? ''}`}
          stations={stations}
          defaultStationId={defaultStationId}
          initialVehicle={initialVehicle}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </EditorModalShell>
  );
}

function VehicleEditorForm({
  stations,
  defaultStationId,
  initialVehicle,
  onClose,
  onSave,
}: Omit<VehicleEditorModalProps, 'open'>) {
  const isEditing = initialVehicle !== null;

  const targetStation =
    stations.find((s) => s.id === defaultStationId) ?? stations[0] ?? null;
  const fallbackOrg: VehicleOrgId =
    targetStation && targetStation.org !== 'fw_rd' ? targetStation.org : 'fw';
  const fallbackType =
    fallbackOrg === 'rd'
      ? 'RTW'
      : fallbackOrg === 'pol'
        ? 'FuStW'
        : 'HLF 20';

  const initialIsPreset = initialVehicle
    ? (VEHICLE_TYPE_PRESETS as readonly string[]).includes(initialVehicle.typeCode)
    : true;

  const [callsign, setCallsign] = useState(initialVehicle?.callsign ?? '');
  const [selectedType, setSelectedType] = useState<string>(
    initialVehicle
      ? initialIsPreset
        ? initialVehicle.typeCode
        : CUSTOM_TYPE_SENTINEL
      : fallbackType
  );
  const [customType, setCustomType] = useState(
    initialVehicle && !initialIsPreset ? initialVehicle.typeCode : ''
  );
  const [org, setOrg] = useState<VehicleOrgId>(
    initialVehicle?.org ?? fallbackOrg
  );
  const [status, setStatus] = useState(initialVehicle?.status || '2');
  const [stationId, setStationId] = useState<string>(
    initialVehicle ? (initialVehicle.stationId ?? '') : (targetStation?.id ?? '')
  );
  const [modules, setModules] = useState<string[]>(
    initialVehicle && Array.isArray(initialVehicle.modules)
      ? [...initialVehicle.modules]
      : []
  );
  const [customModuleInput, setCustomModuleInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleTypeSelectChange = (value: string) => {
    setSelectedType(value);
    if (!isEditing && value !== CUSTOM_TYPE_SENTINEL) {
      const inferred = inferOrgFromVehicleType(value);
      if (inferred) setOrg(inferred);
    }
  };

  const toggleSuggestedModule = (modName: string) => {
    setModules((prev) =>
      prev.includes(modName)
        ? prev.filter((m) => m !== modName)
        : [...prev, modName]
    );
  };

  const handleAddCustomModule = () => {
    const trimmed = customModuleInput.trim();
    if (!trimmed) return;
    setModules((prev) =>
      prev.some((m) => m.toLowerCase() === trimmed.toLowerCase())
        ? prev
        : [...prev, trimmed]
    );
    setCustomModuleInput('');
  };

  const handleRemoveModule = (modName: string) => {
    setModules((prev) => prev.filter((m) => m !== modName));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCallsign = callsign.trim();
    if (!trimmedCallsign) {
      setError('Bitte gib einen Funkrufnamen oder eine Bezeichnung ein.');
      return;
    }

    const finalType =
      selectedType === CUSTOM_TYPE_SENTINEL
        ? customType.trim()
        : selectedType;

    if (!finalType) {
      setError('Bitte gib einen Fahrzeugtyp ein.');
      return;
    }

    const isCustom = selectedType === CUSTOM_TYPE_SENTINEL;

    onSave({
      id: initialVehicle?.id,
      callsign: trimmedCallsign,
      typeCode: finalType,
      org,
      status: status.slice(0, 1) || '2',
      stationId: stationId || null,
      modules,
      isCustomNamed: isCustom,
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="editor-vehicle-callsign"
            className="block text-[12.5px] font-medium text-[var(--kc-text-primary)]"
          >
            Funkrufname / Bezeichnung
          </label>
          <input
            id="editor-vehicle-callsign"
            data-testid="input-vehicle-callsign"
            type="text"
            value={callsign}
            onChange={(e) => {
              setCallsign(e.target.value);
              if (error) setError(null);
            }}
            placeholder="z. B. Florian Beckum 1 HLF20 1"
            className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3.5 py-2.5 text-[13.5px] text-[var(--kc-text-primary)] placeholder:text-[var(--kc-text-muted)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
          />
          {error && <p className="text-[12px] text-[#EF4444]">{error}</p>}
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="editor-vehicle-type"
              className="block text-[12.5px] font-medium text-[var(--kc-text-primary)]"
            >
              Fahrzeugtyp
            </label>
            <select
              id="editor-vehicle-type"
              data-testid="select-vehicle-type"
              value={selectedType}
              onChange={(e) => handleTypeSelectChange(e.target.value)}
              className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3 py-2.5 text-[13.5px] text-[var(--kc-text-primary)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
            >
              {VEHICLE_TYPE_PRESETS.map((preset) => (
                <option key={preset} value={preset}>
                  {preset}
                </option>
              ))}
              <option value={CUSTOM_TYPE_SENTINEL}>
                Eigener Fahrzeugtyp (Freitext)
              </option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="editor-vehicle-org"
              className="block text-[12.5px] font-medium text-[var(--kc-text-primary)]"
            >
              Organisation
            </label>
            <select
              id="editor-vehicle-org"
              data-testid="select-vehicle-org"
              value={org}
              onChange={(e) => setOrg(e.target.value as VehicleOrgId)}
              className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3 py-2.5 text-[13.5px] text-[var(--kc-text-primary)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
            >
              {VEHICLE_ORG_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedType === CUSTOM_TYPE_SENTINEL && (
          <div className="space-y-1.5">
            <label
              htmlFor="editor-vehicle-custom-type"
              className="block text-[12.5px] font-medium text-[var(--kc-text-primary)]"
            >
              Eigener Fahrzeugtyp
            </label>
            <input
              id="editor-vehicle-custom-type"
              data-testid="input-vehicle-custom-type"
              type="text"
              value={customType}
              onChange={(e) => {
                setCustomType(e.target.value);
                if (error) setError(null);
              }}
              placeholder="z. B. WLF mit AB-Atemschutz"
              className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3.5 py-2.5 text-[13.5px] text-[var(--kc-text-primary)] placeholder:text-[var(--kc-text-muted)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="editor-vehicle-status"
              className="block text-[12.5px] font-medium text-[var(--kc-text-primary)]"
            >
              FMS Status
            </label>
            <select
              id="editor-vehicle-status"
              data-testid="select-vehicle-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3 py-2.5 text-[13.5px] text-[var(--kc-text-primary)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
            >
              {FMS_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="editor-vehicle-station"
              className="block text-[12.5px] font-medium text-[var(--kc-text-primary)]"
            >
              Zugeordnete Wache
            </label>
            <select
              id="editor-vehicle-station"
              data-testid="select-vehicle-station"
              value={stationId}
              onChange={(e) => setStationId(e.target.value)}
              className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3 py-2.5 text-[13.5px] text-[var(--kc-text-primary)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
            >
              {stations.length === 0 && (
                <option value="">Nicht zugeordnet</option>
              )}
              {stations.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
              {stations.length > 0 && (
                <option value="">Nicht zugeordnet</option>
              )}
            </select>
          </div>
        </div>

        {/* Fahrzeugmodule */}
        <div className="space-y-3 rounded-2xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)]/65 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--kc-text-primary)]">
              <Cpu className="h-3.5 w-3.5 text-[var(--kc-accent-blue)]" strokeWidth={1.75} />
              <span>Fahrzeugmodule</span>
            </span>
            <span className="font-mono-tabular text-[11px] text-[var(--kc-text-muted)]">
              {modules.length} aktiv
            </span>
          </div>

          {/* Assigned module chips with single-click X removal */}
          {modules.length > 0 && (
            <div
              data-testid="active-vehicle-modules"
              className="flex flex-wrap items-center gap-1.5"
            >
              {modules.map((mod) => (
                <span
                  key={mod}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--kc-accent-blue)]/35 bg-[var(--kc-accent-blue)]/14 pl-2.5 pr-1 py-1 text-[11.5px] font-medium text-[var(--kc-text-primary)]"
                >
                  <span>{mod}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveModule(mod)}
                    aria-label={`Modul ${mod} entfernen`}
                    className="inline-flex h-4.5 w-4.5 items-center justify-center rounded-md text-[var(--kc-text-secondary)] transition-colors hover:bg-[var(--kc-surface-card)] hover:text-[#EF4444] cursor-pointer"
                  >
                    <X className="h-3 w-3" strokeWidth={2} />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Quick-add suggestions */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-[var(--kc-text-muted)]">
              Vorschläge per Klick hinzufügen oder abwählen:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {VEHICLE_MODULE_SUGGESTIONS.map((suggestion) => {
                const active = modules.includes(suggestion);
                return (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => toggleSuggestedModule(suggestion)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11.5px] font-medium transition-colors cursor-pointer',
                      active
                        ? 'border-[#10B981]/40 bg-[#10B981]/14 text-[#10B981]'
                        : 'border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)] text-[var(--kc-text-secondary)] hover:border-[var(--kc-border-strong)] hover:text-[var(--kc-text-primary)]'
                    )}
                  >
                    {active ? (
                      <Check className="h-3 w-3 shrink-0" strokeWidth={2.2} />
                    ) : (
                      <Plus className="h-3 w-3 shrink-0" strokeWidth={2} />
                    )}
                    <span>{suggestion}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom module free-text input */}
          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              data-testid="input-custom-module"
              value={customModuleInput}
              onChange={(e) => setCustomModuleInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustomModule();
                }
              }}
              placeholder="Eigenes Modul eingeben ..."
              className="min-w-0 flex-1 rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)] px-3 py-1.5 text-[12.5px] text-[var(--kc-text-primary)] placeholder:text-[var(--kc-text-muted)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
            />
            <button
              type="button"
              data-testid="btn-add-custom-module"
              onClick={handleAddCustomModule}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-bg-canvas)] px-3 py-1.5 text-[12px] font-medium text-[var(--kc-text-primary)] transition-colors hover:border-[var(--kc-accent-blue)] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Eigenes Modul</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--kc-border-panel)]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-4 py-2 text-[13px] font-medium text-[var(--kc-text-secondary)] transition-colors hover:text-[var(--kc-text-primary)] cursor-pointer"
          >
            Abbrechen
          </button>
          <button
            type="submit"
            data-testid="submit-vehicle"
            className="rounded-xl bg-[var(--kc-accent-blue)] px-4 py-2 text-[13px] font-medium text-white shadow-sm transition-all hover:brightness-110 cursor-pointer"
          >
            {isEditing ? 'Änderungen speichern' : 'Fahrzeug hinzufügen'}
          </button>
        </div>
      </form>
  );
}
