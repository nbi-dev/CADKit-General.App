import { NextRequest, NextResponse } from 'next/server';
import {
  parseOverpassElementsToStations,
  type OverpassElement,
  type RealOsmStation,
} from '@/lib/gis-math';

const OVERPASS_ENDPOINTS = [
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

const USER_AGENT =
  'CADKit-Realbau-GIS/1.0 (https://bn6qmdckirx.infomaniak.site; support-ck@ik.me)';

interface CacheEntry {
  expiresAt: number;
  stations: RealOsmStation[];
  source: string;
}

const stationCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 1000 * 60 * 10; // 10 minutes
const MAX_CACHE_ENTRIES = 60;

function parseBoundedNumber(
  raw: string | null,
  min: number,
  max: number
): number | null {
  if (raw === null) return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

export async function GET(req: NextRequest) {
  const south = parseBoundedNumber(req.nextUrl.searchParams.get('south'), -85, 85);
  const west = parseBoundedNumber(req.nextUrl.searchParams.get('west'), -180, 180);
  const north = parseBoundedNumber(req.nextUrl.searchParams.get('north'), -85, 85);
  const east = parseBoundedNumber(req.nextUrl.searchParams.get('east'), -180, 180);

  if (
    south === null ||
    west === null ||
    north === null ||
    east === null ||
    south >= north ||
    west >= east
  ) {
    return NextResponse.json(
      { error: 'Ungültige Kartenbegrenzung (Bounding Box).' },
      { status: 400 }
    );
  }

  // Protect Overpass from excessively huge global queries by gently clamping span
  const latSpan = north - south;
  const lonSpan = east - west;
  if (latSpan > 0.85 || lonSpan > 1.35) {
    return NextResponse.json(
      {
        error:
          'Kartenausschnitt zu groß — bitte etwas näher heranzoomen, um reale OSM-Wachen zu laden.',
        code: 'ZOOM_IN_REQUIRED',
      },
      { status: 400 }
    );
  }

  // Round to 3 decimal places (~100 m) for effective cache hits
  const s = south.toFixed(3);
  const w = west.toFixed(3);
  const n = north.toFixed(3);
  const e = east.toFixed(3);
  const cacheKey = `${s},${w},${n},${e}`;

  const cached = stationCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json({
      stations: cached.stations,
      source: cached.source,
      cached: true,
    });
  }

  const bbox = `${s},${w},${n},${e}`;
  const overpassQuery = `[out:json][timeout:10];(nwr["amenity"="fire_station"](${bbox});nwr["amenity"="police"](${bbox});nwr["amenity"="hospital"](${bbox});nwr["emergency"="ambulance_station"](${bbox}););out center qt 160;`;

  let lastError = 'Overpass API nicht erreichbar';

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const body = new URLSearchParams({ data: overpassQuery });
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'User-Agent': USER_AGENT,
          Accept: 'application/json',
        },
        body: body.toString(),
        signal: AbortSignal.timeout(5000),
        cache: 'no-store',
      });

      if (!res.ok) {
        lastError = `Overpass HTTP ${res.status}`;
        continue;
      }

      const contentType = res.headers.get('content-type') ?? '';
      if (!contentType.includes('json')) {
        lastError = 'Overpass lieferte kein JSON';
        continue;
      }

      const payload = (await res.json()) as { elements?: OverpassElement[] };
      const elements = Array.isArray(payload.elements) ? payload.elements : [];
      const stations = parseOverpassElementsToStations(elements);

      if (stationCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = stationCache.keys().next().value;
        if (oldestKey) stationCache.delete(oldestKey);
      }
      const host = new URL(endpoint).hostname;
      stationCache.set(cacheKey, {
        expiresAt: Date.now() + CACHE_TTL_MS,
        stations,
        source: host,
      });

      return NextResponse.json({
        stations,
        source: host,
        cached: false,
      });
    } catch {
      lastError = 'Zeitüberschreitung beim Abruf der OSM-Wachen';
    }
  }

  return NextResponse.json(
    {
      error: 'Overpass-Server aktuell ausgelastet',
      detail: lastError,
    },
    { status: 503 }
  );
}
