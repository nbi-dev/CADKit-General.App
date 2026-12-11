'use client';

import React, { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import { Plus, Minus, Crosshair } from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';
import {
  TRANSPARENT_TILE_DATA_URL,
  resolveCartoApiKey,
  buildCartoVoyagerTileUrl,
} from '@/lib/berlin-map-data';
import {
  computePolygonCentroid,
  escapeHtml,
  type LatLngTuple,
  type RealOsmStation,
} from '@/lib/gis-math';

const CARTO_VOYAGER_TILE_URL = buildCartoVoyagerTileUrl(
  resolveCartoApiKey(process.env.NEXT_PUBLIC_CARTO_API_KEY)
);

export type GisToolMode = 'inspect' | 'draw' | 'route';

export interface MapViewportCommand {
  id: number;
  center?: LatLngTuple;
  zoom?: number;
  bounds?: [[number, number], [number, number]];
}

export interface InteractiveLeafletMapProps {
  initialCenter: LatLngTuple;
  initialZoom: number;
  mode: GisToolMode;
  stageRadiusKm: number;
  budgetStatus: 'safe' | 'warning' | 'disqualified';
  polygonRing: LatLngTuple[];
  stations: RealOsmStation[];
  selectedStationId: string | null;
  showIsochrone: boolean;
  includeFfDelay: boolean;
  emergencyRights: boolean;
  routeTarget: LatLngTuple | null;
  routeCoordinates: LatLngTuple[] | null;
  viewportCommand: MapViewportCommand | null;
  onMapReady: (bounds: [number, number, number, number], zoom: number) => void;
  onBoundsChange: (bounds: [number, number, number, number], zoom: number) => void;
  onMapClick: (latlng: LatLngTuple) => void;
  onVertexDrag: (index: number, nextPos: LatLngTuple) => void;
  onVertexRemove: (index: number) => void;
  onSelectStation: (stationId: string) => void;
  onCursorMove: (latlng: LatLngTuple | null) => void;
}

export function InteractiveLeafletMap(props: InteractiveLeafletMapProps) {
  const {
    initialCenter,
    initialZoom,
    mode,
    stageRadiusKm,
    budgetStatus,
    polygonRing,
    stations,
    selectedStationId,
    showIsochrone,
    includeFfDelay,
    emergencyRights,
    routeTarget,
    routeCoordinates,
    viewportCommand,
    onMapReady,
    onBoundsChange,
    onMapClick,
    onVertexDrag,
    onVertexRemove,
    onSelectStation,
    onCursorMove,
  } = props;

  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const leafletRef = useRef<typeof import('leaflet') | null>(null);
  const polygonLayerRef = useRef<import('leaflet').LayerGroup | null>(null);
  const stationLayerRef = useRef<import('leaflet').LayerGroup | null>(null);
  const routeLayerRef = useRef<import('leaflet').LayerGroup | null>(null);

  const [tileState, setTileState] = useState<'loading' | 'loaded' | 'fallback'>('loading');
  const [mapReadyFlag, setMapReadyFlag] = useState(false);

  // Stable refs for callbacks so Leaflet map mounts once and never tears down
  const callbacksRef = useRef({
    onMapReady,
    onBoundsChange,
    onMapClick,
    onVertexDrag,
    onVertexRemove,
    onSelectStation,
    onCursorMove,
  });
  useEffect(() => {
    callbacksRef.current = {
      onMapReady,
      onBoundsChange,
      onMapClick,
      onVertexDrag,
      onVertexRemove,
      onSelectStation,
      onCursorMove,
    };
  }, [
    onMapReady,
    onBoundsChange,
    onMapClick,
    onVertexDrag,
    onVertexRemove,
    onSelectStation,
    onCursorMove,
  ]);

  // Mount Leaflet map once
  useEffect(() => {
    let isMounted = true;
    let loadedCount = 0;
    let errorCount = 0;

    async function mountMap() {
      const container = containerRef.current;
      if (!container || mapRef.current) return;

      const L = (await import('leaflet')).default;
      if (!isMounted || !containerRef.current) return;

      leafletRef.current = L;

      const map = L.map(container, {
        center: initialCenter,
        zoom: initialZoom,
        zoomControl: false,
        attributionControl: false,
        minZoom: 5,
        maxZoom: 18,
      });

      const tileLayer = L.tileLayer(CARTO_VOYAGER_TILE_URL, {
        maxZoom: 19,
        crossOrigin: 'anonymous',
        errorTileUrl: TRANSPARENT_TILE_DATA_URL,
      });

      tileLayer.on('tileload', () => {
        if (!isMounted) return;
        loadedCount += 1;
        setTileState('loaded');
      });

      tileLayer.on('tileerror', (evt: import('leaflet').TileErrorEvent) => {
        if (!isMounted) return;
        if (evt.tile) {
          evt.tile.style.opacity = '0';
        }
        errorCount += 1;
        if (loadedCount === 0 && errorCount >= 3) {
          setTileState('fallback');
        }
      });

      tileLayer.addTo(map);

      polygonLayerRef.current = L.layerGroup().addTo(map);
      routeLayerRef.current = L.layerGroup().addTo(map);
      stationLayerRef.current = L.layerGroup().addTo(map);

      map.on('click', (evt: import('leaflet').LeafletMouseEvent) => {
        callbacksRef.current.onMapClick([
          Number(evt.latlng.lat.toFixed(6)),
          Number(evt.latlng.lng.toFixed(6)),
        ]);
      });

      map.on('mousemove', (evt: import('leaflet').LeafletMouseEvent) => {
        callbacksRef.current.onCursorMove([
          Number(evt.latlng.lat.toFixed(5)),
          Number(evt.latlng.lng.toFixed(5)),
        ]);
      });

      map.on('mouseout', () => {
        callbacksRef.current.onCursorMove(null);
      });

      map.on('moveend', () => {
        const b = map.getBounds();
        callbacksRef.current.onBoundsChange(
          [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()],
          map.getZoom()
        );
      });

      mapRef.current = map;
      setMapReadyFlag(true);

      // Emit initial bounds right away so live OSM stations load immediately
      const b = map.getBounds();
      callbacksRef.current.onMapReady(
        [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()],
        map.getZoom()
      );
    }

    mountMap();

    return () => {
      isMounted = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        polygonLayerRef.current = null;
        stationLayerRef.current = null;
        routeLayerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Imperative viewport navigation commands (search jump, station focus, fit polygon)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !viewportCommand) return;

    if (viewportCommand.bounds) {
      map.fitBounds(viewportCommand.bounds, {
        padding: [42, 42],
        maxZoom: 14,
        animate: true,
        duration: 0.65,
      });
    } else if (viewportCommand.center) {
      map.flyTo(
        viewportCommand.center,
        viewportCommand.zoom ?? map.getZoom(),
        { duration: 0.65 }
      );
    }
  }, [viewportCommand]);

  // Render Polygon + 100%/90% Stage Reference Rings + Draggable Vertex Handles
  useEffect(() => {
    const L = leafletRef.current;
    const group = polygonLayerRef.current;
    if (!L || !group || !mapReadyFlag) return;

    group.clearLayers();

    const isDark = theme === 'dark';
    const centroid = computePolygonCentroid(polygonRing);

    // 100% & 90% Stage Reference Circles around polygon centroid (or map center)
    const refCenter =
      centroid ??
      (mapRef.current
        ? ([
            mapRef.current.getCenter().lat,
            mapRef.current.getCenter().lng,
          ] as LatLngTuple)
        : initialCenter);

    const fullRadiusM = stageRadiusKm * 1000;
    const min90RadiusM = fullRadiusM * Math.sqrt(0.9);

    L.circle(refCenter, {
      radius: fullRadiusM,
      color: isDark ? 'rgba(148, 163, 184, 0.35)' : 'rgba(51, 65, 85, 0.3)',
      weight: 1.25,
      fill: false,
      interactive: false,
    }).addTo(group);

    L.circle(refCenter, {
      radius: min90RadiusM,
      color: '#F59E0B',
      weight: 1.4,
      opacity: 0.72,
      dashArray: '6 6',
      fill: false,
      interactive: false,
    }).addTo(group);

    const strokeColor =
      budgetStatus === 'safe'
        ? '#22C55E'
        : budgetStatus === 'warning'
          ? '#F59E0B'
          : '#EF4444';

    const fillColor =
      budgetStatus === 'safe'
        ? '#22C55E'
        : budgetStatus === 'warning'
          ? '#F59E0B'
          : '#EF4444';

    if (polygonRing.length >= 3) {
      L.polygon(polygonRing, {
        color: strokeColor,
        weight: 2.2,
        fillColor,
        fillOpacity: isDark ? 0.14 : 0.16,
        interactive: false,
      }).addTo(group);
    } else if (polygonRing.length === 2) {
      L.polyline(polygonRing, {
        color: strokeColor,
        weight: 2.2,
        dashArray: '5 5',
        interactive: false,
      }).addTo(group);
    }

    // Draggable vertex handles (visible when drawing or editing polygons)
    const showHandles = mode === 'draw' || polygonRing.length <= 40;
    if (showHandles) {
      polygonRing.forEach((pt, idx) => {
        const handleHtml = `<div style="
          width:${mode === 'draw' ? '12px' : '9px'};
          height:${mode === 'draw' ? '12px' : '9px'};
          border-radius:999px;
          background:#ffffff;
          border:2px solid ${strokeColor};
          box-shadow:0 1px 4px rgba(0,0,0,0.45);
          cursor:grab;
        "></div>`;

        const handle = L.marker(pt, {
          draggable: true,
          zIndexOffset: 200,
          icon: L.divIcon({
            className: 'kc-vertex-handle-icon',
            html: handleHtml,
            iconSize: mode === 'draw' ? [12, 12] : [9, 9],
            iconAnchor: mode === 'draw' ? [6, 6] : [4.5, 4.5],
          }),
        });

        handle.on('drag', (evt) => {
          const ll = (evt.target as import('leaflet').Marker).getLatLng();
          callbacksRef.current.onVertexDrag(idx, [
            Number(ll.lat.toFixed(6)),
            Number(ll.lng.toFixed(6)),
          ]);
        });

        handle.on('contextmenu', (evt) => {
          evt.originalEvent.preventDefault();
          callbacksRef.current.onVertexRemove(idx);
        });

        handle.bindTooltip(
          `Eckpunkt #${idx + 1} · Ziehen zum Anpassen · Rechtsklick entfernt`,
          {
            direction: 'top',
            offset: [0, -8],
            className: 'kc-leaflet-tooltip',
          }
        );

        handle.addTo(group);
      });
    }
  }, [polygonRing, stageRadiusKm, budgetStatus, mode, theme, mapReadyFlag, initialCenter]);

  // Render Real OSM Stations & Selected Station 8-Minute Response Radius
  useEffect(() => {
    const L = leafletRef.current;
    const group = stationLayerRef.current;
    if (!L || !group || !mapReadyFlag) return;

    group.clearLayers();

    const selectedStation =
      stations.find((s) => s.id === selectedStationId) ?? null;

    // 8-minute operational reach circle around the selected real station
    if (selectedStation && showIsochrone) {
      const dispatchDelay = selectedStation.isVolunteer
        ? includeFfDelay
          ? 210
          : 45
        : 45;
      const availableDriveSec = Math.max(60, 480 - dispatchDelay);
      // Realistic urban/suburban average response speed (~46 km/h normal, ~57 km/h with Sonderrechte)
      const speedMetersPerSec = emergencyRights ? 15.8 : 12.8;
      // Road-to-air detour factor (~1.32) for accurate radial coverage circle
      const radiusMeters = Math.round((availableDriveSec * speedMetersPerSec) / 1.32);

      L.circle([selectedStation.lat, selectedStation.lon], {
        radius: radiusMeters,
        color: '#2563EB',
        weight: 1.6,
        dashArray: '5 4',
        fillColor: '#2563EB',
        fillOpacity: theme === 'dark' ? 0.13 : 0.11,
        interactive: false,
      }).addTo(group);
    }

    stations.forEach((station) => {
      const isSelected = station.id === selectedStationId;
      const pinColor =
        station.org === 'FW'
          ? '#EF4444'
          : station.org === 'RD'
            ? '#F59E0B'
            : '#2563EB';

      if (isSelected) {
        L.circleMarker([station.lat, station.lon], {
          radius: 15,
          color: pinColor,
          weight: 1.8,
          opacity: 0.78,
          fillColor: pinColor,
          fillOpacity: 0.2,
          interactive: false,
        }).addTo(group);
      }

      const badgeHtml = `<div style="
        display:flex;
        align-items:center;
        justify-content:center;
        width:${isSelected ? '28px' : '22px'};
        height:${isSelected ? '28px' : '22px'};
        border-radius:999px;
        background:${pinColor};
        color:#ffffff;
        border:2px solid #ffffff;
        box-shadow:0 3px 10px rgba(0,0,0,0.45);
        font-size:${isSelected ? '9.5px' : '8px'};
        font-weight:700;
        letter-spacing:0.02em;
        cursor:pointer;
      ">${escapeHtml(station.org)}</div>`;

      const marker = L.marker([station.lat, station.lon], {
        zIndexOffset: isSelected ? 500 : 100,
        icon: L.divIcon({
          className: 'kc-station-pin-icon',
          html: badgeHtml,
          iconSize: isSelected ? [28, 28] : [22, 22],
          iconAnchor: isSelected ? [14, 14] : [11, 11],
        }),
      });

      const safeName = escapeHtml(station.name);
      const safeCategory = escapeHtml(station.categoryLabel);
      const safeAddr = station.address ? `<br/><span style="opacity:0.75">${escapeHtml(station.address)}</span>` : '';

      marker.bindTooltip(
        `<div style="font-size:11.5px;line-height:1.35;"><strong>${safeName}</strong><br/><span style="opacity:0.8">${safeCategory}</span>${safeAddr}</div>`,
        {
          direction: 'top',
          offset: [0, -14],
          className: 'kc-leaflet-tooltip',
        }
      );

      marker.on('click', (evt) => {
        L.DomEvent.stopPropagation(evt);
        callbacksRef.current.onSelectStation(station.id);
      });

      marker.addTo(group);
    });
  }, [
    stations,
    selectedStationId,
    showIsochrone,
    includeFfDelay,
    emergencyRights,
    theme,
    mapReadyFlag,
  ]);

  // Render Live OSRM Road Route Polyline & Destination Target Pin
  useEffect(() => {
    const L = leafletRef.current;
    const group = routeLayerRef.current;
    if (!L || !group || !mapReadyFlag) return;

    group.clearLayers();

    if (routeCoordinates && routeCoordinates.length >= 2) {
      // Soft outer halo for legibility on both Dark & Light street tiles
      L.polyline(routeCoordinates, {
        color: '#0B0D12',
        weight: 6.5,
        opacity: 0.45,
        interactive: false,
      }).addTo(group);

      L.polyline(routeCoordinates, {
        color: '#3B82F6',
        weight: 3.6,
        opacity: 0.95,
        interactive: false,
      }).addTo(group);
    }

    if (routeTarget) {
      const targetHtml = `<div style="
        display:flex;
        align-items:center;
        justify-content:center;
        width:24px;
        height:24px;
        border-radius:999px;
        background:#EF4444;
        border:2.5px solid #ffffff;
        box-shadow:0 3px 12px rgba(239,68,68,0.55);
      "><span style="width:6px;height:6px;border-radius:999px;background:#ffffff;"></span></div>`;

      L.marker(routeTarget, {
        zIndexOffset: 550,
        interactive: false,
        icon: L.divIcon({
          className: 'kc-station-pin-icon',
          html: targetHtml,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        }),
      }).addTo(group);
    }
  }, [routeTarget, routeCoordinates, mapReadyFlag]);

  const handleZoomIn = () => mapRef.current?.zoomIn();
  const handleZoomOut = () => mapRef.current?.zoomOut();
  const handleRecenterPolygon = () => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;
    if (polygonRing.length >= 3) {
      map.fitBounds(L.latLngBounds(polygonRing), {
        padding: [48, 48],
        maxZoom: 13,
      });
    } else {
      map.flyTo(initialCenter, initialZoom, { duration: 0.5 });
    }
  };

  return (
    <div
      className="relative h-[460px] sm:h-[540px] lg:h-[calc(100vh-14.5rem)] lg:min-h-[480px] lg:max-h-[620px] w-full overflow-hidden isolate z-0 bg-[var(--kc-bg-canvas)]"
      data-tile-state={tileState}
    >
      {/* Subtle cartographic fallback canvas if tiles fail */}
      <div
        aria-hidden="true"
        className="kc-map-fallback-grid absolute inset-0 z-0"
      />

      {/* Real Interactive Leaflet Map */}
      <div
        ref={containerRef}
        data-testid="cadkit-live-gis-map"
        data-tile-state={tileState}
        className={`kc-berlin-leaflet kc-gis-leaflet relative z-[1] h-full w-full ${
          mode === 'draw' || mode === 'route' ? 'cursor-crosshair' : ''
        } ${tileState === 'fallback' ? 'kc-tiles-fallback' : ''}`}
      />

      {/* Right-side Apple Glass Zoom & Recenter Controls */}
      <div className="pointer-events-auto absolute right-3 top-3 z-[700] flex flex-col gap-1.5">
        <div className="flex flex-col overflow-hidden rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-glass-strong)] backdrop-blur-md shadow-md">
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Karte vergrößern"
            className="flex h-8 w-8 items-center justify-center text-[var(--kc-text-secondary)] hover:bg-[var(--kc-surface-muted)] hover:text-[var(--kc-text-primary)] transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <div className="h-px bg-[var(--kc-border-subtle)]" />
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Karte verkleinern"
            className="flex h-8 w-8 items-center justify-center text-[var(--kc-text-secondary)] hover:bg-[var(--kc-surface-muted)] hover:text-[var(--kc-text-primary)] transition-colors cursor-pointer"
          >
            <Minus className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <button
          type="button"
          onClick={handleRecenterPolygon}
          aria-label="Auf Einsatzgebiet zentrieren"
          title="Auf Einsatzgebiet zentrieren"
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-glass-strong)] text-[var(--kc-text-secondary)] hover:text-[var(--kc-text-primary)] backdrop-blur-md shadow-md transition-colors cursor-pointer"
        >
          <Crosshair className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
