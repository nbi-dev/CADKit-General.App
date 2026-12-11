/**
 * Pure geodesic GIS math, OpenStreetMap Overpass parsing, response-time calculation,
 * and GeoJSON export helpers for CADKit Map.
 * Decoupled from React & Leaflet so every formula and parser is deterministically unit-tested.
 */

import type { OrganizationType } from './kitcad-math';

export type LatLngTuple = [number, number]; // [lat, lon]

export interface RealOsmStation {
  id: string;
  osmType: 'node' | 'way' | 'relation';
  osmNumericId: number;
  osmId: string; // e.g. "way/289448248"
  osmUrl: string;
  name: string;
  org: OrganizationType;
  categoryLabel: string; // e.g. "Berufsfeuerwehr", "Freiwillige Feuerwehr", "Klinik / ZNA", "Rettungswache", "Polizeiwache"
  operator?: string;
  address?: string;
  lat: number;
  lon: number;
  isVolunteer: boolean;
  responseDelaySec: number;
}

export interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export interface GeocodeResult {
  placeId: number;
  displayName: string;
  shortName: string;
  lat: number;
  lon: number;
  boundingBox?: [number, number, number, number]; // [south, west, north, east]
  boundaryRing?: LatLngTuple[]; // Outer ring simplified for direct polygon import
  osmType?: string;
  osmId?: number;
}

export interface RouteEstimate {
  distanceMeters: number;
  baseDriveSec: number;
  adjustedDriveSec: number;
  dispatchDelaySec: number;
  totalArrivalSec: number;
  withinEightMin: boolean;
}

const EARTH_RADIUS_M = 6378137;
const DEG_TO_RAD = Math.PI / 180;

/**
 * Escapes untrusted text (such as live OpenStreetMap tags) before inserting into
 * Leaflet HTML popups or tooltips.
 */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Computes exact WGS84 spherical geodesic area in km² using Chamberlain & Duquette's
 * spherical excess algorithm (matching Turf.js / Leaflet GeometryUtil accuracy).
 */
export function computeSphericalPolygonAreaKm2(ring: LatLngTuple[]): number {
  if (ring.length < 3) return 0;

  const pts: LatLngTuple[] = [...ring];
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    pts.push(first);
  }

  let total = 0;
  const len = pts.length - 1;
  for (let i = 0; i < len; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % len];
    const p3 = pts[(i + 2) % len];

    const lon1 = p1[1] * DEG_TO_RAD;
    const lon3 = p3[1] * DEG_TO_RAD;
    const lat2 = p2[0] * DEG_TO_RAD;

    total += (lon3 - lon1) * Math.sin(lat2);
  }

  const areaM2 = Math.abs((total * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
  return Number((areaM2 / 1_000_000).toFixed(2));
}

/**
 * Computes great-circle Haversine distance in km between two WGS84 points.
 */
export function computeHaversineDistanceKm(
  a: LatLngTuple,
  b: LatLngTuple
): number {
  const dLat = (b[0] - a[0]) * DEG_TO_RAD;
  const dLon = (b[1] - a[1]) * DEG_TO_RAD;
  const lat1 = a[0] * DEG_TO_RAD;
  const lat2 = b[0] * DEG_TO_RAD;

  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  return (2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)))) / 1000;
}

/**
 * Computes the geometric centroid of a polygon ring.
 */
export function computePolygonCentroid(ring: LatLngTuple[]): LatLngTuple | null {
  if (ring.length === 0) return null;
  let sumLat = 0;
  let sumLon = 0;
  for (const [lat, lon] of ring) {
    sumLat += lat;
    sumLon += lon;
  }
  return [sumLat / ring.length, sumLon / ring.length];
}

/**
 * Creates a regular geodesic polygon around a real center coordinate matching a
 * given target radius (e.g. Rescue Operator Stage 1 = 5 km -> Stage 7 = 35 km).
 * Uses `scaleFactor` (default 0.985) so the polygon starts safely inside the 100 % ring
 * and comfortably above the 90 % leaderboard floor.
 */
export function createStagePolygonRing(
  centerLat: number,
  centerLon: number,
  radiusKm: number,
  sides = 12,
  scaleFactor = 0.985
): LatLngTuple[] {
  const safeSides = Math.max(4, Math.min(64, Math.round(sides)));
  const effectiveRadiusM = Math.max(200, radiusKm * 1000 * scaleFactor);
  const angularDistance = effectiveRadiusM / EARTH_RADIUS_M;
  const lat1 = centerLat * DEG_TO_RAD;
  const lon1 = centerLon * DEG_TO_RAD;

  const ring: LatLngTuple[] = [];
  for (let i = 0; i < safeSides; i++) {
    const bearing = (i / safeSides) * Math.PI * 2;
    const lat2 = Math.asin(
      Math.sin(lat1) * Math.cos(angularDistance) +
        Math.cos(lat1) * Math.sin(angularDistance) * Math.cos(bearing)
    );
    const lon2 =
      lon1 +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(lat1),
        Math.cos(angularDistance) - Math.sin(lat1) * Math.sin(lat2)
      );
    ring.push([
      Number((lat2 / DEG_TO_RAD).toFixed(6)),
      Number((lon2 / DEG_TO_RAD).toFixed(6)),
    ]);
  }
  return ring;
}

