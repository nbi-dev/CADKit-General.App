/**
 * Reine Berechnungs- und Optimierungslogik für CADKit Wachplaner.
 * Vollständig client-seitig, deterministisch und unit-testbar:
 * - Gitter-basierte Flächenabdeckung innerhalb des Leitstellen-Radius
 * - Lücken-Finder für den optimalen nächsten Wachenstandort
 * - Stellplatz- und Flottenempfehlung mit manuellem Überschreiben & Text-Export
 */

import {
  FLEET_RECOMMENDATION_SEQUENCES,
  FLEET_STATION_KINDS,
  GAME_PHASES,
  MAP_STATION_KIND_BY_ID,
  PLANNER_ORG_META,
  PLANNER_VEHICLE_BY_ID,
  PLANNER_VEHICLES,
  TACTICAL_FOCUSES,
  type FleetStationKind,
  type GamePhase,
  type MapStationKind,
  type PlannerOrg,
  type PlannerVehicleSpec,
  type TacticalFocus,
} from '@/data/plannerData';

export interface PlannedStation {
  id: string;
  name: string;
  kind: MapStationKind;
  lat: number;
  lon: number;
}

export interface CoverageMetrics {
  byOrg: Record<PlannerOrg, number>;
  coveredGridPoints: Record<PlannerOrg, number>;
  totalGridPoints: number;
}

export interface OptimalLocationSuggestion {
  org: PlannerOrg;
  recommendedKind: MapStationKind;
  lat: number;
  lon: number;
  radiusKm: number;
  currentCoveragePercent: number;
  projectedCoveragePercent: number;
  gainPercent: number;
  sectorLabel: string;
  rationale: string;
}

export interface RecommendedSlot {
  slotIndex: number;
  vehicle: PlannerVehicleSpec;
  isCustomized: boolean;
  rationale: string;
}

export interface FleetRecommendationSummary {
  stationKind: FleetStationKind;
  slotCount: number;
  phase: GamePhase;
  focus: TacticalFocus;
  slots: RecommendedSlot[];
  totalPurchaseCostEur: number;
  totalDailyUpkeepEur: number;
  capabilities: string[];
}

const EARTH_RADIUS_KM = 6371.0088;

/**
 * Haversine-Distanz zwischen zwei WGS84-Koordinaten in Kilometern.
 */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

interface GridPoint {
  lat: number;
  lon: number;
}

/**
 * Erzeugt ein gleichmäßiges Punkte-Raster innerhalb des kreisförmigen
 * Leitstellen-Einsatzgebiets (center + radiusKm).
 */
export function buildDispatchGridPoints(
  center: [number, number],
  radiusKm: number,
  stepsPerAxis = 22
): GridPoint[] {
  const [centerLat, centerLon] = center;
  const safeRadius = Math.max(1, radiusKm);
  const latDegPerKm = 1 / 111.32;
  const cosLat = Math.max(0.15, Math.cos((centerLat * Math.PI) / 180));
  const lonDegPerKm = 1 / (111.32 * cosLat);

  const points: GridPoint[] = [];
  const halfSteps = Math.max(6, Math.floor(stepsPerAxis / 2));

  for (let iy = -halfSteps; iy <= halfSteps; iy++) {
    const dyKm = (iy / halfSteps) * safeRadius;
    for (let ix = -halfSteps; ix <= halfSteps; ix++) {
      const dxKm = (ix / halfSteps) * safeRadius;
      if (dxKm * dxKm + dyKm * dyKm <= safeRadius * safeRadius + 0.0001) {
        points.push({
          lat: Number((centerLat + dyKm * latDegPerKm).toFixed(6)),
          lon: Number((centerLon + dxKm * lonDegPerKm).toFixed(6)),
        });
      }
    }
  }

  return points;
}

/**
 * Berechnet die aktuelle prozentuale Flächenabdeckung je Organisation
 * innerhalb des Leitstellen-Radius.
 */
