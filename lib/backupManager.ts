import {
  CADKIT_WORKSPACE_STORAGE_KEY,
  DISPATCH_SLOT_IDS,
  getSlotNumber,
  notifyCadkitDataUpdated,
  sanitizeStoredWorkspace,
  type CadkitCouplings,
  type CadkitWorkspaceState,
  type DispatchSlotData,
  type DispatchSlotId,
  type WorkspaceMode,
} from './workspaceSchema';

export const BACKUP_SCHEMA_VERSION = 1 as const;

export const STORAGE_KEYS = {
  workspace: CADKIT_WORKSPACE_STORAGE_KEY,
  wachplaner: 'cadkit-wachplaner:v1',
  map: 'cadkit-map:v1',
  calc: 'cadkit-calc:v1',
  notruf: 'cadkit-notruf:v1',
  theme: 'cadkit-theme',
  legacyTheme: 'kitcad-theme',
} as const;

export type BackupMinitoolKey = 'wachplaner' | 'map' | 'calc' | 'notruf';
export type BackupSectionId = DispatchSlotId | BackupMinitoolKey | 'settings';
export type SlotImportMode = 'overwrite' | 'fill_empty';

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export interface BackupSettingsPayload {
  theme?: 'dark' | 'light';
  activeSlotId?: DispatchSlotId;
  workspaceMode?: WorkspaceMode;
  tutorialCompleted?: boolean;
  couplings?: CadkitCouplings;
}

export interface CadkitBackupPayload {
  app: 'CADKit';
  schemaVersion: 1;
  exportedAt: string;
  includedSections: BackupSectionId[];
  data: {
    slots?: Partial<Record<DispatchSlotId, DispatchSlotData>>;
    wachplaner?: unknown;
    map?: unknown;
    calc?: unknown;
    notruf?: unknown;
    settings?: BackupSettingsPayload;
  };
}

export interface SlotStorageSummary {
  id: DispatchSlotId;
  slotNumber: number;
  occupied: boolean;
  name: string;
  stationCount: number;
  vehicleCount: number;
  updatedAt: string | null;
  sizeBytes: number;
  statusLabel: string;
}

export interface MinitoolStorageSummary {
  id: BackupMinitoolKey;
  label: string;
  storageKey: string;
  hasData: boolean;
  detailText: string;
  sizeBytes: number;
}

export interface SettingsStorageSummary {
  id: 'settings';
  label: string;
  hasData: boolean;
  detailText: string;
  sizeBytes: number;
  theme: 'dark' | 'light';
  activeSlotId: DispatchSlotId;
  workspaceMode: WorkspaceMode;
}

export interface StorageInventory {
  slots: SlotStorageSummary[];
  minitools: MinitoolStorageSummary[];
  settings: SettingsStorageSummary;
  totalBytes: number;
  totalKbFormatted: string;
}

export interface BackupSelection {
  slots: DispatchSlotId[];
  minitools: BackupMinitoolKey[];
  includeSettings: boolean;
}

export interface BackupPreviewSlot {
  id: DispatchSlotId;
  slotNumber: number;
  name: string;
  stationCount: number;
  vehicleCount: number;
  updatedAt: string | null;
}

export interface BackupPreviewMinitool {
  id: BackupMinitoolKey;
  label: string;
  detailText: string;
}

export interface BackupPreview {
  exportedAt: string;
  schemaVersion: number;
  slots: BackupPreviewSlot[];
  minitools: BackupPreviewMinitool[];
  hasSettings: boolean;
  settingsDetail: string;
}

export type BackupParseResult =
  | {
      ok: true;
      payload: CadkitBackupPayload;
      preview: BackupPreview;
    }
  | {
      ok: false;
      error: string;
    };

export interface ApplyBackupSummary {
  importedSlots: number;
  skippedSlots: number;
  importedMinitools: BackupMinitoolKey[];
  importedSettings: boolean;
  message: string;
}

const MINITOOL_LABELS: Record<BackupMinitoolKey, string> = {
  wachplaner: 'CADKit Wachplaner',
  map: 'CADKit Map',
  calc: 'CADKit Calc',
  notruf: 'CADKit Notruf',
};

function getDefaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function estimateUtf8Bytes(raw: string | null | undefined): number {
  if (!raw) return 0;
  try {
    return new TextEncoder().encode(raw).length;
  } catch {
    return raw.length * 2;
  }
}