/**
 * Extracts and simplifies the largest outer ring from a Nominatim GeoJSON Polygon
 * or MultiPolygon so it stays lightweight and directly vertex-editable in Leaflet.
 */
export function extractEditableRingFromGeoJson(
  geojson: unknown,
  maxVertices = 36
): LatLngTuple[] | undefined {
  if (!geojson || typeof geojson !== 'object') return undefined;
  const record = geojson as { type?: string; coordinates?: unknown };

  let rawLonLatRing: unknown[] | null = null;

  if (record.type === 'Polygon' && Array.isArray(record.coordinates)) {
    const outer = record.coordinates[0];
    if (Array.isArray(outer)) rawLonLatRing = outer;
  } else if (
    record.type === 'MultiPolygon' &&
    Array.isArray(record.coordinates)
  ) {
    // Pick the polygon with the most vertices (main administrative area)
    let best: unknown[] | null = null;
    for (const poly of record.coordinates) {
      if (Array.isArray(poly) && Array.isArray(poly[0])) {
        if (!best || poly[0].length > best.length) {
          best = poly[0];
        }
      }
    }
    rawLonLatRing = best;
  }

  if (!rawLonLatRing || rawLonLatRing.length < 4) return undefined;

  const parsed: LatLngTuple[] = [];
  for (const pt of rawLonLatRing) {
    if (
      Array.isArray(pt) &&
      pt.length >= 2 &&
      typeof pt[0] === 'number' &&
      typeof pt[1] === 'number' &&
      Number.isFinite(pt[0]) &&
      Number.isFinite(pt[1])
    ) {
      parsed.push([Number(pt[1].toFixed(6)), Number(pt[0].toFixed(6))]);
    }
  }

  if (parsed.length < 4) return undefined;

  // Drop closing duplicate vertex if present
  const first = parsed[0];
  const last = parsed[parsed.length - 1];
  if (first[0] === last[0] && first[1] === last[1]) {
    parsed.pop();
  }

  if (parsed.length <= maxVertices) return parsed;

  // Uniform index downsampling preserves outer silhouette while keeping vertices draggable
  const step = parsed.length / maxVertices;
  const simplified: LatLngTuple[] = [];
  for (let i = 0; i < maxVertices; i++) {
    simplified.push(parsed[Math.floor(i * step)]);
  }
  return simplified;
}

/**
 * Classifies and deduplicates real Overpass API elements into CADKit RealOsmStation records.
 */
export function parseOverpassElementsToStations(
  elements: OverpassElement[]
): RealOsmStation[] {
  const raw: RealOsmStation[] = [];

  for (const el of elements) {
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (
      typeof lat !== 'number' ||
      typeof lon !== 'number' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon)
    ) {
      continue;
    }

    const tags = el.tags ?? {};
    const amenity = tags.amenity ?? '';
    const emergency = tags.emergency ?? '';

    let org: OrganizationType | null = null;
    let categoryLabel = '';
    let isVolunteer = false;
    let responseDelaySec = 45;

    if (amenity === 'fire_station') {
      org = 'FW';
      const nameLower = (tags.name ?? '').toLowerCase();
      const operatorLower = (tags.operator ?? '').toLowerCase();
      const fireType = (tags['fire_station:type'] ?? '').toLowerCase();

      isVolunteer =
        fireType === 'volunteer' ||
        nameLower.includes('freiwillig') ||
        nameLower.startsWith('ff ') ||
        nameLower.includes(' ff ') ||
        nameLower.includes('löschzug') ||
        nameLower.includes('löschgruppe') ||
        nameLower.includes('ortsfeuerwehr') ||
        operatorLower.includes('freiwillig');

      categoryLabel = isVolunteer
        ? 'Freiwillige Feuerwehr'
        : 'Berufs- / Hauptamtliche FW';
      responseDelaySec = isVolunteer ? 210 : 45;
    } else if (emergency === 'ambulance_station') {
      org = 'RD';
      categoryLabel = 'Rettungswache';
      responseDelaySec = 50;
    } else if (amenity === 'hospital') {
      org = 'RD';
      categoryLabel = 'Klinik / Notaufnahme';
      responseDelaySec = 60;
    } else if (amenity === 'police') {
      org = 'POL';
      categoryLabel = 'Polizeiwache';
      responseDelaySec = 35;
    }

    if (!org) continue;

    const fallbackName =
      org === 'FW'
        ? 'Feuerwache (OSM)'
        : org === 'POL'
          ? 'Polizeiwache (OSM)'
          : amenity === 'hospital'
            ? 'Krankenhaus (OSM)'
            : 'Rettungswache (OSM)';

    const name = (tags.name || tags.short_name || tags.operator || fallbackName).trim();
    const streetParts = [tags['addr:street'], tags['addr:housenumber']]
      .filter(Boolean)
      .join(' ');
    const cityParts = [tags['addr:postcode'], tags['addr:city'] || tags['addr:suburb']]
      .filter(Boolean)
      .join(' ');
    const address = [streetParts, cityParts].filter(Boolean).join(', ') || undefined;

    const osmId = `${el.type}/${el.id}`;
    raw.push({
      id: osmId,
      osmType: el.type,
      osmNumericId: el.id,
      osmId,
      osmUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
      name,
      org,
      categoryLabel,
      operator: tags.operator?.trim() || undefined,
      address,
      lat: Number(lat.toFixed(6)),
      lon: Number(lon.toFixed(6)),
      isVolunteer,
      responseDelaySec,
    });
  }

  // Deduplicate OSM node+way pairs representing the same real station (within 65 m, same org)
  // Prefer entries with a specific non-fallback name and address.
  const score = (s: RealOsmStation) =>
    (s.name.endsWith('(OSM)') ? 0 : 4) +
    (s.address ? 2 : 0) +
    (s.osmType === 'way' ? 1 : 0);

  raw.sort((a, b) => score(b) - score(a));

  const deduped: RealOsmStation[] = [];
  for (const candidate of raw) {
    const duplicate = deduped.some(
      (existing) =>
        existing.org === candidate.org &&
        computeHaversineDistanceKm(
          [existing.lat, existing.lon],
          [candidate.lat, candidate.lon]
        ) < 0.065
    );
    if (!duplicate) {
      deduped.push(candidate);
    }
  }

  return deduped;
}

