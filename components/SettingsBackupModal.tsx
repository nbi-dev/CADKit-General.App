'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Database,
  Download,
  FileJson,
  HardDrive,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import {
  applySelectiveBackup,
  buildSelectiveBackup,
  clearAllCadkitData,
  clearStorageSection,
  downloadBackupJson,
  formatBackupFilename,
  formatBytesKb,
  inspectCurrentStorage,
  parseAndValidateBackup,
  type BackupMinitoolKey,
  type BackupPreview,
  type CadkitBackupPayload,
  type SlotImportMode,
  type StorageInventory,
} from '@/lib/backupManager';
import {
  CADKIT_DATA_UPDATED_EVENT,
  type DispatchSlotId,
} from '@/lib/workspaceSchema';
import { HoldToDeleteButton } from '@/components/HoldToDeleteButton';
import { cn } from '@/lib/utils';

type SettingsTabId = 'export' | 'import' | 'storage';

function formatBackupTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

interface SettingsBackupModalProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsBackupModal({ open, onClose }: SettingsBackupModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTabId>('export');
  const [inventory, setInventory] = useState<StorageInventory | null>(null);

  // Tab 1: Export selection state
  const [exportSlots, setExportSlots] = useState<DispatchSlotId[]>([]);
  const [exportMinitools, setExportMinitools] = useState<BackupMinitoolKey[]>([]);
  const [exportSettings, setExportSettings] = useState<boolean>(true);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  // Tab 2: Import state
  const [isDragging, setIsDragging] = useState(false);
  const [importFilename, setImportFilename] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [parsedPayload, setParsedPayload] = useState<CadkitBackupPayload | null>(null);
  const [importPreview, setImportPreview] = useState<BackupPreview | null>(null);
  const [importSlots, setImportSlots] = useState<DispatchSlotId[]>([]);
  const [importMinitools, setImportMinitools] = useState<BackupMinitoolKey[]>([]);
  const [importSettings, setImportSettings] = useState<boolean>(false);
  const [slotImportMode, setSlotImportMode] = useState<SlotImportMode>('overwrite');

  // Tab 3: Storage feedback
  const [storageFeedback, setStorageFeedback] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshInventory = useCallback((resetExportSelection: boolean) => {
    const next = inspectCurrentStorage();
    setInventory(next);
    if (resetExportSelection) {
      setExportSlots(next.slots.filter((s) => s.occupied).map((s) => s.id));
      setExportMinitools(next.minitools.filter((m) => m.hasData).map((m) => m.id));
      setExportSettings(true);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      setExportFeedback(null);
      setStorageFeedback(null);
      refreshInventory(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open, refreshInventory]);

  // Keep inventory live whenever data changes
  useEffect(() => {
    if (!open) return;
    const handleSync = () => {
      refreshInventory(false);
    };
    window.addEventListener(CADKIT_DATA_UPDATED_EVENT, handleSync);
    return () => {
      window.removeEventListener(CADKIT_DATA_UPDATED_EVENT, handleSync);
    };
  }, [open, refreshInventory]);

  // Close on Escape and lock body scroll while open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  // Tab 1 helpers
  const toggleExportSlot = (slotId: DispatchSlotId) => {
    setExportFeedback(null);
    setExportSlots((prev) =>
      prev.includes(slotId) ? prev.filter((id) => id !== slotId) : [...prev, slotId]
    );
  };

  const toggleExportMinitool = (toolId: BackupMinitoolKey) => {
    setExportFeedback(null);
    setExportMinitools((prev) =>
      prev.includes(toolId) ? prev.filter((id) => id !== toolId) : [...prev, toolId]
    );
  };

  const handleSelectAllExport = () => {
    if (!inventory) return;
    setExportFeedback(null);
    setExportSlots(inventory.slots.filter((s) => s.occupied).map((s) => s.id));
    setExportMinitools(inventory.minitools.filter((m) => m.hasData).map((m) => m.id));
    setExportSettings(true);
  };

  const handleClearAllExport = () => {
    setExportFeedback(null);
    setExportSlots([]);
    setExportMinitools([]);
    setExportSettings(false);
  };

  const exportSelectedCount =
    exportSlots.length + exportMinitools.length + (exportSettings ? 1 : 0);

  const handleExportDownload = () => {
    if (exportSelectedCount === 0) return;
    const payload = buildSelectiveBackup({
      slots: exportSlots,
      minitools: exportMinitools,
      includeSettings: exportSettings,
    });
    downloadBackupJson(payload);
    const filename = formatBackupFilename();
    setExportFeedback(
      `Sicherung ${filename} mit ${payload.includedSections.length} ${
        payload.includedSections.length === 1 ? 'Bereich' : 'Bereichen'
      } wurde exportiert.`
    );
  };

  // Tab 2 helpers
  const resetImportState = () => {
    setImportFilename(null);
    setImportError(null);
    setImportSuccess(null);
    setParsedPayload(null);
    setImportPreview(null);
    setImportSlots([]);
    setImportMinitools([]);
    setImportSettings(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const processBackupFile = (file: File) => {
    setImportError(null);
    setImportSuccess(null);
    setImportFilename(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const validation = parseAndValidateBackup(content);
      if (!validation.ok) {
        setParsedPayload(null);
        setImportPreview(null);
        setImportError(validation.error);
        return;
      }

      setParsedPayload(validation.payload);
      setImportPreview(validation.preview);
      setImportSlots(validation.preview.slots.map((s) => s.id));
      setImportMinitools(validation.preview.minitools.map((m) => m.id));
      setImportSettings(validation.preview.hasSettings);
    };
    reader.onerror = () => {
      setParsedPayload(null);
      setImportPreview(null);
      setImportError('Die ausgewählte Datei konnte nicht gelesen werden.');
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processBackupFile(file);
    }
  };

  const handleDropFile = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processBackupFile(file);
    }
  };

  const toggleImportSlot = (slotId: DispatchSlotId) => {
    setImportSuccess(null);
    setImportSlots((prev) =>
      prev.includes(slotId) ? prev.filter((id) => id !== slotId) : [...prev, slotId]
    );
  };

  const toggleImportMinitool = (toolId: BackupMinitoolKey) => {
    setImportSuccess(null);
    setImportMinitools((prev) =>
      prev.includes(toolId) ? prev.filter((id) => id !== toolId) : [...prev, toolId]
    );
  };

  const importSelectedCount =
    importSlots.length + importMinitools.length + (importSettings ? 1 : 0);

  const handleExecuteImport = () => {
    if (!parsedPayload || importSelectedCount === 0) return;
    const summary = applySelectiveBackup(
      parsedPayload,
      {
        slots: importSlots,
        minitools: importMinitools,
        includeSettings: importSettings,
      },
      slotImportMode
    );
    setImportSuccess(summary.message);
    refreshInventory(false);
  };

  // Tab 3 helpers
  const occupiedSlotsCount =
    inventory?.slots.filter((s) => s.occupied).length ?? 0;
  const occupiedToolsCount =
    inventory?.minitools.filter((m) => m.hasData).length ?? 0;

  const tabs: Array<{
    id: SettingsTabId;
    label: string;
    mobileLabel: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }> = [
    { id: 'export', label: 'Exportieren', mobileLabel: 'Export', icon: Download },
    { id: 'import', label: 'Importieren', mobileLabel: 'Import', icon: Upload },
    { id: 'storage', label: 'Speicher verwalten', mobileLabel: 'Speicher', icon: HardDrive },
  ];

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
          className="fixed inset-0 z-[1040] flex items-center justify-center bg-black/65 backdrop-blur-md p-0 sm:p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Einstellungen und Datensicherung"
            data-testid="settings-backup-modal"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="flex h-[100dvh] sm:h-auto sm:max-h-[88vh] w-full sm:max-w-2xl flex-col overflow-hidden rounded-none sm:rounded-2xl border-0 sm:border border-[var(--kc-border-strong)] bg-[var(--kc-bg-canvas)] shadow-[0_28px_80px_rgba(0,0,0,0.62)]"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[var(--kc-border-panel)] px-5 py-4 shrink-0">
              <div className="flex items-start gap-3 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] text-[var(--kc-accent-blue)]">
                  <Settings className="h-4.5 w-4.5" strokeWidth={1.75} />
                </span>
                <div className="min-w-0">
                  <h2 className="text-[16px] sm:text-[17px] font-semibold tracking-tight text-[var(--kc-text-primary)] truncate">
                    Einstellungen &amp; Datensicherung
                  </h2>
                  <p className="mt-0.5 text-[12px] text-[var(--kc-text-secondary)]">
                    Selektives JSON-Backup, Wiederherstellung und lokale Speicherverwaltung für alle CADKit-Bereiche.
                  </p>
                </div>
              </div>

              <button
                type="button"
                data-testid="settings-modal-close"
                onClick={onClose}
                aria-label="Einstellungen schließen"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] text-[var(--kc-text-secondary)] transition-colors hover:text-[var(--kc-text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            {/* 3-Tab Segmented Navigation */}
            <div className="border-b border-[var(--kc-border-panel)] px-4 sm:px-5 py-3 shrink-0 bg-[var(--kc-surface-card)]/40">
              <div
                role="tablist"
                aria-label="Datensicherung Bereiche"
                className="grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-segmented)] p-1"
              >
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      data-testid={`settings-tab-${tab.id}`}
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        'inline-flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 sm:px-3 py-2 text-[11.5px] sm:text-[12.5px] font-semibold transition-all cursor-pointer whitespace-nowrap',
                        active
                          ? 'bg-[var(--kc-tab-active-bg)] text-[var(--kc-tab-active-text)] shadow-xs'
                          : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                      )}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                      <span className="hidden sm:inline truncate">{tab.label}</span>
                      <span className="sm:hidden truncate">{tab.mobileLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Tab Content */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-5">
              {/* ============================================================
                  TAB 1: EXPORTIEREN
                 ============================================================ */}
              {activeTab === 'export' && inventory && (
                <div data-testid="settings-panel-export" className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[12.5px] text-[var(--kc-text-secondary)]">
                      Wähle genau aus, welche Leitstellen-Slots, Minitools und App Einstellungen gesichert werden sollen.
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        data-testid="settings-export-select-all"
                        onClick={handleSelectAllExport}
                        className="rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--kc-text-primary)] transition-colors hover:border-[var(--kc-accent-blue)] cursor-pointer"
                      >
                        Alles auswählen
                      </button>
                      <button
                        type="button"
                        data-testid="settings-export-clear-all"
                        onClick={handleClearAllExport}
                        className="rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--kc-text-secondary)] transition-colors hover:text-[var(--kc-text-primary)] cursor-pointer"
                      >
                        Auswahl aufheben
                      </button>
                    </div>
                  </div>

                  {/* Slots Group */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--kc-text-muted)]">
                      <Database className="h-3.5 w-3.5 text-[var(--kc-accent-blue)]" strokeWidth={1.75} />
                      <span>Leitstellen-Slots (1 bis 5)</span>
                    </div>
                    <div className="space-y-1.5">
                      {inventory.slots.map((slot) => {
                        const checked = exportSlots.includes(slot.id);
                        return (
                          <label
                            key={slot.id}
                            className={cn(
                              'flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors',
                              slot.occupied
                                ? checked
                                  ? 'border-[var(--kc-accent-blue)]/45 bg-[var(--kc-accent-blue)]/8 cursor-pointer'
                                  : 'border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] hover:border-[var(--kc-border-strong)] cursor-pointer'
                                : 'border-[var(--kc-border-panel)]/60 bg-[var(--kc-surface-card)]/40 opacity-60 cursor-not-allowed'
                            )}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={!slot.occupied}
                                onChange={() => toggleExportSlot(slot.id)}
                                className="h-4 w-4 rounded border-[var(--kc-border-strong)] accent-[var(--kc-accent-blue)] cursor-pointer disabled:cursor-not-allowed"
                              />
                              <span className="text-[13px] font-medium text-[var(--kc-text-primary)] truncate">
                                {slot.statusLabel}
                              </span>
                            </span>
                            <span className="shrink-0 font-mono-tabular text-[11px] text-[var(--kc-text-muted)]">
                              {slot.occupied ? formatBytesKb(slot.sizeBytes) : 'Leer'}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Minitools Group */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--kc-text-muted)]">
                      <Wrench className="h-3.5 w-3.5 text-[#10B981]" strokeWidth={1.75} />
                      <span>Minitools</span>
                    </div>
                    <div className="space-y-1.5">
                      {inventory.minitools.map((tool) => {
                        const checked = exportMinitools.includes(tool.id);
                        return (
                          <label
                            key={tool.id}
                            className={cn(
                              'flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors',
                              tool.hasData
                                ? checked
                                  ? 'border-[var(--kc-accent-blue)]/45 bg-[var(--kc-accent-blue)]/8 cursor-pointer'
                                  : 'border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] hover:border-[var(--kc-border-strong)] cursor-pointer'
                                : 'border-[var(--kc-border-panel)]/60 bg-[var(--kc-surface-card)]/40 opacity-60 cursor-not-allowed'
                            )}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={!tool.hasData}
                                onChange={() => toggleExportMinitool(tool.id)}
                                className="h-4 w-4 rounded border-[var(--kc-border-strong)] accent-[var(--kc-accent-blue)] cursor-pointer disabled:cursor-not-allowed"
                              />
                              <span className="min-w-0">
                                <span className="block text-[13px] font-medium text-[var(--kc-text-primary)] truncate">
                                  {tool.label}
                                </span>
                                <span className="block text-[11.5px] text-[var(--kc-text-muted)] truncate">
                                  {tool.detailText}
                                </span>
                              </span>
                            </span>
                            <span className="shrink-0 font-mono-tabular text-[11px] text-[var(--kc-text-muted)]">
                              {tool.hasData ? formatBytesKb(tool.sizeBytes) : 'Leer'}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* App Settings */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--kc-text-muted)]">
                      <SlidersHorizontal className="h-3.5 w-3.5 text-[#F59E0B]" strokeWidth={1.75} />
                      <span>App Einstellungen</span>
                    </div>
                    <label
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors cursor-pointer',
                        exportSettings
                          ? 'border-[var(--kc-accent-blue)]/45 bg-[var(--kc-accent-blue)]/8'
                          : 'border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] hover:border-[var(--kc-border-strong)]'
                      )}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={exportSettings}
                          onChange={(e) => {
                            setExportFeedback(null);
                            setExportSettings(e.target.checked);
                          }}
                          className="h-4 w-4 rounded border-[var(--kc-border-strong)] accent-[var(--kc-accent-blue)] cursor-pointer"
                        />
                        <span className="min-w-0">
                          <span className="block text-[13px] font-medium text-[var(--kc-text-primary)]">
                            {inventory.settings.label}
                          </span>
                          <span className="block text-[11.5px] text-[var(--kc-text-muted)] truncate">
                            {inventory.settings.detailText}
                          </span>
                        </span>
                      </span>
                      <span className="shrink-0 font-mono-tabular text-[11px] text-[var(--kc-text-muted)]">
                        {formatBytesKb(inventory.settings.sizeBytes)}
                      </span>
                    </label>
                  </div>

                  {exportFeedback && (
                    <div
                      data-testid="settings-export-feedback"
                      className="flex items-start gap-2 rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 px-3.5 py-2.5 text-[12.5px] text-[#10B981]"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.85} />
                      <span className="font-medium">{exportFeedback}</span>
                    </div>
                  )}

                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between pt-2 border-t border-[var(--kc-border-panel)]">
                    <span className="text-[12px] text-[var(--kc-text-muted)]">
                      {exportSelectedCount}{' '}
                      {exportSelectedCount === 1 ? 'Bereich' : 'Bereiche'} ausgewählt
                    </span>
                    <button
                      type="button"
                      data-testid="settings-export-download-btn"
                      disabled={exportSelectedCount === 0}
                      onClick={handleExportDownload}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--kc-accent-blue)] px-4 py-2.5 text-[13px] font-medium text-white shadow-sm transition-all hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Download className="h-4 w-4" strokeWidth={1.8} />
                      <span>Auswahl als JSON exportieren</span>
                    </button>
                  </div>
                </div>
              )}

              {/* ============================================================
                  TAB 2: IMPORTIEREN
                 ============================================================ */}
              {activeTab === 'import' && (
                <div data-testid="settings-panel-import" className="space-y-4">
                  {/* Dropzone & File Picker */}
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDropFile}
                    className={cn(
                      'rounded-2xl border-2 border-dashed p-5 text-center transition-colors',
                      isDragging
                        ? 'border-[var(--kc-accent-blue)] bg-[var(--kc-accent-blue)]/10'
                        : 'border-[var(--kc-border-strong)] bg-[var(--kc-surface-card)]/60 hover:border-[var(--kc-accent-blue)]/60'
                    )}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,application/json"
                      data-testid="settings-import-file-input"
                      onChange={handleFileInputChange}
                      className="hidden"
                    />
                    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)] text-[var(--kc-accent-blue)]">
                      <FileJson className="h-5 w-5" strokeWidth={1.7} />
                    </div>
                    <p className="mt-3 text-[13.5px] font-semibold text-[var(--kc-text-primary)]">
                      {importFilename
                        ? `Geladene Datei: ${importFilename}`
                        : 'CADKit JSON-Sicherungsdatei hier ablegen'}
                    </p>
                    <p className="mt-1 text-[12px] text-[var(--kc-text-secondary)]">
                      Die Datei wird zuerst geprüft und als Vorschau angezeigt, bevor Daten übernommen werden.
                    </p>
                    <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-bg-canvas)] px-3.5 py-2 text-[12.5px] font-medium text-[var(--kc-text-primary)] transition-colors hover:border-[var(--kc-accent-blue)] cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5" strokeWidth={1.8} />
                        <span>JSON-Datei auswählen</span>
                      </button>
                      {importFilename && (
                        <button
                          type="button"
                          onClick={resetImportState}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3 py-2 text-[12px] font-medium text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)] cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                          <span>Zurücksetzen</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Validation Error */}
                  {importError && (
                    <div
                      role="alert"
                      data-testid="settings-import-error"
                      className="flex items-start gap-2.5 rounded-xl border border-[#DC2626]/35 bg-[#DC2626]/10 px-3.5 py-3 text-[12.5px] text-[#EF4444]"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.85} />
                      <span className="font-medium">{importError}</span>
                    </div>
                  )}

                  {/* Validated Preview & Selective Checkboxes */}
                  {importPreview && parsedPayload && (
                    <div
                      data-testid="settings-import-preview"
                      className="space-y-4 rounded-2xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)]/55 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--kc-border-panel)] pb-3">
                        <div className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-[#10B981]" strokeWidth={2.2} />
                          <span className="text-[13.5px] font-semibold text-[var(--kc-text-primary)]">
                            Gültige CADKit-Sicherung erkannt
                          </span>
                        </div>
                        <span className="font-mono-tabular text-[11.5px] text-[var(--kc-text-muted)]">
                          Export vom {formatBackupTimestamp(importPreview.exportedAt)}
                        </span>
                      </div>

                      {/* Found Slots */}
                      {importPreview.slots.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--kc-text-muted)]">
                            Gefundene Leitstellen-Slots
                          </div>
                          <div className="space-y-1.5">
                            {importPreview.slots.map((slot) => {
                              const checked = importSlots.includes(slot.id);
                              return (
                                <label
                                  key={slot.id}
                                  className={cn(
                                    'flex items-center justify-between gap-3 rounded-xl border px-3 py-2 cursor-pointer transition-colors',
                                    checked
                                      ? 'border-[var(--kc-accent-blue)]/45 bg-[var(--kc-accent-blue)]/8'
                                      : 'border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)]'
                                  )}
                                >
                                  <span className="flex items-center gap-2.5 min-w-0">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => toggleImportSlot(slot.id)}
                                      className="h-4 w-4 rounded accent-[var(--kc-accent-blue)] cursor-pointer"
                                    />
                                    <span className="text-[12.5px] font-medium text-[var(--kc-text-primary)] truncate">
                                      Slot {slot.slotNumber}: {slot.name} ({slot.stationCount}{' '}
                                      {slot.stationCount === 1 ? 'Wache' : 'Wachen'}, {slot.vehicleCount}{' '}
                                      {slot.vehicleCount === 1 ? 'Fahrzeug' : 'Fahrzeuge'})
                                    </span>
                                  </span>
                                </label>
                              );
                            })}
                          </div>

                          {/* Slot Placement Mode */}
                          <div className="mt-2.5 space-y-1.5 rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)] p-3">
                            <div className="text-[11.5px] font-semibold text-[var(--kc-text-primary)]">
                              Ziel für ausgewählte Slots:
                            </div>
                            <label className="flex items-start gap-2 text-[12px] text-[var(--kc-text-secondary)] cursor-pointer">
                              <input
                                type="radio"
                                name="slot-import-mode"
                                value="overwrite"
                                data-testid="radio-slot-overwrite"
                                checked={slotImportMode === 'overwrite'}
                                onChange={() => setSlotImportMode('overwrite')}
                                className="mt-0.5 accent-[var(--kc-accent-blue)] cursor-pointer"
                              />
                              <span>
                                Auf ursprüngliche Slots schreiben (überschreibt gewählte Slots)
                              </span>
                            </label>
                            <label className="flex items-start gap-2 text-[12px] text-[var(--kc-text-secondary)] cursor-pointer">
                              <input
                                type="radio"
                                name="slot-import-mode"
                                value="fill_empty"
                                data-testid="radio-slot-fill-empty"
                                checked={slotImportMode === 'fill_empty'}
                                onChange={() => setSlotImportMode('fill_empty')}
                                className="mt-0.5 accent-[var(--kc-accent-blue)] cursor-pointer"
                              />
                              <span>
                                In freie Slots einfügen (bestehende Slots behalten)
                              </span>
                            </label>
                          </div>
                        </div>
                      )}

                      {/* Found Minitools */}
                      {importPreview.minitools.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--kc-text-muted)]">
                            Gefundene Minitool-Bereiche
                          </div>
                          <div className="space-y-1.5">
                            {importPreview.minitools.map((tool) => {
                              const checked = importMinitools.includes(tool.id);
                              return (
                                <label
                                  key={tool.id}
                                  className={cn(
                                    'flex items-center justify-between gap-3 rounded-xl border px-3 py-2 cursor-pointer transition-colors',
                                    checked
                                      ? 'border-[var(--kc-accent-blue)]/45 bg-[var(--kc-accent-blue)]/8'
                                      : 'border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)]'
                                  )}
                                >
                                  <span className="flex items-center gap-2.5 min-w-0">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => toggleImportMinitool(tool.id)}
                                      className="h-4 w-4 rounded accent-[var(--kc-accent-blue)] cursor-pointer"
                                    />
                                    <span className="min-w-0">
                                      <span className="block text-[12.5px] font-medium text-[var(--kc-text-primary)]">
                                        {tool.label}
                                      </span>
                                      <span className="block text-[11px] text-[var(--kc-text-muted)]">
                                        {tool.detailText}
                                      </span>
                                    </span>
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Found Settings */}
                      {importPreview.hasSettings && (
                        <div className="space-y-2">
                          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--kc-text-muted)]">
                            App Einstellungen
                          </div>
                          <label
                            className={cn(
                              'flex items-center gap-2.5 rounded-xl border px-3 py-2 cursor-pointer transition-colors',
                              importSettings
                                ? 'border-[var(--kc-accent-blue)]/45 bg-[var(--kc-accent-blue)]/8'
                                : 'border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)]'
                            )}
                          >
                            <input
                              type="checkbox"
                              checked={importSettings}
                              onChange={(e) => {
                                setImportSuccess(null);
                                setImportSettings(e.target.checked);
                              }}
                              className="h-4 w-4 rounded accent-[var(--kc-accent-blue)] cursor-pointer"
                            />
                            <span className="min-w-0">
                              <span className="block text-[12.5px] font-medium text-[var(--kc-text-primary)]">
                                App Einstellungen
                              </span>
                              <span className="block text-[11px] text-[var(--kc-text-muted)]">
                                {importPreview.settingsDetail}
                              </span>
                            </span>
                          </label>
                        </div>
                      )}

                      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between pt-2 border-t border-[var(--kc-border-panel)]">
                        <span className="text-[12px] text-[var(--kc-text-muted)]">
                          {importSelectedCount}{' '}
                          {importSelectedCount === 1 ? 'Bereich' : 'Bereiche'} zum Import gewählt
                        </span>
                        <button
                          type="button"
                          data-testid="settings-import-confirm-btn"
                          disabled={importSelectedCount === 0}
                          onClick={handleExecuteImport}
                          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#10B981] px-4 py-2.5 text-[13px] font-medium text-white shadow-sm transition-all hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Upload className="h-4 w-4" strokeWidth={1.8} />
                          <span>Auswahl importieren</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Green Import Confirmation */}
                  {importSuccess && (
                    <div
                      data-testid="settings-import-success"
                      className="flex items-start gap-2.5 rounded-xl border border-[#10B981]/35 bg-[#10B981]/12 px-3.5 py-3 text-[12.5px] text-[#10B981]"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.85} />
                      <span className="font-medium">{importSuccess}</span>
                    </div>
                  )}
                </div>
              )}

              {/* ============================================================
                  TAB 3: SPEICHER VERWALTEN
                 ============================================================ */}
              {activeTab === 'storage' && inventory && (
                <div data-testid="settings-panel-storage" className="space-y-4">
                  {/* Usage Summary Card */}
                  <div className="rounded-2xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-0.5">
                      <div className="text-[11.5px] font-medium text-[var(--kc-text-muted)]">
                        Belegter lokaler Browser-Speicher
                      </div>
                      <div
                        data-testid="settings-storage-total-kb"
                        className="font-mono-tabular text-[24px] font-semibold tracking-tight text-[var(--kc-text-primary)]"
                      >
                        {inventory.totalKbFormatted}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[12px]">
                      <span className="rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)] px-2.5 py-1 font-mono-tabular text-[var(--kc-text-secondary)]">
                        {occupiedSlotsCount} / 5 Slots belegt
                      </span>
                      <span className="rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-bg-canvas)] px-2.5 py-1 font-mono-tabular text-[var(--kc-text-secondary)]">
                        {occupiedToolsCount}{' '}
                        {occupiedToolsCount === 1 ? 'Minitool' : 'Minitools'} aktiv
                      </span>
                    </div>
                  </div>

                  {storageFeedback && (
                    <div
                      data-testid="settings-storage-feedback"
                      className="flex items-start gap-2 rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 px-3.5 py-2.5 text-[12.5px] text-[#10B981]"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.85} />
                      <span className="font-medium">{storageFeedback}</span>
                    </div>
                  )}

                  {/* Dispatch Slots Management */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--kc-text-muted)]">
                      Leitstellen-Slots
                    </div>
                    <div className="space-y-1.5">
                      {inventory.slots.map((slot) => (
                        <div
                          key={slot.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium text-[var(--kc-text-primary)] truncate">
                              Slot {slot.slotNumber}: {slot.name}
                            </div>
                            <div className="font-mono-tabular text-[11px] text-[var(--kc-text-muted)] truncate">
                              {slot.occupied
                                ? `${slot.stationCount} ${
                                    slot.stationCount === 1 ? 'Wache' : 'Wachen'
                                  }, ${slot.vehicleCount} ${
                                    slot.vehicleCount === 1 ? 'Fahrzeug' : 'Fahrzeuge'
                                  } · ${formatBytesKb(slot.sizeBytes)}`
                                : 'Kein Speicher belegt'}
                            </div>
                          </div>

                          {slot.occupied ? (
                            <HoldToDeleteButton
                              data-testid={`settings-clear-${slot.id}`}
                              onConfirm={() => {
                                clearStorageSection(slot.id);
                                refreshInventory(false);
                                setStorageFeedback(
                                  `Slot ${slot.slotNumber} (${slot.name}) wurde geleert.`
                                );
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/10 px-2.5 py-1.5 text-[11.5px] font-medium text-[#EF4444] transition-colors hover:bg-[#DC2626]/18 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                              <span>Leeren</span>
                            </HoldToDeleteButton>
                          ) : (
                            <span className="text-[11.5px] font-medium text-[var(--kc-text-muted)]">
                              Leer
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Minitools Management */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--kc-text-muted)]">
                      Minitools &amp; Einstellungen
                    </div>
                    <div className="space-y-1.5">
                      {inventory.minitools.map((tool) => (
                        <div
                          key={tool.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium text-[var(--kc-text-primary)] truncate">
                              {tool.label}
                            </div>
                            <div className="text-[11px] text-[var(--kc-text-muted)] truncate">
                              {tool.hasData
                                ? `${tool.detailText} (${formatBytesKb(tool.sizeBytes)})`
                                : 'Leer'}
                            </div>
                          </div>

                          {tool.hasData ? (
                            <HoldToDeleteButton
                              data-testid={`settings-clear-${tool.id}`}
                              onConfirm={() => {
                                clearStorageSection(tool.id);
                                refreshInventory(false);
                                setStorageFeedback(
                                  `${tool.label} wurde zurückgesetzt.`
                                );
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/10 px-2.5 py-1.5 text-[11.5px] font-medium text-[#EF4444] transition-colors hover:bg-[#DC2626]/18 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                              <span>Zurücksetzen</span>
                            </HoldToDeleteButton>
                          ) : (
                            <span className="text-[11.5px] font-medium text-[var(--kc-text-muted)]">
                              Leer
                            </span>
                          )}
                        </div>
                      ))}

                      <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-card)] px-3.5 py-2.5">
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium text-[var(--kc-text-primary)]">
                            {inventory.settings.label}
                          </div>
                          <div className="text-[11px] text-[var(--kc-text-muted)] truncate">
                            {inventory.settings.detailText}
                          </div>
                        </div>
                        <HoldToDeleteButton
                          data-testid="settings-clear-settings"
                          onConfirm={() => {
                            clearStorageSection('settings');
                            refreshInventory(false);
                            setStorageFeedback(
                              'App Einstellungen wurden auf die Standardwerte zurückgesetzt.'
                            );
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/10 px-2.5 py-1.5 text-[11.5px] font-medium text-[#EF4444] transition-colors hover:bg-[#DC2626]/18 cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                          <span>Zurücksetzen</span>
                        </HoldToDeleteButton>
                      </div>
                    </div>
                  </div>

                  {/* Danger Zone: Reset All Data */}
                  <div className="rounded-2xl border border-[#DC2626]/35 bg-[#DC2626]/8 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-0.5">
                      <div className="text-[13px] font-semibold text-[#EF4444]">
                        Kompletten Browser-Speicher leeren
                      </div>
                      <p className="text-[12px] text-[var(--kc-text-secondary)]">
                        Entfernt alle fünf Leitstellen-Slots, alle Minitool-Stände und die App Einstellungen unwiderruflich.
                      </p>
                    </div>
                    <HoldToDeleteButton
                      data-testid="settings-reset-all-btn"
                      onConfirm={() => {
                        clearAllCadkitData();
                        refreshInventory(true);
                        setStorageFeedback(
                          'Alle CADKit Daten wurden vollständig zurückgesetzt.'
                        );
                      }}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DC2626]/45 bg-[#DC2626]/15 px-3.5 py-2.5 text-[12.5px] font-semibold text-[#EF4444] transition-colors hover:bg-[#DC2626]/25 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.8} />
                      <span>Alle CADKit Daten zurücksetzen</span>
                    </HoldToDeleteButton>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
