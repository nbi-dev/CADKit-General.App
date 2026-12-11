export interface BerlinSectorSpec {
  id: 'west' | 'mitte' | 'ost';
  label: string;
  sublabel: string;
  bounds: [[number, number], [number, number]];
  labelPosition: [number, number];
  tintDark: string;
  tintLight: string;
}

export interface BerlinStationMarker {
  id: string;
  org: 'FW' | 'POL' | 'RD';
  shortName: string;
  fullName: string;
  sector: 'West' | 'Mitte' | 'Ost';
  lat: number;
  lon: number;
  color: string;
  badgeText: string;
}

export const BERLIN_CENTER: [number, number] = [52.512, 13.395];
export const BERLIN_DEFAULT_ZOOM = 12.0;

/**
 * Default public CARTO Basemaps key fallback for local development when
 * NEXT_PUBLIC_CARTO_API_KEY is not configured in the environment.
 */
export const DEFAULT_CARTO_API_KEY = 'cb1_5nhg_1_71195edc2bc380a5079c6e47';

/**
 * 1x1 transparent PNG used as Leaflet errorTileUrl so failed tiles never render
 * broken-image icons or watermark graphics.
 */
export const TRANSPARENT_TILE_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

export function resolveCartoApiKey(envKey?: string | null): string {
  const trimmed = envKey?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : DEFAULT_CARTO_API_KEY;
}

export function buildCartoVoyagerTileUrl(apiKey: string): string {
  const safeKey = encodeURIComponent(resolveCartoApiKey(apiKey));
  return `https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=${safeKey}`;
}

export function buildCartoDarkMatterTileUrl(apiKey: string): string {
  const safeKey = encodeURIComponent(resolveCartoApiKey(apiKey));
  return `https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png?key=${safeKey}`;
}

export function buildCartoPositronTileUrl(apiKey: string): string {
  const safeKey = encodeURIComponent(resolveCartoApiKey(apiKey));
  return `https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png?key=${safeKey}`;
}

export function buildCartoVoyagerVectorStyleUrl(apiKey: string): string {
  const safeKey = encodeURIComponent(resolveCartoApiKey(apiKey));
  return `https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json?key=${safeKey}`;
}

/**
 * Three subtle operational sectors dividing the visible Berlin metropolitan map
 * into West, Mitte, and Ost.
 */
export const BERLIN_SECTORS: BerlinSectorSpec[] = [
  {
    id: 'west',
    label: 'SEKTOR WEST',
    sublabel: 'Charlottenburg · Spandau',
    bounds: [
      [52.42, 13.10],
      [52.61, 13.335],
    ],
    labelPosition: [52.551, 13.245],
    tintDark: 'rgba(239, 68, 68, 0.03)',
    tintLight: 'rgba(239, 68, 68, 0.04)',
  },
  {
    id: 'mitte',
    label: 'SEKTOR MITTE',
    sublabel: 'Regierungsviertel · Kreuzberg',
    bounds: [
      [52.42, 13.335],
      [52.61, 13.455],
    ],
    labelPosition: [52.5645, 13.395],
    tintDark: 'rgba(37, 99, 235, 0.025)',
    tintLight: 'rgba(37, 99, 235, 0.035)',
  },
  {
    id: 'ost',
    label: 'SEKTOR OST',
    sublabel: 'Friedrichshain · Lichtenberg',
    bounds: [
      [52.42, 13.455],
      [52.61, 13.68],
    ],
    labelPosition: [52.551, 13.545],
    tintDark: 'rgba(245, 158, 11, 0.028)',
    tintLight: 'rgba(245, 158, 11, 0.04)',
  },
];

/**
 * Sector boundary longitudes separating West | Mitte | Ost across Berlin.
 */
export const BERLIN_SECTOR_DIVIDERS: [[number, number], [number, number]][] = [
  [
    [52.42, 13.335],
    [52.61, 13.335],
  ],
  [
    [52.42, 13.455],
    [52.61, 13.455],
  ],
];

/**
 * Three major real-world Berlin emergency dispatch & medical locations:
 * 1. Berliner Feuerwehr — Zentrale Leitstelle (Charlottenburg-Nord, Sektor West)
 * 2. Charité — Campus Mitte / Rettungsdienst & ZNA (Sektor Mitte)
 * 3. Polizei Berlin — Direktion Ost / Einsatzleitstelle (Lichtenberg / Ost-Korridor, Sektor Ost)
 */
export const BERLIN_MAJOR_STATIONS: BerlinStationMarker[] = [
  {
    id: 'berlin-fw-leitstelle',
    org: 'FW',
    shortName: 'Berliner Feuerwehr',
    fullName: 'Leitstelle & Wache West',
    sector: 'West',
    lat: 52.5445,
    lon: 13.2560,
    color: '#EF4444',
    badgeText: 'FW',
  },
  {
    id: 'berlin-rd-charite',
    org: 'RD',
    shortName: 'Charité Campus Mitte',
    fullName: 'Rettungsdienst & ZNA',
    sector: 'Mitte',
    lat: 52.4950,
    lon: 13.2620,
    color: '#F59E0B',
    badgeText: 'RD',
  },
  {
    id: 'berlin-pol-leitstelle',
    org: 'POL',
    shortName: 'Polizei Berlin',
    fullName: 'Direktion & Einsatzleitstelle',
    sector: 'Ost',
    lat: 52.5230,
    lon: 13.5320,
    color: '#2563EB',
    badgeText: 'POL',
  },
];