/**
 * Computes arrival time for a real OSRM road route including optional Sonderrechte
 * speed advantage (-20 % road travel time) and FF-Ausrückzeit (+210 s).
 */
export function computeResponseEstimate(
  distanceMeters: number,
  baseDriveSec: number,
  isVolunteer: boolean,
  includeFfDelay: boolean,
  emergencyRights: boolean
): RouteEstimate {
  const safeDist = Math.max(0, distanceMeters);
  const safeDrive = Math.max(0, baseDriveSec);
  const adjustedDriveSec = Math.round(
    emergencyRights ? safeDrive * 0.8 : safeDrive
  );
  const dispatchDelaySec = isVolunteer
    ? includeFfDelay
      ? 210
      : 45
    : 45;
  const totalArrivalSec = adjustedDriveSec + dispatchDelaySec;

  return {
    distanceMeters: Math.round(safeDist),
    baseDriveSec: Math.round(safeDrive),
    adjustedDriveSec,
    dispatchDelaySec,
    totalArrivalSec,
    withinEightMin: totalArrivalSec <= 480,
  };
}

/**
 * Formats seconds cleanly into German dispatch duration (e.g. "6:45 Min.").
 */
export function formatDurationDE(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}\u00A0Min.`;
}

/**
 * Builds a ready-to-copy German Support / Realbau station report using real OSM metadata.
 */
export function buildSupportReportText(station: RealOsmStation): string {
  const lines = [
    'OSM-Standortmeldung (CADKit Map)',
    `Wache: ${station.name}`,
    `Organisation: ${station.org} (${station.categoryLabel})`,
    ...(station.address ? [`Adresse: ${station.address}`] : []),
    `Koordinaten: ${station.lat.toFixed(5)}° N, ${station.lon.toFixed(5)}° O`,
    `OSM-Referenz: ${station.osmId} (${station.osmUrl})`,
    'Quelle: Reale Geodaten gemäß © OpenStreetMap-Mitwirkende (ODbL 1.0).',
  ];
  return lines.join('\n');
}

/**
 * Generates an RFC 7946 GeoJSON FeatureCollection for external reuse / backup.
 */
export function buildWorkspaceGeoJson(
  polygonRing: LatLngTuple[],
  stations: RealOsmStation[],
  meta: { stage: number; areaKm2: number; ratioPercent: number; regionName: string }
): string {
  const features: Record<string, unknown>[] = [];

  if (polygonRing.length >= 3) {
    const closedLonLat = [...polygonRing, polygonRing[0]].map(([lat, lon]) => [
      lon,
      lat,
    ]);
    features.push({
      type: 'Feature',
      properties: {
        kind: 'dispatch_area_polygon',
        region: meta.regionName,
        stage: meta.stage,
        areaKm2: meta.areaKm2,
        ratioPercent: meta.ratioPercent,
      },
      geometry: {
        type: 'Polygon',
        coordinates: [closedLonLat],
      },
    });
  }

  for (const s of stations) {
    features.push({
      type: 'Feature',
      properties: {
        kind: 'osm_station',
        name: s.name,
        org: s.org,
        category: s.categoryLabel,
        isVolunteer: s.isVolunteer,
        address: s.address ?? null,
        osmId: s.osmId,
        osmUrl: s.osmUrl,
      },
      geometry: {
        type: 'Point',
        coordinates: [s.lon, s.lat],
      },
    });
  }

  return JSON.stringify(
    {
      type: 'FeatureCollection',
      metadata: {
        generator: 'CADKit Map (OpenStreetMap ODbL 1.0)',
        exportedAt: new Date().toISOString(),
        ...meta,
      },
      features,
    },
    null,
    2
  );
}
