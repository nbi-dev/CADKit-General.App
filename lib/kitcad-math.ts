/**
 * Pure domain math, DIN-5008 formatters, and validated reference datasets for KitCAD.
 * Decoupled from React UI components so every rule can be deterministically unit-tested.
 */

export type OrganizationType = 'FW' | 'RD' | 'POL';

export interface PolygonStageSpec {
  stage: number;
  radiusKm: number;
  fullCircleAreaKm2: number;
  minAreaKm2: number;
  label: string;
}

export interface PolygonBudgetResult {
  stage: number;
  radiusKm: number;
  fullCircleAreaKm2: number;
  minAreaKm2: number;
  currentAreaKm2: number;
  ratioPercent: number;
  deltaKm2: number;
  status: 'safe' | 'warning' | 'disqualified';
  statusLabel: string;
}

export interface InsolvencyInput {
  balanceEur: number;
  dailyUpkeepEur: number;
  dailyLoanRateEur: number;
  orgBonusPercent: 0 | 15 | 30;
  restModeActive: boolean;
}

export interface InsolvencyResult {
  insolvencyLimitEur: number;
  effectiveDailyCostEur: number;
  netDailyBalanceEur: number;
  dispoBufferEur: number;
  daysToInsolvency: number | null;
  status: 'solvent' | 'warning' | 'critical';
  statusLabel: string;
}

export interface HoseCalculationInput {
  totalHoseLengthM: number;
  doubleLine: boolean;
  flowRateLMin: number;
  pumpPressureBar: number;
}

export interface HoseCalculationResult {
  totalHoseLengthM: number;
  effectiveRadiusM: number;
  bHoseCount20m: number;
  pressureLossBar: number;
  boosterPumpNeeded: boolean;
  status: 'ok' | 'warn';
}

export interface ModuleSlotVehicle {
  id: string;
  callsign: string;
  type: string;
  station: string;
  org: OrganizationType;
  fmsStatus: 1 | 2 | 3 | 4 | 7;
  maxSlots: number;
  equippedModules: string[];
  dailyUpkeepEur: number;
  hoseLengthM?: number;
}

export interface ModuleSlotAudit {
  usedSlots: number;
  maxSlots: number;
  remainingSlots: number;
  hasConflict: boolean;
  message: string;
}

export interface OsmStationEntry {
  id: string;
  name: string;
  org: OrganizationType;
  district: string;
  lat: number;
  lon: number;
  responseDelaySec: number;
  isVolunteer: boolean;
  osmId: string;
}

export const INSOLVENCY_LIMIT_EUR = -50000;

/**
 * Stufen-Tabelle für Einsatzgebiets-Polygone (90-%-Flächenbudget).
 * Berechnung: volle Kreisfläche = pi * r^2, Mindestfläche (90 %) = 0,9 * pi * r^2.
 * Hinweis: Stufe 1 (5 km) -> 70,69 km², Stufe 2 (10 km) -> 282,74 km², Stufe 7 (35 km) -> 3.463,61 km².
 */
export const POLYGON_STAGES: PolygonStageSpec[] = [1, 2, 3, 4, 5, 6, 7].map((stage) => {
  const radiusKm = stage * 5;
  const fullCircleAreaKm2 = Number((Math.PI * radiusKm * radiusKm).toFixed(2));
  const minAreaKm2 = Number((fullCircleAreaKm2 * 0.9).toFixed(2));
  return {
    stage,
    radiusKm,
    fullCircleAreaKm2,
    minAreaKm2,
    label: `Stufe ${stage}`,
  };
});

/**
 * DIN-5008 Formatierer (Tausenderpunkt, Dezimalkomma, geschütztes Leerzeichen vor Einheit).
 */