export function computeCoverageMetrics(
  center: [number, number],
  stageRadiusKm: number,
  stations: PlannedStation[],
  gridSteps = 22
): CoverageMetrics {
  const grid = buildDispatchGridPoints(center, stageRadiusKm, gridSteps);
  const total = grid.length;

  const coveredCounts: Record<PlannerOrg, number> = {
    fw: 0,
    rd: 0,
    pol: 0,
  };

  if (total === 0) {
    return {
      byOrg: { fw: 0, rd: 0, pol: 0 },
      coveredGridPoints: coveredCounts,
      totalGridPoints: 0,
    };
  }

  const orgList: PlannerOrg[] = ['fw', 'rd', 'pol'];
  for (const org of orgList) {
    const orgStations = stations
      .filter((s) => MAP_STATION_KIND_BY_ID[s.kind].org === org)
      .map((s) => ({
        lat: s.lat,
        lon: s.lon,
        radiusKm: MAP_STATION_KIND_BY_ID[s.kind].coverageRadiusKm,
      }));

    if (orgStations.length === 0) continue;

    let covered = 0;
    for (const pt of grid) {
      for (const st of orgStations) {
        if (haversineDistanceKm(pt.lat, pt.lon, st.lat, st.lon) <= st.radiusKm) {
          covered += 1;
          break;
        }
      }
    }
    coveredCounts[org] = covered;
  }

  return {
    byOrg: {
      fw: Math.round((coveredCounts.fw / total) * 1000) / 10,
      rd: Math.round((coveredCounts.rd / total) * 1000) / 10,
      pol: Math.round((coveredCounts.pol / total) * 1000) / 10,
    },
    coveredGridPoints: coveredCounts,
    totalGridPoints: total,
  };
}

/**
 * Bestimmt eine gut lesbare deutsche Sektor-Bezeichnung relativ zum Mittelpunkt.
 */
export function describeDirectionalSector(
  center: [number, number],
  targetLat: number,
  targetLon: number,
  stageRadiusKm: number
): string {
  const distKm = haversineDistanceKm(center[0], center[1], targetLat, targetLon);
  if (distKm < stageRadiusKm * 0.18) {
    return 'zentralen Kernbereich';
  }

  const dLat = targetLat - center[0];
  const dLon = (targetLon - center[1]) * Math.cos((center[0] * Math.PI) / 180);
  // Bearing angle in degrees: 0 = East, 90 = North
  const angleDeg = ((Math.atan2(dLat, dLon) * 180) / Math.PI + 360) % 360;

  if (angleDeg >= 337.5 || angleDeg < 22.5) return 'östlichen Sektor';
  if (angleDeg < 67.5) return 'nordöstlichen Sektor';
  if (angleDeg < 112.5) return 'nördlichen Sektor';
  if (angleDeg < 157.5) return 'nordwestlichen Sektor';
  if (angleDeg < 202.5) return 'westlichen Sektor';
  if (angleDeg < 247.5) return 'südwestlichen Sektor';
  if (angleDeg < 292.5) return 'südlichen Sektor';
  return 'südöstlichen Sektor';
}

function getDefaultKindForOrg(org: PlannerOrg, preferredKind?: MapStationKind): MapStationKind {
  if (preferredKind && MAP_STATION_KIND_BY_ID[preferredKind].org === org) {
    return preferredKind;
  }
  if (org === 'fw') return 'bf';
  if (org === 'rd') return 'rd';
  return 'pol';
}

/**
 * Lücken-Finder (Tab 1):
 * Bewertet alle Rasterpunkte im Einsatzgebiet für die gewählte Organisation
 * und wählt den Standort, der die maximal größte noch ungedeckte Fläche neu
 * erschließt (mit sanfter Bestrafung unnötiger Überlappung).
 */
