'use client';

import React, { useState, useMemo, useCallback, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Copy,
  Check,
  Clock,
  Layers,
  MapPin,
  Search,
  RefreshCw,
  Pencil,
  Route,
  MousePointer2,
  Undo2,
  Trash2,
  Download,
  ExternalLink,
  Navigation,
  Compass,
  ShieldAlert,
  Loader2,
  Globe,
} from 'lucide-react';
import {
  POLYGON_STAGES,
  evaluatePolygonBudget,
  formatAreaDE,
  formatPercentDE,
  formatNumberDE,
  type OrganizationType,
} from '@/lib/kitcad-math';
import {
  computeSphericalPolygonAreaKm2,
  computeHaversineDistanceKm,
  createStagePolygonRing,
  computeResponseEstimate,
  formatDurationDE,
  buildSupportReportText,
  buildWorkspaceGeoJson,
  type LatLngTuple,
  type RealOsmStation,
  type GeocodeResult,
} from '@/lib/gis-math';
import {
  InteractiveLeafletMap,
  type GisToolMode,
  type MapViewportCommand,
} from '@/components/InteractiveLeafletMap';
import { TransitionLink } from '@/components/AppTransitionProvider';
import { AnimatedMetric } from '@/components/AnimatedMetric';
import { HoldToDeleteButton } from '@/components/HoldToDeleteButton';
import { cn } from '@/lib/utils';

const INITIAL_CENTER: LatLngTuple = [52.52, 13.405]; // Berlin Mitte
const INITIAL_STAGE = 1; // 5 km radius -> immediately fits cleanly at zoom 12

const QUICK_REGIONS: Array<{ label: string; query: string }> = [
  { label: 'Berlin', query: 'Berlin' },
  { label: 'Beckum', query: 'Beckum, Nordrhein-Westfalen' },
  { label: 'Hamburg', query: 'Hamburg' },
  { label: 'München', query: 'München' },
];