export function formatBytesKb(bytes: number): string {
  if (bytes <= 0) return '0,0 KB';
  const kb = bytes / 1024;
  return `${kb.toLocaleString('de-DE', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} KB`;
}

export function formatBackupFilename(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `cadkit-backup-${year}-${month}-${day}.json`;
}

function safeParseJson(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function readWorkspace(storage: StorageLike | null): {
  raw: string | null;
  state: CadkitWorkspaceState;
} {
  const raw = storage ? storage.getItem(STORAGE_KEYS.workspace) : null;
  const parsed = safeParseJson(raw);
  return {
    raw,
    state: sanitizeStoredWorkspace(parsed),
  };
}

function describeMinitoolData(id: BackupMinitoolKey, data: unknown): string {
  if (!data || typeof data !== 'object') {
    return 'Leer';
  }
  const obj = data as Record<string, unknown>;

  if (id === 'wachplaner') {
    const stations = Array.isArray(obj.stations) ? obj.stations.length : 0;
    const city = typeof obj.cityLabel === 'string' && obj.cityLabel.trim() ? obj.cityLabel.trim() : null;
    if (stations > 0) {
      return city
        ? `${stations} ${stations === 1 ? 'Wache' : 'Wachen'} gespeichert (${city})`
        : `${stations} ${stations === 1 ? 'Wache' : 'Wachen'} gespeichert`;
    }
    return city ? `Konfiguration gespeichert (${city})` : 'Konfiguration gespeichert';
  }

  if (id === 'map') {
    const polygonPoints = Array.isArray(obj.polygon)
      ? obj.polygon.length
      : Array.isArray(obj.polygonRing)
        ? obj.polygonRing.length
        : 0;
    const markers = Array.isArray(obj.markers) ? obj.markers.length : 0;
    if (polygonPoints > 0 || markers > 0) {
      return `${polygonPoints} Polygonpunkte, ${markers} Marker gespeichert`;
    }
    return 'Kartenstand gespeichert';
  }

  if (id === 'calc') {
    return 'Gespeicherte Rechenwerte vorhanden';
  }

  if (id === 'notruf') {
    return 'Notizen und Abfragestatus vorhanden';
  }

  return 'Gespeicherte Daten vorhanden';
}

export function inspectCurrentStorage(
  storageOverride?: StorageLike | null
): StorageInventory {
  const storage = storageOverride === undefined ? getDefaultStorage() : storageOverride;
  const { raw: workspaceRaw, state: workspace } = readWorkspace(storage);

  const slots: SlotStorageSummary[] = DISPATCH_SLOT_IDS.map((slotId) => {
    const slotNum = getSlotNumber(slotId);
    const data = workspace.slots[slotId];
    if (!data) {
      return {
        id: slotId,
        slotNumber: slotNum,
        occupied: false,
        name: 'Leer',
        stationCount: 0,
        vehicleCount: 0,
        updatedAt: null,
        sizeBytes: 0,
        statusLabel: `Slot ${slotNum}: Leer`,
      };
    }

    const stationCount = data.stations.length;
    const vehicleCount = data.vehicles.length;
    const sizeBytes = estimateUtf8Bytes(JSON.stringify(data));
    return {
      id: slotId,
      slotNumber: slotNum,
      occupied: true,
      name: data.name,
      stationCount,
      vehicleCount,
      updatedAt: data.updatedAt,
      sizeBytes,
      statusLabel: `Slot ${slotNum}: ${data.name} (${stationCount} ${
        stationCount === 1 ? 'Wache' : 'Wachen'
      }, ${vehicleCount} ${vehicleCount === 1 ? 'Fahrzeug' : 'Fahrzeuge'})`,
    };
  });

  const minitoolKeys: BackupMinitoolKey[] = ['wachplaner', 'map', 'calc', 'notruf'];
  const minitools: MinitoolStorageSummary[] = minitoolKeys.map((key) => {
    const storageKey = STORAGE_KEYS[key];
    const raw = storage ? storage.getItem(storageKey) : null;
    const parsed = safeParseJson(raw);
    const hasData = parsed !== null && typeof parsed === 'object';
    const sizeBytes = hasData ? estimateUtf8Bytes(raw) : 0;
    return {
      id: key,
      label: MINITOOL_LABELS[key],
      storageKey,
      hasData,
      detailText: hasData ? describeMinitoolData(key, parsed) : 'Leer',
      sizeBytes,
    };
  });

  const themeRaw = storage
    ? storage.getItem(STORAGE_KEYS.theme) ?? storage.getItem(STORAGE_KEYS.legacyTheme)
    : null;
  const theme: 'dark' | 'light' = themeRaw === 'light' ? 'light' : 'dark';
  const settingsObj: BackupSettingsPayload = {
    theme,
    activeSlotId: workspace.activeSlotId,
    workspaceMode: workspace.workspaceMode,
    tutorialCompleted: workspace.tutorialCompleted,
    couplings: workspace.couplings,
  };
  const settingsSizeBytes = estimateUtf8Bytes(JSON.stringify(settingsObj));
  const activeSlotNum = getSlotNumber(workspace.activeSlotId);

  const settings: SettingsStorageSummary = {
    id: 'settings',
    label: 'App Einstellungen',
    hasData: true,
    detailText: `Theme: ${theme === 'dark' ? 'Dunkel' : 'Hell'}, Aktiver Slot: ${activeSlotNum}`,
    sizeBytes: settingsSizeBytes,
    theme,
    activeSlotId: workspace.activeSlotId,
    workspaceMode: workspace.workspaceMode,
  };

  const totalBytes =
    estimateUtf8Bytes(workspaceRaw) +
    minitools.reduce((sum, item) => sum + item.sizeBytes, 0) +
    estimateUtf8Bytes(themeRaw);

  return {
    slots,
    minitools,
    settings,
    totalBytes,
    totalKbFormatted: formatBytesKb(totalBytes),
  };
}

export function buildSelectiveBackup(
  selection: BackupSelection,
  storageOverride?: StorageLike | null
): CadkitBackupPayload {
  const storage = storageOverride === undefined ? getDefaultStorage() : storageOverride;
  const { state: workspace } = readWorkspace(storage);

  const includedSections: BackupSectionId[] = [];
  const data: CadkitBackupPayload['data'] = {};

  if (selection.slots.length > 0) {
    const pickedSlots: Partial<Record<DispatchSlotId, DispatchSlotData>> = {};
    for (const slotId of selection.slots) {
      const slotData = workspace.slots[slotId];
      if (slotData) {
        pickedSlots[slotId] = slotData;
        includedSections.push(slotId);
      }
    }
    if (Object.keys(pickedSlots).length > 0) {
      data.slots = pickedSlots;
    }
  }

  for (const toolKey of selection.minitools) {
    const raw = storage ? storage.getItem(STORAGE_KEYS[toolKey]) : null;
    const parsed = safeParseJson(raw);
    if (parsed !== null && typeof parsed === 'object') {
      data[toolKey] = parsed;
      includedSections.push(toolKey);
    }
  }

  if (selection.includeSettings) {
    const themeRaw = storage
      ? storage.getItem(STORAGE_KEYS.theme) ?? storage.getItem(STORAGE_KEYS.legacyTheme)
      : null;
    data.settings = {
      theme: themeRaw === 'light' ? 'light' : 'dark',
      activeSlotId: workspace.activeSlotId,
      workspaceMode: workspace.workspaceMode,
      tutorialCompleted: workspace.tutorialCompleted,
      couplings: { ...workspace.couplings },
    };
    includedSections.push('settings');
  }

  return {
    app: 'CADKit',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    includedSections,
    data,
  };
}

export function parseAndValidateBackup(rawJson: string): BackupParseResult {
  const trimmed = rawJson.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: 'Die gewählte Datei ist leer.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {
      ok: false,
      error: 'Die Datei enthält kein gültiges JSON-Format und konnte nicht gelesen werden.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      error: 'Die Datei hat keine gültige CADKit-Backup-Struktur.',
    };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.app !== 'CADKit') {
    return {
      ok: false,
      error: 'Dies ist keine gültige CADKit-Sicherungsdatei (Feld app fehlt oder weicht ab).',
    };
  }

  if (obj.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Die Backup-Version (${String(obj.schemaVersion ?? 'unbekannt')}) wird von dieser CADKit-Version nicht unterstützt.`,
    };
  }

  if (!obj.data || typeof obj.data !== 'object' || Array.isArray(obj.data)) {
    return {
      ok: false,
      error: 'Die Sicherungsdatei enthält keinen gültigen Datenbereich.',
    };
  }

  const rawData = obj.data as Record<string, unknown>;
  const sanitizedSlots: Partial<Record<DispatchSlotId, DispatchSlotData>> = {};
  const previewSlots: BackupPreviewSlot[] = [];

  if (rawData.slots && typeof rawData.slots === 'object' && !Array.isArray(rawData.slots)) {
    const tempWorkspace = sanitizeStoredWorkspace({ slots: rawData.slots });
    for (const slotId of DISPATCH_SLOT_IDS) {
      const slotData = tempWorkspace.slots[slotId];
      if (slotData) {
        sanitizedSlots[slotId] = slotData;
        previewSlots.push({
          id: slotId,
          slotNumber: getSlotNumber(slotId),
          name: slotData.name,
          stationCount: slotData.stations.length,
          vehicleCount: slotData.vehicles.length,
          updatedAt: slotData.updatedAt,
        });
      }
    }
  }

  const minitoolKeys: BackupMinitoolKey[] = ['wachplaner', 'map', 'calc', 'notruf'];
  const previewMinitools: BackupPreviewMinitool[] = [];
  const sanitizedData: CadkitBackupPayload['data'] = {};

  if (Object.keys(sanitizedSlots).length > 0) {
    sanitizedData.slots = sanitizedSlots;
  }

  for (const key of minitoolKeys) {
    const section = rawData[key];
    if (section && typeof section === 'object' && !Array.isArray(section)) {
      sanitizedData[key] = section;
      previewMinitools.push({
        id: key,
        label: MINITOOL_LABELS[key],
        detailText: describeMinitoolData(key, section),
      });
    }
  }

  let hasSettings = false;
  let settingsDetail = '';
  if (rawData.settings && typeof rawData.settings === 'object' && !Array.isArray(rawData.settings)) {
    const s = rawData.settings as Record<string, unknown>;
    const cleanSettings: BackupSettingsPayload = {};
    if (s.theme === 'dark' || s.theme === 'light') {
      cleanSettings.theme = s.theme;
    }
    if (typeof s.activeSlotId === 'string' && (DISPATCH_SLOT_IDS as string[]).includes(s.activeSlotId)) {
      cleanSettings.activeSlotId = s.activeSlotId as DispatchSlotId;
    }
    if (s.workspaceMode === 'use' || s.workspaceMode === 'test') {
      cleanSettings.workspaceMode = s.workspaceMode;
    }
    if (typeof s.tutorialCompleted === 'boolean') {
      cleanSettings.tutorialCompleted = s.tutorialCompleted;
    }
    if (s.couplings && typeof s.couplings === 'object' && !Array.isArray(s.couplings)) {
      const c = s.couplings as Partial<CadkitCouplings>;
      cleanSettings.couplings = {
        wachplaner: typeof c.wachplaner === 'boolean' ? c.wachplaner : true,
        map: typeof c.map === 'boolean' ? c.map : true,
        calc: typeof c.calc === 'boolean' ? c.calc : true,
        rufnamen: typeof c.rufnamen === 'boolean' ? c.rufnamen : true,
        notruf: typeof c.notruf === 'boolean' ? c.notruf : true,
      };
    }

    if (Object.keys(cleanSettings).length > 0) {
      hasSettings = true;
      sanitizedData.settings = cleanSettings;
      const parts: string[] = [];
      if (cleanSettings.theme) {
        parts.push(`Theme: ${cleanSettings.theme === 'dark' ? 'Dunkel' : 'Hell'}`);
      }
      if (cleanSettings.activeSlotId) {
        parts.push(`Aktiver Slot: ${getSlotNumber(cleanSettings.activeSlotId)}`);
      }
      if (cleanSettings.workspaceMode) {
        parts.push(`Modus: ${cleanSettings.workspaceMode === 'use' ? 'Einsatz' : 'Test'}`);
      }
      settingsDetail = parts.join(', ') || 'Allgemeine Einstellungen';
    }
  }

  if (previewSlots.length === 0 && previewMinitools.length === 0 && !hasSettings) {
    return {
      ok: false,
      error: 'Die Backup-Datei enthält keine importierbaren CADKit-Daten.',
    };
  }

  const exportedAt =
    typeof obj.exportedAt === 'string' && !Number.isNaN(Date.parse(obj.exportedAt))
      ? obj.exportedAt
      : new Date().toISOString();

  const includedSections: BackupSectionId[] = [
    ...previewSlots.map((s) => s.id),
    ...previewMinitools.map((m) => m.id),
    ...(hasSettings ? (['settings'] as const) : []),
  ];

  return {
    ok: true,
    payload: {
      app: 'CADKit',
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt,
      includedSections,
      data: sanitizedData,
    },
    preview: {
      exportedAt,
      schemaVersion: BACKUP_SCHEMA_VERSION,
      slots: previewSlots,
      minitools: previewMinitools,
      hasSettings,
      settingsDetail,
    },
  };
}

export function applySelectiveBackup(
  payload: CadkitBackupPayload,
  selection: BackupSelection,
  slotImportMode: SlotImportMode,
  storageOverride?: StorageLike | null
): ApplyBackupSummary {
  const storage = storageOverride === undefined ? getDefaultStorage() : storageOverride;
  if (!storage) {
    return {
      importedSlots: 0,
      skippedSlots: 0,
      importedMinitools: [],
      importedSettings: false,
      message: 'Lokaler Browser-Speicher ist derzeit nicht verfügbar.',
    };
  }

  const { state: currentWorkspace } = readWorkspace(storage);
  const nextWorkspace: CadkitWorkspaceState = {
    ...currentWorkspace,
    slots: { ...currentWorkspace.slots },
    couplings: { ...currentWorkspace.couplings },
  };

  let workspaceChanged = false;
  let importedSlots = 0;
  let skippedSlots = 0;
  let firstImportedSlotId: DispatchSlotId | null = null;

  if (payload.data.slots && selection.slots.length > 0) {
    if (slotImportMode === 'overwrite') {
      for (const sourceSlotId of selection.slots) {
        const incoming = payload.data.slots[sourceSlotId];
        if (!incoming) continue;
        nextWorkspace.slots[sourceSlotId] = {
          ...incoming,
          id: sourceSlotId,
        };
        if (!firstImportedSlotId) firstImportedSlotId = sourceSlotId;
        importedSlots += 1;
        workspaceChanged = true;
      }
    } else {
      // fill_empty: keep all currently occupied slots untouched and place incoming slots into free ones
      const freeSlotIds = DISPATCH_SLOT_IDS.filter(
        (id) => nextWorkspace.slots[id] === null
      );
      let freeIdx = 0;

      for (const sourceSlotId of selection.slots) {
        const incoming = payload.data.slots[sourceSlotId];
        if (!incoming) continue;
        if (freeIdx >= freeSlotIds.length) {
          skippedSlots += 1;
          continue;
        }
        const targetId = freeSlotIds[freeIdx];
        freeIdx += 1;
        nextWorkspace.slots[targetId] = {
          ...incoming,
          id: targetId,
        };
        if (!firstImportedSlotId) firstImportedSlotId = targetId;
        importedSlots += 1;
        workspaceChanged = true;
      }
    }
  }

  const importedMinitools: BackupMinitoolKey[] = [];
  for (const toolKey of selection.minitools) {
    const incomingData = payload.data[toolKey];
    if (incomingData && typeof incomingData === 'object') {
      storage.setItem(STORAGE_KEYS[toolKey], JSON.stringify(incomingData));
      importedMinitools.push(toolKey);
    }
  }

  let importedSettings = false;
  if (selection.includeSettings && payload.data.settings) {
    const s = payload.data.settings;
    if (s.theme === 'dark' || s.theme === 'light') {
      storage.setItem(STORAGE_KEYS.theme, s.theme);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('cadkit-theme-change'));
      }
    }
    if (s.activeSlotId && (DISPATCH_SLOT_IDS as string[]).includes(s.activeSlotId)) {
      nextWorkspace.activeSlotId = s.activeSlotId;
      workspaceChanged = true;
    }
    if (s.workspaceMode === 'use' || s.workspaceMode === 'test') {
      nextWorkspace.workspaceMode = s.workspaceMode;
      workspaceChanged = true;
    }
    if (typeof s.tutorialCompleted === 'boolean') {
      nextWorkspace.tutorialCompleted = s.tutorialCompleted;
      workspaceChanged = true;
    }
    if (s.couplings) {
      nextWorkspace.couplings = { ...nextWorkspace.couplings, ...s.couplings };
      workspaceChanged = true;
    }
    importedSettings = true;
  } else if (firstImportedSlotId && !nextWorkspace.slots[nextWorkspace.activeSlotId]) {
    nextWorkspace.activeSlotId = firstImportedSlotId;
    workspaceChanged = true;
  }

  if (workspaceChanged) {
    storage.setItem(STORAGE_KEYS.workspace, JSON.stringify(nextWorkspace));
  }

  notifyCadkitDataUpdated({ source: 'backup-import' });

  const parts: string[] = [];
  if (importedSlots > 0) {
    parts.push(
      `${importedSlots} ${importedSlots === 1 ? 'Leitstellen-Slot' : 'Leitstellen-Slots'}`
    );
  }
  if (importedMinitools.length > 0) {
    parts.push(
      `${importedMinitools.length} ${
        importedMinitools.length === 1 ? 'Minitool-Bereich' : 'Minitool-Bereiche'
      }`
    );
  }
  if (importedSettings) {
    parts.push('App Einstellungen');
  }

  let message =
    parts.length > 0
      ? `Import erfolgreich abgeschlossen: ${parts.join(', ')} übernommen.`
      : 'Es wurden keine neuen Daten übernommen.';

  if (skippedSlots > 0) {
    message += ` Hinweis: ${skippedSlots} ${
      skippedSlots === 1 ? 'Slot konnte' : 'Slots konnten'
    } mangels freier Speicherplätze nicht eingefügt werden.`;
  }

  return {
    importedSlots,
    skippedSlots,
    importedMinitools,
    importedSettings,
    message,
  };
}

export function clearStorageSection(
  sectionId: BackupSectionId,
  storageOverride?: StorageLike | null
): void {
  const storage = storageOverride === undefined ? getDefaultStorage() : storageOverride;
  if (!storage) return;

  if ((DISPATCH_SLOT_IDS as string[]).includes(sectionId)) {
    const slotId = sectionId as DispatchSlotId;
    const { state } = readWorkspace(storage);
    const next: CadkitWorkspaceState = {
      ...state,
      slots: {
        ...state.slots,
        [slotId]: null,
      },
    };
    storage.setItem(STORAGE_KEYS.workspace, JSON.stringify(next));
    notifyCadkitDataUpdated({ source: `clear-${slotId}` });
    return;
  }

  if (sectionId === 'settings') {
    storage.removeItem(STORAGE_KEYS.theme);
    storage.removeItem(STORAGE_KEYS.legacyTheme);
    const { state } = readWorkspace(storage);
    const next: CadkitWorkspaceState = {
      ...state,
      activeSlotId: 'slot-1',
      workspaceMode: 'use',
      tutorialCompleted: false,
      couplings: {
        wachplaner: true,
        map: true,
        calc: true,
        rufnamen: true,
        notruf: true,
      },
    };
    storage.setItem(STORAGE_KEYS.workspace, JSON.stringify(next));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('cadkit-theme-change'));
    }
    notifyCadkitDataUpdated({ source: 'clear-settings' });
    return;
  }

  const key = STORAGE_KEYS[sectionId as BackupMinitoolKey];
  if (key) {
    storage.removeItem(key);
    notifyCadkitDataUpdated({ source: `clear-${sectionId}` });
  }
}

export function clearAllCadkitData(storageOverride?: StorageLike | null): void {
  const storage = storageOverride === undefined ? getDefaultStorage() : storageOverride;
  if (!storage) return;

  storage.removeItem(STORAGE_KEYS.workspace);
  storage.removeItem(STORAGE_KEYS.wachplaner);
  storage.removeItem(STORAGE_KEYS.map);
  storage.removeItem(STORAGE_KEYS.calc);
  storage.removeItem(STORAGE_KEYS.notruf);
  storage.removeItem(STORAGE_KEYS.theme);
  storage.removeItem(STORAGE_KEYS.legacyTheme);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('cadkit-theme-change'));
  }
  notifyCadkitDataUpdated({ source: 'clear-all' });
}

export function downloadBackupJson(payload: CadkitBackupPayload): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const serialized = JSON.stringify(payload, null, 2);
  const blob = new Blob([serialized], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = formatBackupFilename();
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
