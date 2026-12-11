import { NextRequest, NextResponse } from 'next/server';
import {
  extractEditableRingFromGeoJson,
  type GeocodeResult,
} from '@/lib/gis-math';

const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';
const USER_AGENT =
  'CADKit-Realbau-GIS/1.0 (https://bn6qmdckirx.infomaniak.site; support-ck@ik.me)';

interface CacheEntry {
  expiresAt: number;
  data: GeocodeResult[];
}

const geocodeCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 1000 * 60 * 15; // 15 minutes
const MAX_CACHE_ENTRIES = 80;

interface RawNominatimItem {
  place_id: number;
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
  boundingbox?: [string, string, string, string];
  geojson?: unknown;
  osm_type?: string;
  osm_id?: number;
}

export async function GET(req: NextRequest) {
  const query = (req.nextUrl.searchParams.get('q') ?? '').trim();
  const includePolygon = req.nextUrl.searchParams.get('polygon') === '1';

  if (query.length < 2 || query.length > 120) {
    return NextResponse.json(
      { error: 'Bitte gib einen gültigen Suchbegriff (2–120 Zeichen) ein.' },
      { status: 400 }
    );
  }

  const cacheKey = `${query.toLowerCase()}::${includePolygon ? 'poly' : 'pt'}`;
  const cached = geocodeCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json({ results: cached.data, cached: true });
  }

  const params = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '6',
    'accept-language': 'de',
  });
  if (includePolygon) {
    params.set('polygon_geojson', '1');
    params.set('polygon_threshold', '0.002');
  }

  try {
    const upstream = await fetch(`${NOMINATIM_SEARCH_URL}?${params.toString()}`, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(9000),
      cache: 'no-store',
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: 'OpenStreetMap Nominatim ist momentan ausgelastet. Bitte kurz erneut versuchen.' },
        { status: 502 }
      );
    }

    const rawItems = (await upstream.json()) as RawNominatimItem[];
    if (!Array.isArray(rawItems)) {
      return NextResponse.json({ results: [] });
    }

    const results: GeocodeResult[] = rawItems
      .map((item): GeocodeResult | null => {
        const lat = Number(item.lat);
        const lon = Number(item.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

        let boundingBox: [number, number, number, number] | undefined;
        if (
          Array.isArray(item.boundingbox) &&
          item.boundingbox.length === 4
        ) {
          // Nominatim returns [south, north, west, east]
          const south = Number(item.boundingbox[0]);
          const north = Number(item.boundingbox[1]);
          const west = Number(item.boundingbox[2]);
          const east = Number(item.boundingbox[3]);
          if (
            Number.isFinite(south) &&
            Number.isFinite(north) &&
            Number.isFinite(west) &&
            Number.isFinite(east)
          ) {
            boundingBox = [south, west, north, east];
          }
        }

        const shortName =
          item.name?.trim() ||
          item.display_name.split(',')[0]?.trim() ||
          query;

        return {
          placeId: item.place_id,
          displayName: item.display_name,
          shortName,
          lat: Number(lat.toFixed(6)),
          lon: Number(lon.toFixed(6)),
          boundingBox,
          boundaryRing: includePolygon
            ? extractEditableRingFromGeoJson(item.geojson, 36)
            : undefined,
          osmType: item.osm_type,
          osmId: item.osm_id,
        };
      })
      .filter((x): x is GeocodeResult => x !== null);

    if (geocodeCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = geocodeCache.keys().next().value;
      if (oldestKey) geocodeCache.delete(oldestKey);
    }
    geocodeCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      data: results,
    });

    return NextResponse.json({ results, cached: false });
  } catch {
    return NextResponse.json(
      { error: 'Verbindung zur OpenStreetMap-Ortsuche fehlgeschlagen.' },
      { status: 504 }
    );
  }
}