export function findOptimalNextStation(
  center: [number, number],
  stageRadiusKm: number,
  stations: PlannedStation[],
  targetOrg: PlannerOrg,
  preferredKind?: MapStationKind
): OptimalLocationSuggestion {
  const recommendedKind = getDefaultKindForOrg(targetOrg, preferredKind);
  const newRadiusKm = MAP_STATION_KIND_BY_ID[recommendedKind].coverageRadiusKm;

  const evalGrid = buildDispatchGridPoints(center, stageRadiusKm, 22);
  const totalPoints = Math.max(1, evalGrid.length);

  const existingOrgStations = stations
    .filter((s) => MAP_STATION_KIND_BY_ID[s.kind].org === targetOrg)
    .map((s) => ({
      lat: s.lat,
      lon: s.lon,
      radiusKm: MAP_STATION_KIND_BY_ID[s.kind].coverageRadiusKm,
    }));

  // Mark already-covered evaluation points
  const alreadyCovered = new Uint8Array(evalGrid.length);
  let currentCoveredCount = 0;

  for (let i = 0; i < evalGrid.length; i++) {
    const pt = evalGrid[i];
    for (const st of existingOrgStations) {
      if (haversineDistanceKm(pt.lat, pt.lon, st.lat, st.lon) <= st.radiusKm) {
        alreadyCovered[i] = 1;
        currentCoveredCount += 1;
        break;
      }
    }
  }

  // Candidate grid slightly coarser for crisp < 15ms response time
  const candidateGrid = buildDispatchGridPoints(center, stageRadiusKm * 0.92, 16);

  let bestCandidate: GridPoint = { lat: center[0], lon: center[1] };
  let bestScore = -Infinity;
  let bestNewlyCovered = 0;

  for (const cand of candidateGrid) {
    let newlyCovered = 0;
    let overlapCount = 0;

    for (let i = 0; i < evalGrid.length; i++) {
      const pt = evalGrid[i];
      if (haversineDistanceKm(cand.lat, cand.lon, pt.lat, pt.lon) <= newRadiusKm) {
        if (alreadyCovered[i] === 0) {
          newlyCovered += 1;
        } else {
          overlapCount += 1;
        }
      }
    }

    // Prefer maximum new coverage; break ties by avoiding overlap and staying slightly closer to center
    const distFromCenterRatio =
      haversineDistanceKm(center[0], center[1], cand.lat, cand.lon) /
      Math.max(1, stageRadiusKm);
    const score = newlyCovered * 100 - overlapCount * 6 - distFromCenterRatio * 2;

    if (score > bestScore) {
      bestScore = score;
      bestCandidate = cand;
      bestNewlyCovered = newlyCovered;
    }
  }

  const currentCoveragePercent =
    Math.round((currentCoveredCount / totalPoints) * 1000) / 10;
  const projectedCoveragePercent =
    Math.round(
      (Math.min(totalPoints, currentCoveredCount + bestNewlyCovered) / totalPoints) *
        1000
    ) / 10;
  const gainPercent = Math.max(
    0,
    Math.round((projectedCoveragePercent - currentCoveragePercent) * 10) / 10
  );

  const sectorLabel = describeDirectionalSector(
    center,
    bestCandidate.lat,
    bestCandidate.lon,
    stageRadiusKm
  );

  let rationale: string;
  if (currentCoveredCount === 0) {
    rationale = `Idealer Erststandort im ${sectorLabel} für maximale Grundabdeckung.`;
  } else if (gainPercent <= 0.1) {
    rationale = `Einsatzgebiet ist bereits nahezu vollständig abgedeckt. Zusätzliche Redundanz im ${sectorLabel}.`;
  } else {
    rationale = `Schließt die größte Lücke im ${sectorLabel} bei minimaler Überlappung.`;
  }

  return {
    org: targetOrg,
    recommendedKind,
    lat: bestCandidate.lat,
    lon: bestCandidate.lon,
    radiusKm: newRadiusKm,
    currentCoveragePercent,
    projectedCoveragePercent,
    gainPercent,
    sectorLabel,
    rationale,
  };
}

/**
 * Liefert alle für einen Wachentyp zulässigen Fahrzeuge für manuelle Dropdown-Anpassungen.
 */
export function getAllowedVehiclesForStationKind(
  stationKind: FleetStationKind
): PlannerVehicleSpec[] {
  const spec = FLEET_STATION_KINDS.find((k) => k.id === stationKind);
  const allowedOrgs = new Set<PlannerOrg>(spec?.orgs ?? ['fw']);
  return PLANNER_VEHICLES.filter((v) => allowedOrgs.has(v.org));
}

function buildSlotSpecificRationale(
  vehicle: PlannerVehicleSpec,
  occurrenceIndex: number,
  phase: GamePhase,
  focus: TacticalFocus
): string {
  if (occurrenceIndex > 1) {
    if (focus === 'high_frequency') {
      return `Zusätzliches ${vehicle.code} für parallele Einsätze ohne Rückstau im Tagesgeschäft.`;
    }
    return `Erhöht die Parallelauslastung als ${occurrenceIndex}. ${vehicle.code} am Standort.`;
  }

  if (phase === 'start' && vehicle.id === 'lf10') {
    return 'Besonders günstiger Einstieg für sichere Grundabdeckung in der Startphase.';
  }
  if (focus === 'special_ops' && (vehicle.id === 'rw' || vehicle.id === 'gwg' || vehicle.id === 'gwsan' || vehicle.id === 'grukw')) {
    return `${vehicle.defaultRationale} Priorisiert für den Schwerpunkt Sonder- & Großlagen.`;
  }
  return vehicle.defaultRationale;
}

