import { NextRequest, NextResponse } from 'next/server';
import type { LatLngTuple } from '@/lib/gis-math';

const OSRM_BASE_URL = 'https://router.project-osrm.org/route/v1/driving';
const USER_AGENT =
  'CADKit-Realbau-GIS/1.0 (https://bn6qmdckirx.infomaniak.site; support-ck@ik.me)';

function parseCoord(raw: string | null, min: number, max: number): number | null {
  if (raw === null) return null;
  const val = Number(raw);
  if (!Number.isFinite(val) || val < min || val > max) return null;
  return val;
}

interface OsrmRouteResponse {
  code?: string;
  routes?: Array<{
    distance: number;
    duration: number;
    geometry?: {
      type: string;
      coordinates: [number, number][];
    };
  }>;
}

export async function GET(req: NextRequest) {
  const fromLat = parseCoord(req.nextUrl.searchParams.get('fromLat'), -85, 85);
  const fromLon = parseCoord(req.nextUrl.searchParams.get('fromLon'), -180, 180);
  const toLat = parseCoord(req.nextUrl.searchParams.get('toLat'), -85, 85);
  const toLon = parseCoord(req.nextUrl.searchParams.get('toLon'), -180, 180);

  if (
    fromLat === null ||
    fromLon === null ||
    toLat === null ||
    toLon === null
  ) {
    return NextResponse.json(
      { error: 'Ungültige Start- oder Zielkoordinaten für das Routing.' },
      { status: 400 }
    );
  }

  const coordsSegment = `${fromLon.toFixed(6)},${fromLat.toFixed(6)};${toLon.toFixed(6)},${toLat.toFixed(6)}`;
  const url = `${OSRM_BASE_URL}/${coordsSegment}?overview=full&geometries=geojson`;

  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(9000),
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: 'OSRM Routing-Server derzeit nicht erreichbar.' },
        { status: 502 }
      );
    }

    const data = (await res.json()) as OsrmRouteResponse;
    const route = data.routes?.[0];
    if (data.code !== 'Ok' || !route || !route.geometry?.coordinates) {
      return NextResponse.json(
        { error: 'Keine befahrbare Straßenroute zwischen diesen Punkten gefunden.' },
        { status: 404 }
      );
    }

    const coordinates: LatLngTuple[] = route.geometry.coordinates.map(
      ([lon, lat]) => [Number(lat.toFixed(6)), Number(lon.toFixed(6))]
    );

    return NextResponse.json({
      distanceMeters: Math.round(route.distance),
      durationSeconds: Math.round(route.duration),
      coordinates,
    });
  } catch {
    return NextResponse.json(
      { error: 'Zeitüberschreitung beim Abruf der Straßenroute.' },
      { status: 504 }
    );
  }
}