export function MapWorkspace() {
  // Region & Search state (real Nominatim)
  const [regionName, setRegionName] = useState<string>('Berlin Mitte');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([]);
  const [searchLoading, setSearchLoading] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [availableBoundary, setAvailableBoundary] = useState<{
    name: string;
    ring: LatLngTuple[];
  } | null>(null);

  // Interactive GIS tool mode
  const [mode, setMode] = useState<GisToolMode>('inspect');

  // Polygon & 90-% budget state (100 % real geodesic calculation)
  const [stage, setStage] = useState<number>(INITIAL_STAGE);
  const [polygonRing, setPolygonRing] = useState<LatLngTuple[]>(() =>
    createStagePolygonRing(INITIAL_CENTER[0], INITIAL_CENTER[1], 5, 16, 1.0)
  );

  // Live OpenStreetMap Overpass stations
  const [stations, setStations] = useState<RealOsmStation[]>([]);
  const [stationsLoading, setStationsLoading] = useState<boolean>(true);
  const [stationsError, setStationsError] = useState<string | null>(null);
  const [stationsSource, setStationsSource] = useState<string | null>(null);
  const [orgFilter, setOrgFilter] = useState<'ALLE' | OrganizationType>('ALLE');
  const [stationSearch, setStationSearch] = useState<string>('');
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Operational radius & OSRM live road routing
  const [showIsochrone, setShowIsochrone] = useState<boolean>(true);
  const [includeFfDelay, setIncludeFfDelay] = useState<boolean>(true);
  const [emergencyRights, setEmergencyRights] = useState<boolean>(true);
  const [routeTarget, setRouteTarget] = useState<LatLngTuple | null>(null);
  const [routeCoordinates, setRouteCoordinates] = useState<LatLngTuple[] | null>(null);
  const [routeRaw, setRouteRaw] = useState<{
    distanceMeters: number;
    durationSeconds: number;
  } | null>(null);
  const [routeLoading, setRouteLoading] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  // Viewport tracking
  const [currentBounds, setCurrentBounds] = useState<[number, number, number, number] | null>(
    null
  );
  const [currentZoom, setCurrentZoom] = useState<number>(12);
  const [viewportDirty, setViewportDirty] = useState<boolean>(false);
  const [cursorCoords, setCursorCoords] = useState<LatLngTuple | null>(null);
  const [viewportCommand, setViewportCommand] = useState<MapViewportCommand | null>(null);

  const commandIdRef = useRef<number>(1);
  const stationAbortRef = useRef<AbortController | null>(null);
  const routeAbortRef = useRef<AbortController | null>(null);

  const stageSpec = useMemo(
    () => POLYGON_STAGES.find((s) => s.stage === stage) ?? POLYGON_STAGES[0],
    [stage]
  );

  // Real WGS84 spherical geodesic area in km²
  const realAreaKm2 = useMemo(
    () => computeSphericalPolygonAreaKm2(polygonRing),
    [polygonRing]
  );

  const budget = useMemo(
    () => evaluatePolygonBudget(stage, realAreaKm2),
    [stage, realAreaKm2]
  );

  const filteredStations = useMemo(() => {
    const q = stationSearch.trim().toLowerCase();
    return stations.filter((s) => {
      if (orgFilter !== 'ALLE' && s.org !== orgFilter) return false;
      if (q.length > 0) {
        const hay = `${s.name} ${s.categoryLabel} ${s.address ?? ''} ${s.osmId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [stations, orgFilter, stationSearch]);

  const selectedStation = useMemo<RealOsmStation | null>(() => {
    if (selectedStationId) {
      const found = stations.find((s) => s.id === selectedStationId);
      if (found) return found;
    }
    return filteredStations[0] ?? stations[0] ?? null;
  }, [stations, filteredStations, selectedStationId]);

  const routeEstimate = useMemo(() => {
    if (!routeRaw || !selectedStation) return null;
    return computeResponseEstimate(
      routeRaw.distanceMeters,
      routeRaw.durationSeconds,
      selectedStation.isVolunteer,
      includeFfDelay,
      emergencyRights
    );
  }, [routeRaw, selectedStation, includeFfDelay, emergencyRights]);

  const issueViewportCommand = useCallback(
    (cmd: Omit<MapViewportCommand, 'id'>) => {
      commandIdRef.current += 1;
      setViewportCommand({ id: commandIdRef.current, ...cmd });
    },
    []
  );

  // Fetch real OSM emergency stations for any bounding box via Overpass proxy (10s AbortController timeout)
  const fetchStationsForBounds = useCallback(
    async (bounds: [number, number, number, number]) => {
      stationAbortRef.current?.abort();
      const controller = new AbortController();
      stationAbortRef.current = controller;

      let timedOut = false;
      const timeoutId = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 10000);

      setStationsLoading(true);
      setStationsError(null);
      setViewportDirty(false);

      const [south, west, north, east] = bounds;
      const params = new URLSearchParams({
        south: south.toFixed(5),
        west: west.toFixed(5),
        north: north.toFixed(5),
        east: east.toFixed(5),
      });

      try {
        const res = await fetch(`/api/map/stations?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = (await res.json()) as {
          stations?: RealOsmStation[];
          source?: string;
          error?: string;
          code?: string;
        };

        if (!res.ok) {
          if (res.status === 429 || res.status === 503 || res.status === 504) {
            setStationsError('Overpass-Server aktuell ausgelastet');
          } else {
            setStationsError(
              data.error ?? 'Overpass-Server aktuell ausgelastet'
            );
          }
          return;
        }

        const centerLat = (south + north) / 2;
        const centerLon = (west + east) / 2;
        const nextStations = (Array.isArray(data.stations) ? data.stations : []).sort(
          (a, b) =>
            computeHaversineDistanceKm([centerLat, centerLon], [a.lat, a.lon]) -
            computeHaversineDistanceKm([centerLat, centerLon], [b.lat, b.lon])
        );
        setStations(nextStations);
        setStationsSource(data.source ?? 'OpenStreetMap');
        setSelectedStationId((prev) =>
          prev && nextStations.some((s) => s.id === prev)
            ? prev
            : nextStations[0]?.id ?? null
        );
      } catch (err) {
        if (timedOut) {
          setStationsError('Overpass-Server aktuell ausgelastet');
          return;
        }
        if ((err as Error).name === 'AbortError') return;
        setStationsError('Overpass-Server aktuell ausgelastet');
      } finally {
        window.clearTimeout(timeoutId);
        if (stationAbortRef.current === controller) {
          setStationsLoading(false);
        }
      }
    },
    []
  );

  // Fetch live OSRM road route between selected station and a clicked map coordinate
  const fetchRoadRoute = useCallback(
    async (fromStation: RealOsmStation, target: LatLngTuple) => {
      routeAbortRef.current?.abort();
      const controller = new AbortController();
      routeAbortRef.current = controller;

      setRouteTarget(target);
      setRouteLoading(true);
      setRouteError(null);

      const params = new URLSearchParams({
        fromLat: fromStation.lat.toFixed(6),
        fromLon: fromStation.lon.toFixed(6),
        toLat: target[0].toFixed(6),
        toLon: target[1].toFixed(6),
      });

      try {
        const res = await fetch(`/api/map/route?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = (await res.json()) as {
          distanceMeters?: number;
          durationSeconds?: number;
          coordinates?: LatLngTuple[];
          error?: string;
        };

        if (!res.ok || !data.coordinates) {
          setRouteCoordinates(null);
          setRouteRaw(null);
          setRouteError(data.error ?? 'Keine Straßenroute gefunden.');
          setRouteLoading(false);
          return;
        }

        setRouteCoordinates(data.coordinates);
        setRouteRaw({
          distanceMeters: data.distanceMeters ?? 0,
          durationSeconds: data.durationSeconds ?? 0,
        });
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setRouteError('Routing-Abfrage fehlgeschlagen.');
      } finally {
        setRouteLoading(false);
      }
    },
    []
  );

  const handleMapReady = useCallback(
    (bounds: [number, number, number, number], zoom: number) => {
      setCurrentBounds(bounds);
      setCurrentZoom(zoom);
      void fetchStationsForBounds(bounds);
    },
    [fetchStationsForBounds]
  );

  const handleBoundsChange = useCallback(
    (bounds: [number, number, number, number], zoom: number) => {
      setCurrentBounds(bounds);
      setCurrentZoom(zoom);
      setViewportDirty(true);
    },
    []
  );

  const handleMapClick = useCallback(
    (latlng: LatLngTuple) => {
      if (mode === 'draw') {
        setPolygonRing((prev) => [...prev, latlng]);
        return;
      }
      if (mode === 'route' && selectedStation) {
        void fetchRoadRoute(selectedStation, latlng);
      }
    },
    [mode, selectedStation, fetchRoadRoute]
  );

  const handleVertexDrag = useCallback((index: number, nextPos: LatLngTuple) => {
    setPolygonRing((prev) => {
      if (index < 0 || index >= prev.length) return prev;
      const copy = [...prev];
      copy[index] = nextPos;
      return copy;
    });
  }, []);

  const handleVertexRemove = useCallback((index: number) => {
    setPolygonRing((prev) => {
      if (prev.length <= 3) return prev;
      return prev.filter((_, i) => i !== index);
    });
  }, []);

  const handleSelectStation = useCallback(
    (stationId: string) => {
      setSelectedStationId(stationId);
      const st = stations.find((s) => s.id === stationId);
      if (st && routeTarget) {
        void fetchRoadRoute(st, routeTarget);
      }
    },
    [stations, routeTarget, fetchRoadRoute]
  );

  const handleFocusStation = (station: RealOsmStation) => {
    setSelectedStationId(station.id);
    issueViewportCommand({
      center: [station.lat, station.lon],
      zoom: Math.max(currentZoom, 13),
    });
    if (routeTarget) {
      void fetchRoadRoute(station, routeTarget);
    }
  };

  // Real Nominatim Place Search
  const runPlaceSearch = async (queryOverride?: string) => {
    const q = (queryOverride ?? searchQuery).trim();
    if (q.length < 2) return;

    setSearchLoading(true);
    setSearchError(null);

    try {
      const res = await fetch(
        `/api/map/geocode?q=${encodeURIComponent(q)}&polygon=1`
      );
      const data = (await res.json()) as {
        results?: GeocodeResult[];
        error?: string;
      };

      if (!res.ok) {
        setSearchError(data.error ?? 'Suche fehlgeschlagen.');
        setSearchResults([]);
        return;
      }

      const list = Array.isArray(data.results) ? data.results : [];
      if (list.length === 0) {
        setSearchError(`Kein Ort für „${q}“ in OpenStreetMap gefunden.`);
        setSearchResults([]);
        return;
      }

      // If triggered by quick region pill, jump immediately to top result
      if (queryOverride) {
        applyGeocodeSelection(list[0]);
        setSearchResults([]);
      } else {
        setSearchResults(list);
      }
    } catch {
      setSearchError('Ortsuche derzeit nicht erreichbar.');
    } finally {
      setSearchLoading(false);
    }
  };

  const applyGeocodeSelection = (place: GeocodeResult) => {
    setRegionName(place.shortName);
    setSearchQuery(place.shortName);
    setSearchResults([]);
    setSearchError(null);
    setRouteTarget(null);
    setRouteCoordinates(null);
    setRouteRaw(null);

    if (place.boundaryRing && place.boundaryRing.length >= 3) {
      setAvailableBoundary({ name: place.shortName, ring: place.boundaryRing });
    } else {
      setAvailableBoundary(null);
    }

    // Generate a clean stage polygon centered on the selected real location
    const newRing = createStagePolygonRing(
      place.lat,
      place.lon,
      stageSpec.radiusKm,
      16,
      1.0
    );
    setPolygonRing(newRing);

    // Compute a safe ~12 km scan box around the selected real place for instant Overpass query
    const latDelta = 0.085;
    const lonDelta = 0.14;
    const scanBounds: [number, number, number, number] = [
      place.lat - latDelta,
      place.lon - lonDelta,
      place.lat + latDelta,
      place.lon + lonDelta,
    ];

    issueViewportCommand({
      center: [place.lat, place.lon],
      zoom: 12,
    });
    void fetchStationsForBounds(scanBounds);
  };

  const handleStageChange = (nextStage: number) => {
    setStage(nextStage);
    const spec = POLYGON_STAGES.find((s) => s.stage === nextStage);
    if (!spec) return;

    const center: LatLngTuple = currentBounds
      ? [
          (currentBounds[0] + currentBounds[2]) / 2,
          (currentBounds[1] + currentBounds[3]) / 2,
        ]
      : INITIAL_CENTER;

    setPolygonRing(
      createStagePolygonRing(center[0], center[1], spec.radiusKm, 16, 1.0)
    );
  };

  const handleGenerateStagePolygon = () => {
    const center: LatLngTuple = currentBounds
      ? [
          (currentBounds[0] + currentBounds[2]) / 2,
          (currentBounds[1] + currentBounds[3]) / 2,
        ]
      : INITIAL_CENTER;
    setPolygonRing(
      createStagePolygonRing(center[0], center[1], stageSpec.radiusKm, 16, 1.0)
    );
  };

  const handleApplyOsmBoundary = () => {
    if (!availableBoundary) return;
    setPolygonRing(availableBoundary.ring);

    const lats = availableBoundary.ring.map((p) => p[0]);
    const lons = availableBoundary.ring.map((p) => p[1]);
    issueViewportCommand({
      bounds: [
        [Math.min(...lats), Math.min(...lons)],
        [Math.max(...lats), Math.max(...lons)],
      ],
    });
  };

  const handleUndoVertex = () => {
    setPolygonRing((prev) => prev.slice(0, -1));
  };

  const handleClearPolygon = () => {
    setPolygonRing([]);
    setMode('draw');
  };

  const handleExportGeoJson = () => {
    const geoJsonStr = buildWorkspaceGeoJson(polygonRing, stations, {
      stage,
      areaKm2: budget.currentAreaKm2,
      ratioPercent: budget.ratioPercent,
      regionName,
    });
    const blob = new Blob([geoJsonStr], { type: 'application/geo+json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeSlug = regionName
      .toLowerCase()
      .replace(/[^a-z0-9äöüß]+/g, '-')
      .replace(/^-|-$/g, '');
    a.download = `cadkit-map-${safeSlug || 'gebiet'}-s${stage}.geojson`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyReport = async (station: RealOsmStation) => {
    const report = buildSupportReportText(station);
    try {
      await navigator.clipboard.writeText(report);
    } catch {
      // Clipboard API may be restricted in sandboxed iframes
    }
    setCopiedId(station.id);
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  const statusColor =
    budget.status === 'safe'
      ? 'var(--kc-status-ok)'
      : budget.status === 'warning'
        ? 'var(--kc-status-warn)'
        : 'var(--kc-status-danger)';

  const orgCounts = useMemo(() => {
    let fw = 0;
    let rd = 0;
    let pol = 0;
    for (const s of stations) {
      if (s.org === 'FW') fw += 1;
      else if (s.org === 'RD') rd += 1;
      else pol += 1;
    }
    return { total: stations.length, fw, rd, pol };
  }, [stations]);

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-5 sm:px-6 lg:px-8">
      {/* Top Workspace Header + Real Nominatim Place Search */}
      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-center gap-3">
          <TransitionLink
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-border-panel)] bg-[var(--kc-surface-glass)] px-3 py-1.5 text-[12.5px] font-medium text-[var(--kc-text-secondary)] transition-colors hover:text-[var(--kc-text-primary)] hover:border-[var(--kc-border-strong)] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>Übersicht</span>
          </TransitionLink>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[20px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                CADKit Map
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--kc-status-ok-border)] bg-[var(--kc-status-ok-bg)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--kc-status-ok)]">
                <Globe className="h-3 w-3" strokeWidth={1.75} />
                <span>Live OSM</span>
              </span>
            </div>
            <p className="text-[12.5px] text-[var(--kc-text-secondary)]">
              Echtes Realbau-GIS · Live-Wachen (Overpass), Geodäsie-Polygon &amp; OSRM-Routing
            </p>
          </div>
        </div>

        {/* Real Location Search + Status Pill */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-[320px]">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runPlaceSearch();
              }}
              className="flex items-center gap-1.5 rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-input)] px-3 py-1.5 focus-within:border-[var(--kc-accent-blue)] transition-colors"
            >
              <Search className="h-3.5 w-3.5 text-[var(--kc-text-muted)] shrink-0" strokeWidth={1.75} />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (e.target.value.trim().length === 0) {
                    setSearchResults([]);
                    setSearchError(null);
                  }
                }}
                placeholder="Stadt, Kreis oder Ort suchen …"
                aria-label="Ort oder Stadt in OpenStreetMap suchen"
                className="w-full bg-transparent text-[12.5px] text-[var(--kc-text-primary)] placeholder:text-[var(--kc-text-muted)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={searchLoading || searchQuery.trim().length < 2}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--kc-accent-blue)] px-2.5 py-1 text-[11.5px] font-medium text-white hover:bg-[var(--kc-accent-blue-hover)] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
              >
                {searchLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <span>Suchen</span>
                )}
              </button>
            </form>

            {/* Nominatim Search Results Dropdown */}
            <AnimatePresence>
              {(searchResults.length > 0 || searchError) && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.14 }}
                  className="kc-panel absolute left-0 right-0 top-[calc(100%+6px)] z-50 overflow-hidden p-1.5"
                >
                  {searchError ? (
                    <div className="px-3 py-2 text-[12px] text-[var(--kc-status-warn)]">
                      {searchError}
                    </div>
                  ) : (
                    <ul className="max-h-[240px] overflow-y-auto space-y-0.5">
                      {searchResults.map((item) => (
                        <li key={item.placeId}>
                          <button
                            type="button"
                            onClick={() => applyGeocodeSelection(item)}
                            className="flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] hover:bg-[var(--kc-surface-muted)] transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-medium text-[var(--kc-text-primary)]">
                                {item.shortName}
                              </div>
                              <div className="truncate text-[11px] text-[var(--kc-text-muted)]">
                                {item.displayName}
                              </div>
                            </div>
                            {item.boundaryRing && (
                              <span className="shrink-0 rounded-md border border-[var(--kc-accent-blue-border)] bg-[var(--kc-accent-blue-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--kc-accent-blue)]">
                                Grenze
                              </span>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono-tabular text-[12px] font-medium transition-colors duration-200 whitespace-nowrap shrink-0 self-start sm:self-auto"
            style={{
              color: statusColor,
              backgroundColor:
                budget.status === 'safe'
                  ? 'var(--kc-status-ok-bg)'
                  : budget.status === 'warning'
                    ? 'var(--kc-status-warn-bg)'
                    : 'var(--kc-status-danger-bg)',
              borderColor:
                budget.status === 'safe'
                  ? 'var(--kc-status-ok-border)'
                  : budget.status === 'warning'
                    ? 'var(--kc-status-warn-border)'
                    : 'var(--kc-status-danger-border)',
            }}
          >
            {budget.status === 'safe' && <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
            {budget.status === 'warning' && <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} />}
            {budget.status === 'disqualified' && <XCircle className="h-3.5 w-3.5" strokeWidth={1.75} />}
            <span>
              <AnimatedMetric
                value={budget.ratioPercent}
                formatter={(v) => formatPercentDE(v, 1)}
              />{' '}
              · {budget.statusLabel}
            </span>
          </span>
        </div>
      </div>

      {/* Quick Region Jump Strip */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[var(--kc-text-muted)] mr-1">Direktsprung:</span>
          {QUICK_REGIONS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => void runPlaceSearch(item.query)}
              className={cn(
                'rounded-full border px-2.5 py-0.5 font-medium transition-colors cursor-pointer',
                regionName.toLowerCase().includes(item.label.toLowerCase())
                  ? 'border-[var(--kc-accent-blue-border)] bg-[var(--kc-accent-blue-soft)] text-[var(--kc-accent-blue)]'
                  : 'border-[var(--kc-border-panel)] bg-[var(--kc-surface-glass)] text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
              )}
            >
              {item.label}
            </button>
          ))}
          {availableBoundary && (
            <button
              type="button"
              onClick={handleApplyOsmBoundary}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--kc-status-ok-border)] bg-[var(--kc-status-ok-bg)] px-2.5 py-0.5 font-medium text-[var(--kc-status-ok)] hover:brightness-110 transition-all cursor-pointer"
            >
              <Compass className="h-3 w-3" strokeWidth={1.75} />
              <span>OSM-Grenze „{availableBoundary.name}“ laden</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleExportGeoJson}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-border-panel)] bg-[var(--kc-surface-glass)] px-3 py-1 text-[11.5px] font-medium text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)] hover:border-[var(--kc-border-strong)] transition-colors cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" strokeWidth={1.6} />
          <span>GeoJSON exportieren</span>
        </button>
      </div>

      {/* Main Split Realbau-GIS Layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Left Control & Live OSM Station Sidebar */}
        <div className="space-y-4 lg:col-span-4 order-2 lg:order-1">
          {/* 1. Real Geodesic 90-% Polygon Guard */}
          <div className="kc-panel p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14px] font-semibold text-[var(--kc-text-primary)]">
                90-%-Polygon-Wächter
              </h2>
              <span className="font-mono-tabular text-[11.5px] text-[var(--kc-text-muted)]">
                Stufe {stage} · r = {stageSpec.radiusKm}&nbsp;km
              </span>
            </div>

            {/* Stage Selector S1..S7 */}
            <div
              className="grid grid-cols-7 gap-1 rounded-xl bg-[var(--kc-surface-segmented)] p-1 border border-[var(--kc-border-subtle)]"
              role="group"
              aria-label="Ausbaustufe wählen"
            >
              {POLYGON_STAGES.map((item) => {
                const selected = stage === item.stage;
                return (
                  <button
                    key={item.stage}
                    type="button"
                    onClick={() => handleStageChange(item.stage)}
                    className={cn(
                      'relative rounded-lg py-1.5 font-mono-tabular text-[11.5px] font-semibold transition-colors cursor-pointer',
                      selected
                        ? 'text-[var(--kc-tab-active-text)]'
                        : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                    )}
                  >
                    {selected && (
                      <motion.span
                        layoutId="map-active-stage"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute inset-0 rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-tab-active-bg)] shadow-xs"
                      />
                    )}
                    <span className="relative z-10">S{item.stage}</span>
                  </button>
                );
              })}
            </div>

            {/* Real Computed Geodesic Metrics */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="kc-tile p-3">
                <div className="text-[10.5px] font-medium text-[var(--kc-text-muted)]">
                  ECHTE FLÄCHE (WGS84)
                </div>
                <AnimatedMetric
                  value={budget.currentAreaKm2}
                  formatter={(v) => formatAreaDE(v, 2)}
                  className="mt-1 block font-mono-tabular text-[16px] font-semibold text-[var(--kc-text-primary)]"
                />
                <div className="mt-0.5 font-mono-tabular text-[10.5px] text-[var(--kc-text-muted)]">
                  {polygonRing.length} Eckpunkte · Min. {formatAreaDE(budget.minAreaKm2, 2)}
                </div>
              </div>
              <div className="kc-tile p-3">
                <div className="text-[10.5px] font-medium text-[var(--kc-text-muted)]">
                  RESERVE ZUM LIMIT
                </div>
                <AnimatedMetric
                  value={budget.deltaKm2}
                  formatter={(v) => `${v >= 0 ? '+' : ''}${formatAreaDE(v, 2)}`}
                  className="mt-1 block font-mono-tabular text-[16px] font-semibold transition-colors duration-200"
                  style={{ color: statusColor }}
                />
                <div className="mt-0.5 font-mono-tabular text-[10.5px] text-[var(--kc-text-muted)]">
                  Vollkreis {formatAreaDE(budget.fullCircleAreaKm2, 1)}
                </div>
              </div>
            </div>

            {/* Direct Polygon Actions */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleGenerateStagePolygon}
                className="rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)] transition-colors cursor-pointer"
              >
                Stufen-Polygon
              </button>
              <button
                type="button"
                onClick={handleUndoVertex}
                disabled={polygonRing.length === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)] disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Undo2 className="h-3 w-3" strokeWidth={1.75} />
                <span>Zurück</span>
              </button>
              <HoldToDeleteButton
                onConfirm={handleClearPolygon}
                disabled={polygonRing.length === 0}
                data-testid="map-clear-polygon-btn"
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--kc-text-secondary)] hover:text-[var(--kc-status-danger)] disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Trash2 className="h-3 w-3" strokeWidth={1.75} />
                <span>Leeren</span>
              </HoldToDeleteButton>
            </div>
          </div>

          {/* 2. Live OSRM Response Time & Operational Radius Panel */}
          <div className="kc-panel p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14px] font-semibold text-[var(--kc-text-primary)]">
                Einsatzfahrt &amp; OSRM-Routing
              </h2>
              {routeTarget && (
                <HoldToDeleteButton
                  onConfirm={() => {
                    setRouteTarget(null);
                    setRouteCoordinates(null);
                    setRouteRaw(null);
                    setRouteError(null);
                  }}
                  data-testid="map-clear-route-btn"
                  className="inline-flex items-center rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-2 py-0.5 text-[11px] font-medium text-[var(--kc-text-muted)] hover:text-[var(--kc-status-danger)] cursor-pointer"
                >
                  Route löschen
                </HoldToDeleteButton>
              )}
            </div>

            {selectedStation ? (
              <div className="kc-tile p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-semibold text-[var(--kc-text-primary)]">
                      {selectedStation.name}
                    </div>
                    <div className="text-[11px] text-[var(--kc-text-muted)]">
                      {selectedStation.categoryLabel}
                      {selectedStation.address ? ` · ${selectedStation.address}` : ''}
                    </div>
                  </div>
                  <a
                    href={selectedStation.osmUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${selectedStation.name} auf OpenStreetMap öffnen`}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--kc-border-panel)] bg-[var(--kc-surface-input)] px-2 py-1 text-[10.5px] font-mono-tabular text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)] shrink-0"
                  >
                    <span>OSM</span>
                    <ExternalLink className="h-3 w-3" strokeWidth={1.6} />
                  </a>
                </div>

                {/* Live OSRM route readout */}
                {routeLoading ? (
                  <div className="flex items-center gap-2 rounded-lg bg-[var(--kc-surface-input)] px-2.5 py-2 text-[12px] text-[var(--kc-text-secondary)]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--kc-accent-blue)]" />
                    <span>Berechne echte Straßenroute über OSRM …</span>
                  </div>
                ) : routeError ? (
                  <div className="rounded-lg border border-[var(--kc-status-warn-border)] bg-[var(--kc-status-warn-bg)] px-2.5 py-2 text-[11.5px] text-[var(--kc-status-warn)]">
                    {routeError}
                  </div>
                ) : routeEstimate ? (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="rounded-lg bg-[var(--kc-surface-input)] border border-[var(--kc-border-subtle)] px-2.5 py-2">
                      <div className="text-[10px] text-[var(--kc-text-muted)]">STRASSENWEG</div>
                      <div className="font-mono-tabular text-[14px] font-semibold text-[var(--kc-text-primary)]">
                        {formatNumberDE(routeEstimate.distanceMeters / 1000, 2)}&nbsp;km
                      </div>
                      <div className="font-mono-tabular text-[10.5px] text-[var(--kc-text-muted)]">
                        Fahrzeit {formatDurationDE(routeEstimate.adjustedDriveSec)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[var(--kc-surface-input)] border border-[var(--kc-border-subtle)] px-2.5 py-2">
                      <div className="text-[10px] text-[var(--kc-text-muted)]">EINTREFFZEIT</div>
                      <div
                        className="font-mono-tabular text-[14px] font-semibold"
                        style={{
                          color: routeEstimate.withinEightMin
                            ? 'var(--kc-status-ok)'
                            : 'var(--kc-status-warn)',
                        }}
                      >
                        {formatDurationDE(routeEstimate.totalArrivalSec)}
                      </div>
                      <div className="font-mono-tabular text-[10.5px] text-[var(--kc-text-muted)]">
                        inkl. +{routeEstimate.dispatchDelaySec}&nbsp;s Ausrückzeit
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-[var(--kc-surface-input)] px-2.5 py-2 text-[11.5px] text-[var(--kc-text-secondary)]">
                    <span>Modus „Einsatz-Routing“ wählen &amp; Ziel auf Karte anklicken.</span>
                    <button
                      type="button"
                      onClick={() => setMode('route')}
                      className="shrink-0 font-medium text-[var(--kc-accent-blue)] hover:underline cursor-pointer"
                    >
                      Aktivieren
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="kc-tile p-3 text-[12px] text-[var(--kc-text-muted)]">
                Wähle eine reale OSM-Wache auf der Karte oder in der Liste aus.
              </div>
            )}

            {/* Operational Toggles */}
            <div className="space-y-2 border-t border-[var(--kc-border-subtle)] pt-2.5">
              <div className="flex items-center justify-between text-[12.5px]">
                <span className="inline-flex items-center gap-2 text-[var(--kc-text-secondary)]">
                  <Layers className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>8-Min.-Einsatzradius einblenden</span>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showIsochrone}
                  aria-label="8-Minuten-Einsatzradius umschalten"
                  onClick={() => setShowIsochrone((v) => !v)}
                  className={cn(
                    'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer',
                    showIsochrone ? 'bg-[var(--kc-accent-blue)]' : 'bg-[var(--kc-border-strong)]'
                  )}
                >
                  <span
                    className={cn(
                      'inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform duration-200',
                      showIsochrone ? 'translate-x-4.5' : 'translate-x-1'
                    )}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between text-[12.5px]">
                <span className="inline-flex items-center gap-2 text-[var(--kc-text-secondary)]">
                  <Clock className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>FF-Ausrückzeit (+3:30 Min.)</span>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={includeFfDelay}
                  aria-label="FF-Ausrückzeit umschalten"
                  onClick={() => setIncludeFfDelay((v) => !v)}
                  className={cn(
                    'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer',
                    includeFfDelay ? 'bg-[var(--kc-accent-blue)]' : 'bg-[var(--kc-border-strong)]'
                  )}
                >
                  <span
                    className={cn(
                      'inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform duration-200',
                      includeFfDelay ? 'translate-x-4.5' : 'translate-x-1'
                    )}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between text-[12.5px]">
                <span className="inline-flex items-center gap-2 text-[var(--kc-text-secondary)]">
                  <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>Sonderrechte (Wegerechte -20&nbsp;%)</span>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={emergencyRights}
                  aria-label="Sonderrechte umschalten"
                  onClick={() => setEmergencyRights((v) => !v)}
                  className={cn(
                    'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer',
                    emergencyRights ? 'bg-[var(--kc-accent-blue)]' : 'bg-[var(--kc-border-strong)]'
                  )}
                >
                  <span
                    className={cn(
                      'inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform duration-200',
                      emergencyRights ? 'translate-x-4.5' : 'translate-x-1'
                    )}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* 3. Real OpenStreetMap Stations in Current Viewport */}
          <div className="kc-panel p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[14px] font-semibold text-[var(--kc-text-primary)]">
                  Echte OSM-Wachen ({orgCounts.total})
                </h2>
                <p className="text-[11px] text-[var(--kc-text-muted)]">
                  {stationsLoading
                    ? 'Lade Live-Daten via Overpass API …'
                    : stationsSource
                      ? `Live aus ${stationsSource}`
                      : 'Aktueller Kartenausschnitt'}
                </p>
              </div>

              <button
                type="button"
                disabled={stationsLoading || !currentBounds}
                onClick={() => currentBounds && void fetchStationsForBounds(currentBounds)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition-colors cursor-pointer disabled:opacity-50',
                  viewportDirty
                    ? 'border-[var(--kc-accent-blue)] bg-[var(--kc-accent-blue)] text-white'
                    : 'border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                )}
              >
                <RefreshCw
                  className={cn('h-3.5 w-3.5', stationsLoading && 'animate-spin')}
                  strokeWidth={1.75}
                />
                <span>{viewportDirty ? 'Neu scannen' : 'Aktualisieren'}</span>
              </button>
            </div>

            {/* Filter Controls */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="inline-flex items-center gap-1 rounded-lg bg-[var(--kc-surface-segmented)] p-0.5 border border-[var(--kc-border-subtle)] self-start">
                {(
                  [
                    { key: 'ALLE', label: `Alle` },
                    { key: 'FW', label: `FW (${orgCounts.fw})` },
                    { key: 'RD', label: `RD (${orgCounts.rd})` },
                    { key: 'POL', label: `POL (${orgCounts.pol})` },
                  ] as const
                ).map((tab) => {
                  const selected = orgFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setOrgFilter(tab.key)}
                      className={cn(
                        'relative rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap',
                        selected
                          ? 'text-white'
                          : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                      )}
                    >
                      {selected && (
                        <motion.span
                          layoutId="map-osm-filter"
                          transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                          className="absolute inset-0 rounded-md bg-[var(--kc-accent-blue)]"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <input
                type="search"
                value={stationSearch}
                onChange={(e) => setStationSearch(e.target.value)}
                placeholder="Wache filtern …"
                aria-label="Geladene OSM-Wachen filtern"
                className="w-full sm:w-[130px] rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-input)] px-2.5 py-1 text-[11.5px] text-[var(--kc-text-primary)] placeholder:text-[var(--kc-text-muted)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
              />
            </div>

            {/* Live Stations List */}
            {stationsError ? (
              <div
                role="alert"
                className="rounded-xl border border-[var(--kc-status-warn-border)] bg-[var(--kc-status-warn-bg)] p-3.5 text-[12px] text-[var(--kc-status-warn)] space-y-2.5"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                  <p className="leading-relaxed text-[var(--kc-text-primary)] font-medium">
                    {stationsError}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const targetBounds: [number, number, number, number] =
                      currentBounds ?? [
                        INITIAL_CENTER[0] - 0.06,
                        INITIAL_CENTER[1] - 0.1,
                        INITIAL_CENTER[0] + 0.06,
                        INITIAL_CENTER[1] + 0.1,
                      ];
                    void fetchStationsForBounds(targetBounds);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--kc-status-warn-border)] bg-[var(--kc-surface-glass)] px-3 py-1.5 text-[11.5px] font-medium text-[var(--kc-text-primary)] hover:border-[var(--kc-border-strong)] transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Erneut laden</span>
                </button>
              </div>
            ) : stationsLoading && stations.length === 0 ? (
              <div className="space-y-2">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="kc-tile h-[54px] animate-pulse bg-[var(--kc-surface-tile)]"
                  />
                ))}
              </div>
            ) : filteredStations.length === 0 ? (
              <div className="kc-tile p-4 text-center text-[12px] text-[var(--kc-text-muted)]">
                Keine passenden OSM-Wachen in diesem Ausschnitt gefunden. Bewege die Karte
                oder klicke auf „Aktualisieren“.
              </div>
            ) : (
              <div className="space-y-2 max-h-[300px] lg:max-h-[420px] overflow-y-auto pr-0.5">
                {filteredStations.map((station) => {
                  const active = station.id === selectedStation?.id;
                  const dotColor =
                    station.org === 'FW'
                      ? '#EF4444'
                      : station.org === 'RD'
                        ? '#F59E0B'
                        : '#2563EB';
                  return (
                    <div
                      key={station.id}
                      className={cn(
                        'kc-tile flex items-center justify-between gap-2.5 px-3 py-2.5 transition-colors duration-150',
                        active && 'border-[var(--kc-accent-blue)] bg-[var(--kc-accent-blue-soft)]'
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => handleFocusStation(station)}
                        className="min-w-0 flex-1 text-left cursor-pointer focus-visible:outline-none"
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: dotColor }}
                          />
                          <span className="truncate text-[12.5px] font-medium text-[var(--kc-text-primary)]">
                            {station.name}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate font-mono-tabular text-[10.5px] text-[var(--kc-text-muted)]">
                          {station.org} · {station.isVolunteer ? 'FF (+210 s)' : station.categoryLabel} ·{' '}
                          {station.lat.toFixed(4)}° N, {station.lon.toFixed(4)}° O
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyReport(station)}
                        aria-label={`Support-Meldevorlage für ${station.name} kopieren`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-input)] px-2 py-1.5 text-[11px] font-medium text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)] transition-colors cursor-pointer shrink-0"
                      >
                        {copiedId === station.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[var(--kc-status-ok)]" strokeWidth={1.75} />
                            <span>Kopiert</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                            <span>Melden</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Full Interactive Leaflet Realbau-GIS Canvas (pinned cleanly below sticky Navbar on desktop) */}
        <div className="kc-panel overflow-hidden lg:col-span-8 lg:sticky lg:top-20 order-1 lg:order-2">
          {/* Interactive GIS Toolbar Header */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--kc-border-panel)] bg-[var(--kc-surface-segmented)] px-3.5 py-2.5">
            {/* Mode Switcher Pills */}
            <div
              className="inline-flex items-center gap-1 rounded-full border border-[var(--kc-border-subtle)] bg-[var(--kc-surface-input)] p-1"
              role="tablist"
              aria-label="Kartenwerkzeug wählen"
            >
              {(
                [
                  { id: 'inspect', label: 'Ansicht', icon: MousePointer2 },
                  { id: 'draw', label: 'Polygon zeichnen', icon: Pencil },
                  { id: 'route', label: 'Einsatz-Routing', icon: Route },
                ] as const
              ).map((tool) => {
                const Icon = tool.icon;
                const active = mode === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMode(tool.id)}
                    className={cn(
                      'relative inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap',
                      active
                        ? 'text-[var(--kc-tab-active-text)]'
                        : 'text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)]'
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="map-tool-mode"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute inset-0 rounded-full bg-[var(--kc-tab-active-bg)] shadow-xs"
                      />
                    )}
                    <Icon className="relative z-10 h-3.5 w-3.5" strokeWidth={1.7} />
                    <span className="relative z-10">{tool.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Contextual Mode Hint / Live Scan Button */}
            <div className="flex items-center gap-2 text-[11.5px] text-[var(--kc-text-secondary)]">
              {mode === 'draw' ? (
                <span className="inline-flex items-center gap-1.5 text-[var(--kc-text-primary)]">
                  <MapPin className="h-3.5 w-3.5 text-[var(--kc-status-ok)]" strokeWidth={1.75} />
                  <span>Klicke auf die Karte, um Eckpunkte zu setzen (Ziehen zum Anpassen)</span>
                </span>
              ) : mode === 'route' ? (
                <span className="inline-flex items-center gap-1.5 text-[var(--kc-text-primary)]">
                  <Navigation className="h-3.5 w-3.5 text-[var(--kc-accent-blue)]" strokeWidth={1.75} />
                  <span>Zielpunkt anklicken → Echte Straßenroute ab gewählter Wache</span>
                </span>
              ) : viewportDirty && currentBounds ? (
                <button
                  type="button"
                  onClick={() => void fetchStationsForBounds(currentBounds)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--kc-accent-blue)] px-3 py-1 text-[11.5px] font-medium text-white hover:bg-[var(--kc-accent-blue-hover)] transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" strokeWidth={1.75} />
                  <span>Wachen in diesem Ausschnitt laden</span>
                </button>
              ) : (
                <span className="font-mono-tabular text-[var(--kc-text-muted)]">
                  {regionName} · Zoom {currentZoom}
                </span>
              )}
            </div>
          </div>

          {/* Live Leaflet Map Surface */}
          <InteractiveLeafletMap
            initialCenter={INITIAL_CENTER}
            initialZoom={12}
            mode={mode}
            stageRadiusKm={stageSpec.radiusKm}
            budgetStatus={budget.status}
            polygonRing={polygonRing}
            stations={filteredStations}
            selectedStationId={selectedStation?.id ?? null}
            showIsochrone={showIsochrone}
            includeFfDelay={includeFfDelay}
            emergencyRights={emergencyRights}
            routeTarget={routeTarget}
            routeCoordinates={routeCoordinates}
            viewportCommand={viewportCommand}
            onMapReady={handleMapReady}
            onBoundsChange={handleBoundsChange}
            onMapClick={handleMapClick}
            onVertexDrag={handleVertexDrag}
            onVertexRemove={handleVertexRemove}
            onSelectStation={handleSelectStation}
            onCursorMove={setCursorCoords}
          />

          {/* Bottom Map Legend, Live Coordinates & Attribution */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--kc-border-panel)] bg-[var(--kc-surface-glass)] px-4 py-2.5 text-[11.5px] text-[var(--kc-text-secondary)]">
            <div className="flex flex-wrap items-center gap-3.5">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" />
                Feuerwehr
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />
                Rettungsdienst / Klinik
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" />
                Polizei
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 border-t border-dashed border-[#F59E0B]" />
                90-%-Limit
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 font-mono-tabular text-[11px] text-[var(--kc-text-muted)]">
              {cursorCoords && (
                <span>
                  {cursorCoords[0].toFixed(4)}° N · {cursorCoords[1].toFixed(4)}° O
                </span>
              )}
              <span>
                ©{' '}
                <a
                  href="https://www.openstreetmap.org/copyright"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[var(--kc-text-primary)] underline underline-offset-2"
                >
                  OpenStreetMap (ODbL)
                </a>{' '}
                ·{' '}
                <a
                  href="https://carto.com/attributions"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[var(--kc-text-primary)] underline underline-offset-2"
                >
                  CARTO
                </a>{' '}
                · OSRM
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