export function formatNumberDE(value: number, decimals = 0): string {
  return new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatCurrencyDE(value: number, showPlus = false): string {
  const rounded = Math.round(value);
  const absFormatted = formatNumberDE(Math.abs(rounded), 0);
  if (rounded < 0) {
    return `-${absFormatted}\u00A0€`;
  }
  if (rounded > 0 && showPlus) {
    return `+${absFormatted}\u00A0€`;
  }
  return `${absFormatted}\u00A0€`;
}

export function formatAreaDE(km2: number, decimals = 2): string {
  return `${formatNumberDE(km2, decimals)}\u00A0km²`;
}

export function formatPercentDE(percent: number, decimals = 1): string {
  return `${formatNumberDE(percent, decimals)}\u00A0%`;
}

export function formatLengthDE(meters: number): string {
  return `${formatNumberDE(Math.round(meters), 0)}\u00A0m`;
}

export function formatFlowDE(litersPerMin: number): string {
  return `${formatNumberDE(Math.round(litersPerMin), 0)}\u00A0L/min`;
}

/**
 * Prüft ein gezeichnetes Einsatzgebiets-Polygon gegen die 90-%-Grenze einer Ausbaustufe.
 */
export function evaluatePolygonBudget(
  stage: number,
  currentAreaKm2: number
): PolygonBudgetResult {
  const spec =
    POLYGON_STAGES.find((item) => item.stage === stage) ?? POLYGON_STAGES[0];
  const safeArea = Math.max(0, currentAreaKm2);
  const ratioPercent = Number(
    ((safeArea / spec.fullCircleAreaKm2) * 100).toFixed(1)
  );
  const deltaKm2 = Number((safeArea - spec.minAreaKm2).toFixed(2));

  let status: PolygonBudgetResult['status'];
  let statusLabel: string;

  if (safeArea < spec.minAreaKm2) {
    status = 'disqualified';
    statusLabel = 'Ranglisten-Ausschluss (< 90 %)';
  } else if (ratioPercent < 93.0) {
    status = 'warning';
    statusLabel = 'Knapp über 90-%-Limit';
  } else {
    status = 'safe';
    statusLabel = 'Rangliste sicher';
  }

  return {
    stage: spec.stage,
    radiusKm: spec.radiusKm,
    fullCircleAreaKm2: spec.fullCircleAreaKm2,
    minAreaKm2: spec.minAreaKm2,
    currentAreaKm2: Number(safeArea.toFixed(2)),
    ratioPercent,
    deltaKm2,
    status,
    statusLabel,
  };
}

/**
 * Simuliert Tagesunterhalt, Kreditraten, Org-Bonus und Abstand zur -50.000-€-Insolvenzgrenze.
 * Hinweis: Bei aktivem 3-Tage-Ruhemodus pausiert der laufende Tagesunterhalt nach der ersten Nacht.
 */
export function evaluateInsolvency(input: InsolvencyInput): InsolvencyResult {
  const baseUpkeep = Math.max(0, input.dailyUpkeepEur);
  const loanRate = Math.max(0, input.dailyLoanRateEur);

  // Org-Bonus reduziert den Netto-Finanzierungsbedarf bzw. hebt Einnahmenpuffer;
  // im Stresstest rechnen wir konservativ die laufenden Fixkosten gegen den Dispo-Puffer.
  const bonusRelief = Math.round((baseUpkeep * input.orgBonusPercent) / 100);
  const effectiveUpkeep = input.restModeActive
    ? 0
    : Math.max(0, baseUpkeep - bonusRelief);

  const effectiveDailyCostEur = effectiveUpkeep + loanRate;
  const netDailyBalanceEur = -effectiveDailyCostEur;
  const dispoBufferEur = Math.round(input.balanceEur - INSOLVENCY_LIMIT_EUR);

  let daysToInsolvency: number | null = null;
  if (dispoBufferEur <= 0) {
    daysToInsolvency = 0;
  } else if (effectiveDailyCostEur > 0) {
    daysToInsolvency = Math.floor(dispoBufferEur / effectiveDailyCostEur);
  }

  let status: InsolvencyResult['status'];
  let statusLabel: string;

  if (dispoBufferEur <= 0 || (daysToInsolvency !== null && daysToInsolvency <= 2)) {
    status = 'critical';
    statusLabel = dispoBufferEur <= 0 ? 'Insolvenz erreicht' : 'Kritisch (<= 2 Tage)';
  } else if (daysToInsolvency !== null && daysToInsolvency <= 7) {
    status = 'warning';
    statusLabel = 'Puffer beobachten';
  } else {
    status = 'solvent';
    statusLabel = 'Solvent';
  }

  return {
    insolvencyLimitEur: INSOLVENCY_LIMIT_EUR,
    effectiveDailyCostEur,
    netDailyBalanceEur,
    dispoBufferEur,
    daysToInsolvency,
    status,
    statusLabel,
  };
}

/**
 * Berechnet Schlauchreichweite (Doppelleitungs-Regel = halbe Gesamtlänge) & Druckverlust.
 */
export function evaluateHoseLine(
  input: HoseCalculationInput
): HoseCalculationResult {
  const total = Math.max(0, input.totalHoseLengthM);
  const effectiveRadiusM = input.doubleLine
    ? Math.floor(total / 2)
    : Math.floor(total);
  const bHoseCount20m = Math.ceil(total / 20);

  // Vereinfachter Reibungsverlust (bar pro 100 m bei Förderstrom)
  const flowFactor = Math.max(0.2, input.flowRateLMin / 800);
  const pressureLossBar = Number(
    ((effectiveRadiusM / 100) * 1.1 * flowFactor).toFixed(1)
  );
  const boosterPumpNeeded =
    input.pumpPressureBar - pressureLossBar < 2.0 && effectiveRadiusM > 0;

  return {
    totalHoseLengthM: Math.round(total),
    effectiveRadiusM,
    bHoseCount20m,
    pressureLossBar,
    boosterPumpNeeded,
    status: boosterPumpNeeded ? 'warn' : 'ok',
  };
}

/**
 * Prüft Fahrzeug-Modulslots auf Überschreitung (z. B. GW-G 2-Slot-Limit).
 */
export function auditModuleSlots(
  maxSlots: number,
  equippedModules: string[]
): ModuleSlotAudit {
  const usedSlots = equippedModules.length;
  const remainingSlots = maxSlots - usedSlots;
  const hasConflict = usedSlots > maxSlots;

  return {
    usedSlots,
    maxSlots,
    remainingSlots,
    hasConflict,
    message: hasConflict
      ? `Slot-Konflikt: ${usedSlots}/${maxSlots} Module gewählt (${Math.abs(remainingSlots)} zu viel)`
      : remainingSlots === 0
        ? `Voll belegt (${usedSlots}/${maxSlots} Slots)`
        : `${remainingSlots} von ${maxSlots} Slots frei`,
  };
}

export const SAMPLE_VEHICLES: ModuleSlotVehicle[] = [
  {
    id: 'gwg-1',
    callsign: 'Florian Beckum 1 GW-G 1',
    type: 'GW-G',
    station: 'Feuer- und Rettungswache Beckum',
    org: 'FW',
    fmsStatus: 2,
    maxSlots: 2,
    equippedModules: ['CSA-Satz', 'Dekon-P', 'Mess-Kit'],
    dailyUpkeepEur: 2400,
    hoseLengthM: 120,
  },
  {
    id: 'hlf20-1',
    callsign: 'Florian Beckum 1 HLF20 1',
    type: 'HLF 20-1',
    station: 'Feuer- und Rettungswache Beckum',
    org: 'FW',
    fmsStatus: 2,
    maxSlots: 4,
    equippedModules: ['TH-Satz', 'Atemschutz', 'B-Schlauch 280 m', 'Wärmebild'],
    dailyUpkeepEur: 1850,
    hoseLengthM: 280,
  },
  {
    id: 'lf20-1',
    callsign: 'Florian Beckum 2 LF20 1',
    type: 'LF 20-1',
    station: 'FF Beckum LZ Neubeckum',
    org: 'FW',
    fmsStatus: 2,
    maxSlots: 3,
    equippedModules: ['B-Schlauch 270 m', 'Atemschutz'],
    dailyUpkeepEur: 1200,
    hoseLengthM: 270,
  },
  {
    id: 'rtw-1',
    callsign: 'Rettung Beckum 1 RTW 1',
    type: 'RTW',
    station: 'Feuer- und Rettungswache Beckum',
    org: 'RD',
    fmsStatus: 2,
    maxSlots: 2,
    equippedModules: ['Notfall-EKG', 'Beatmung'],
    dailyUpkeepEur: 1650,
  },
  {
    id: 'nef-1',
    callsign: 'Rettung Beckum 1 NEF 1',
    type: 'NEF',
    station: 'St. Elisabeth-Hospital',
    org: 'RD',
    fmsStatus: 2,
    maxSlots: 2,
    equippedModules: ['Notarzt-Kit', 'Perfusor'],
    dailyUpkeepEur: 1900,
  },
  {
    id: 'fustw-1',
    callsign: 'Pony 13/31',
    type: 'FuStW',
    station: 'Polizeiwache Beckum',
    org: 'POL',
    fmsStatus: 1,
    maxSlots: 2,
    equippedModules: ['Verkehrssicherung', 'Digitalfunk'],
    dailyUpkeepEur: 1400,
  },
];

export const SAMPLE_OSM_STATIONS: OsmStationEntry[] = [
  {
    id: 'osm-1',
    name: 'Feuer- und Rettungswache Beckum',
    org: 'FW',
    district: 'Beckum Mitte',
    lat: 51.7564,
    lon: 8.0402,
    responseDelaySec: 45,
    isVolunteer: false,
    osmId: 'way/184920312',
  },
  {
    id: 'osm-2',
    name: 'FF Beckum LZ Neubeckum',
    org: 'FW',
    district: 'Neubeckum',
    lat: 51.7971,
    lon: 8.0218,
    responseDelaySec: 210,
    isVolunteer: true,
    osmId: 'way/249104821',
  },
  {
    id: 'osm-3',
    name: 'FF Beckum LZ Vellern',
    org: 'FW',
    district: 'Vellern',
    lat: 51.7712,
    lon: 8.0785,
    responseDelaySec: 225,
    isVolunteer: true,
    osmId: 'node/583910421',
  },
  {
    id: 'osm-4',
    name: 'St. Elisabeth-Hospital (Notaufnahme)',
    org: 'RD',
    district: 'Beckum Süd',
    lat: 51.7519,
    lon: 8.0439,
    responseDelaySec: 60,
    isVolunteer: false,
    osmId: 'way/118274903',
  },
  {
    id: 'osm-5',
    name: 'Polizeiwache Beckum',
    org: 'POL',
    district: 'Beckum Zentrum',
    lat: 51.7579,
    lon: 8.0368,
    responseDelaySec: 35,
    isVolunteer: false,
    osmId: 'node/410923811',
  },
  {
    id: 'osm-6',
    name: 'FF Roland (Löschgruppe)',
    org: 'FW',
    district: 'Roland',
    lat: 51.7844,
    lon: 8.0061,
    responseDelaySec: 240,
    isVolunteer: true,
    osmId: 'node/772194002',
  },
];

export const UPKEEP_PRESETS = [
  { id: 'hospital-1', name: 'Krankenhaus Stufe 1', buildCostEur: 25000, dailyUpkeepEur: 15000, note: 'Hohe Unterhaltsfalle' },
  { id: 'fw-main', name: 'Feuer- & Rettungswache', buildCostEur: 140000, dailyUpkeepEur: 4500, note: 'Basis-Stellplätze' },
  { id: 'ff-small', name: 'Freiwillige Feuerwehr', buildCostEur: 65000, dailyUpkeepEur: 1200, note: 'Geringe Fixkosten, Ausrückzeit' },
  { id: 'pol-station', name: 'Polizeiwache', buildCostEur: 110000, dailyUpkeepEur: 3800, note: 'Streifen- & Kriminaldienst' },
] as const;