/**
 * Berechnet die komplette Stellplatz-Belegung für Tab 2 inklusive
 * optionaler manueller Überschreibungen einzelner Stellplätze.
 */
export function buildStationFleetRecommendation(params: {
  stationKind: FleetStationKind;
  slotCount: number;
  phase: GamePhase;
  focus: TacticalFocus;
  manualOverrides?: Record<number, string>;
}): FleetRecommendationSummary {
  const safeSlots = Math.max(1, Math.min(20, Math.round(params.slotCount)));
  const baseSequence =
    FLEET_RECOMMENDATION_SEQUENCES[params.stationKind][params.phase][params.focus];
  const allowed = getAllowedVehiclesForStationKind(params.stationKind);
  const fallbackVehicle = allowed[0] ?? PLANNER_VEHICLES[0];

  const seenCount = new Map<string, number>();
  const slots: RecommendedSlot[] = [];

  for (let idx = 0; idx < safeSlots; idx++) {
    const slotIndex = idx + 1;
    const defaultId = baseSequence[idx % baseSequence.length];
    const overrideId = params.manualOverrides?.[slotIndex];
    const resolvedVehicle =
      (overrideId && PLANNER_VEHICLE_BY_ID[overrideId]) ||
      PLANNER_VEHICLE_BY_ID[defaultId] ||
      fallbackVehicle;

    const isCustomized = Boolean(overrideId && overrideId !== defaultId);
    const nextOcc = (seenCount.get(resolvedVehicle.id) ?? 0) + 1;
    seenCount.set(resolvedVehicle.id, nextOcc);

    slots.push({
      slotIndex,
      vehicle: resolvedVehicle,
      isCustomized,
      rationale: isCustomized
        ? `Manuell gewählt: ${resolvedVehicle.defaultRationale}`
        : buildSlotSpecificRationale(
            resolvedVehicle,
            nextOcc,
            params.phase,
            params.focus
          ),
    });
  }

  let totalPurchaseCostEur = 0;
  let totalDailyUpkeepEur = 0;
  const capSet = new Set<string>();

  for (const s of slots) {
    totalPurchaseCostEur += s.vehicle.purchaseCostEur;
    totalDailyUpkeepEur += s.vehicle.dailyUpkeepEur;
    for (const c of s.vehicle.capabilities) {
      capSet.add(c);
    }
  }

  return {
    stationKind: params.stationKind,
    slotCount: safeSlots,
    phase: params.phase,
    focus: params.focus,
    slots,
    totalPurchaseCostEur,
    totalDailyUpkeepEur,
    capabilities: Array.from(capSet),
  };
}

/**
 * Formatiert die komplette Wachen-Konfiguration aus Tab 2 als sauberen
 * Klartext zum Kopieren oder Teilen im Verband.
 */
export function formatFleetRecommendationText(
  summary: FleetRecommendationSummary,
  stationDisplayName?: string
): string {
  const kindLabel =
    FLEET_STATION_KINDS.find((k) => k.id === summary.stationKind)?.label ??
    'Wache';
  const phaseLabel =
    GAME_PHASES.find((p) => p.id === summary.phase)?.label ?? summary.phase;
  const focusLabel =
    TACTICAL_FOCUSES.find((f) => f.id === summary.focus)?.label ?? summary.focus;

  const fmtEur = (n: number) =>
    new Intl.NumberFormat('de-DE', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 0,
    }).format(n);

  const headerTitle = stationDisplayName?.trim()
    ? `${stationDisplayName.trim()} (${kindLabel})`
    : kindLabel;

  const lines: string[] = [
    `CADKit Wachplaner: ${headerTitle}`,
    `Konfiguration: ${summary.slotCount} Stellplätze, ${phaseLabel}, Schwerpunkt ${focusLabel}`,
    `Geschätzte Kosten: ${fmtEur(summary.totalPurchaseCostEur)} Kauf, ${fmtEur(summary.totalDailyUpkeepEur)}/Tag Unterhalt`,
    `Aufgabenbereiche: ${summary.capabilities.join(', ')}`,
    '',
  ];

  for (const slot of summary.slots) {
    const orgShort = PLANNER_ORG_META[slot.vehicle.org].short;
    const mods =
      slot.vehicle.recommendedModules.length > 0
        ? ` [Module: ${slot.vehicle.recommendedModules.join(', ')}]`
        : '';
    lines.push(
      `Stellplatz ${slot.slotIndex}: ${slot.vehicle.code} (${orgShort})${mods}`
    );
  }

  return lines.join('\n');
}
