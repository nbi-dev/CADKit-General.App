'use client';

import React, { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import { Plus, Minus, Crosshair } from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';
import {
  TRANSPARENT_TILE_DATA_URL,
  resolveCartoApiKey,
  buildCartoDarkMatterTileUrl,
  buildCartoPositronTileUrl,
} from '@/lib/berlin-map-data';
import { escapeHtml } from '@/lib/gis-math';
import {
  MAP_STATION_KIND_BY_ID,
  type MapStationKind,
  type PlannerOrg,
} from '@/data/plannerData';
import type {
  OptimalLocationSuggestion,
  PlannedStation,
} from '@/lib/stationPlanner';

const RESOLVED_CARTO_KEY = resolveCartoApiKey(
  process.env.NEXT_PUBLIC_CARTO_API_KEY
);
const CARTO_DARK_MATTER_URL = buildCartoDarkMatterTileUrl(RESOLVED_CARTO_KEY);
const CARTO_POSITRON_URL = buildCartoPositronTileUrl(RESOLVED_CARTO_KEY);

export interface WachplanerViewportCommand {
  id: number;
  center: [number, number];
  zoom?: number;
  fitRadiusKm?: number;
}

export interface WachplanerMapProps {
  dispatchCenter: [number, number];
  stageRadiusKm: number;
  stations: PlannedStation[];
  orgFilter: 'all' | PlannerOrg;
  selectedStationId: string | null;
  clickMode: 'place_station' | 'set_center';
  activePlaceKind: MapStationKind;
  suggestion: OptimalLocationSuggestion | null;
  viewportCommand: WachplanerViewportCommand | null;
  onMapClick: (lat: number, lon: number) => void;
  onSelectStation: (stationId: string) => void;
}

function zoomForRadiusKm(radiusKm: number): number {
  if (radiusKm <= 6) return 12;
  if (radiusKm <= 11) return 11;
  if (radiusKm <= 18) return 10;
  if (radiusKm <= 28) return 9;
  return 9;
}

export function WachplanerMap({
  dispatchCenter,
  stageRadiusKm,
  stations,
  orgFilter,
  selectedStationId,
  clickMode,
  activePlaceKind,
  suggestion,
  viewportCommand,
  onMapClick,
  onSelectStation,
}: WachplanerMapProps) {
  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const leafletRef = useRef<typeof import('leaflet') | null>(null);
  const tileLayerRef = useRef<import('leaflet').TileLayer | null>(null);
  const stageLayerRef = useRef<import('leaflet').LayerGroup | null>(null);
  const stationsLayerRef = useRef<import('leaflet').LayerGroup | null>(null);
  const suggestionLayerRef = useRef<import('leaflet').LayerGroup | null>(null);

  const [mapReady, setMapReady] = useState(false);

  const callbacksRef = useRef({ onMapClick, onSelectStation });
  useEffect(() => {
    callbacksRef.current = { onMapClick, onSelectStation };
  }, [onMapClick, onSelectStation]);

  // Mount Leaflet map once
  useEffect(() => {
    let isMounted = true;

    async function mountMap() {
      const container = containerRef.current;
      if (!container || mapRef.current) return;

      const L = (await import('leaflet')).default;
      if (!isMounted || !containerRef.current) return;

      leafletRef.current = L;
      const isDark =
        document.documentElement.getAttribute('data-theme') !== 'light';

      const map = L.map(container, {
        center: dispatchCenter,
        zoom: zoomForRadiusKm(stageRadiusKm),
        zoomControl: false,
        attributionControl: false,
        minZoom: 5,
        maxZoom: 18,
      });

      const tileLayer = L.tileLayer(
        isDark ? CARTO_DARK_MATTER_URL : CARTO_POSITRON_URL,
        {
          maxZoom: 19,
          crossOrigin: 'anonymous',
          errorTileUrl: TRANSPARENT_TILE_DATA_URL,
        }
      );

      tileLayer.on('tileerror', (evt: import('leaflet').TileErrorEvent) => {
        if (evt.tile) {
          evt.tile.style.opacity = '0';
        }
      });

      tileLayer.addTo(map);
      tileLayerRef.current = tileLayer;

      stageLayerRef.current = L.layerGroup().addTo(map);
      stationsLayerRef.current = L.layerGroup().addTo(map);
      suggestionLayerRef.current = L.layerGroup().addTo(map);

      map.on('click', (evt: import('leaflet').LeafletMouseEvent) => {
        callbacksRef.current.onMapClick(
          Number(evt.latlng.lat.toFixed(6)),
          Number(evt.latlng.lng.toFixed(6))
        );
      });

      mapRef.current = map;
      setMapReady(true);
    }

    mountMap();

    return () => {
      isMounted = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        tileLayerRef.current = null;
        stageLayerRef.current = null;
        stationsLayerRef.current = null;
        suggestionLayerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap CARTO Dark Matter / Positron tiles cleanly when theme toggles
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!mapReady || !map || !L) return;

    const nextUrl =
      theme === 'dark' ? CARTO_DARK_MATTER_URL : CARTO_POSITRON_URL;

    if (tileLayerRef.current) {
      tileLayerRef.current.setUrl(nextUrl);
    } else {
      tileLayerRef.current = L.tileLayer(nextUrl, {
        maxZoom: 19,
        crossOrigin: 'anonymous',
        errorTileUrl: TRANSPARENT_TILE_DATA_URL,
      }).addTo(map);
    }
  }, [mapReady, theme]);

  // Execute explicit viewport jumps (city search / stage switch)
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !viewportCommand) return;

    const targetZoom =
      viewportCommand.zoom ??
      (viewportCommand.fitRadiusKm
        ? zoomForRadiusKm(viewportCommand.fitRadiusKm)
        : map.getZoom());

    map.flyTo(viewportCommand.center, targetZoom, {
      duration: 0.55,
    });
  }, [mapReady, viewportCommand]);

  // Render dispatch stage radius circle + dispatch center hub pin
  useEffect(() => {
    const L = leafletRef.current;
    const layer = stageLayerRef.current;
    if (!mapReady || !L || !layer) return;

    layer.clearLayers();

    const isDark = theme === 'dark';

    L.circle(dispatchCenter, {
      radius: stageRadiusKm * 1000,
      color: isDark ? '#60A5FA' : '#2563EB',
      weight: 1.75,
      opacity: 0.85,
      dashArray: '7 7',
      fillColor: isDark ? '#3B82F6' : '#2563EB',
      fillOpacity: isDark ? 0.04 : 0.05,
      interactive: false,
    }).addTo(layer);

    const centerIcon = L.divIcon({
      className: 'cadkit-planner-center-pin',
      html: `<div style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:9999px;background:${isDark ? 'rgba(9,11,14,0.92)' : 'rgba(255,255,255,0.95)'};border:2px solid #3B82F6;box-shadow:0 2px 10px rgba(0,0,0,0.35);">
        <span style="width:7px;height:7px;border-radius:9999px;background:#3B82F6;"></span>
      </div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });

    const centerMarker = L.marker(dispatchCenter, {
      icon: centerIcon,
      zIndexOffset: 200,
      interactive: true,
    });
    centerMarker.bindTooltip(
      `<div style="font-size:11.5px;font-weight:600;">Leitstellen-Mittelpunkt (${stageRadiusKm} km)</div>`,
      { direction: 'top', offset: [0, -10] }
    );
    centerMarker.addTo(layer);
  }, [mapReady, dispatchCenter, stageRadiusKm, theme]);

  // Render placed stations + coverage circles
  useEffect(() => {
    const L = leafletRef.current;
    const layer = stationsLayerRef.current;
    if (!mapReady || !L || !layer) return;

    layer.clearLayers();

    const visibleStations = stations.filter((st) => {
      if (orgFilter === 'all') return true;
      return MAP_STATION_KIND_BY_ID[st.kind].org === orgFilter;
    });

    for (const st of visibleStations) {
      const spec = MAP_STATION_KIND_BY_ID[st.kind];
      const isSelected = st.id === selectedStationId;

      // Semi-transparent coverage radius
      L.circle([st.lat, st.lon], {
        radius: spec.coverageRadiusKm * 1000,
        color: spec.colorHex,
        weight: isSelected ? 2.2 : 1.3,
        opacity: isSelected ? 0.95 : 0.72,
        fillColor: spec.colorHex,
        fillOpacity: isSelected ? spec.fillOpacity + 0.07 : spec.fillOpacity,
        interactive: false,
      }).addTo(layer);

      const safeName = escapeHtml(st.name);
      const radiusLabel = spec.coverageRadiusKm.toFixed(1).replace('.', ',');

      const markerIcon = L.divIcon({
        className: 'cadkit-planner-station-pin',
        html: `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:10px;background:${spec.colorHex};color:#FFFFFF;font-size:10px;font-weight:700;letter-spacing:0.03em;border:2px solid ${isSelected ? '#FFFFFF' : 'rgba(255,255,255,0.75)'};box-shadow:${isSelected ? '0 0 0 4px rgba(255,255,255,0.28), 0 4px 12px rgba(0,0,0,0.45)' : '0 3px 10px rgba(0,0,0,0.38)'};cursor:pointer;">
          ${spec.shortLabel}
        </div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      });

      const marker = L.marker([st.lat, st.lon], {
        icon: markerIcon,
        zIndexOffset: isSelected ? 500 : 350,
      });

      marker.bindTooltip(
        `<div style="font-size:12px;line-height:1.35;">
          <div style="font-weight:600;">${safeName}</div>
          <div style="opacity:0.8;font-size:11px;">${escapeHtml(spec.label)} · Radius ${radiusLabel} km</div>
        </div>`,
        { direction: 'top', offset: [0, -14] }
      );

      marker.on('click', (evt) => {
        L.DomEvent.stopPropagation(evt);
        callbacksRef.current.onSelectStation(st.id);
      });

      marker.addTo(layer);
    }
  }, [mapReady, stations, orgFilter, selectedStationId]);

  // Render pulsing Cyan/Emerald optimal suggestion pin + preview coverage ring
  useEffect(() => {
    const L = leafletRef.current;
    const layer = suggestionLayerRef.current;
    if (!mapReady || !L || !layer) return;

    layer.clearLayers();
    if (!suggestion) return;

    L.circle([suggestion.lat, suggestion.lon], {
      radius: suggestion.radiusKm * 1000,
      color: '#10B981',
      weight: 2.2,
      opacity: 0.95,
      dashArray: '6 5',
      fillColor: '#06B6D4',
      fillOpacity: 0.16,
      interactive: false,
    }).addTo(layer);

    const pulseIcon = L.divIcon({
      className: 'cadkit-planner-suggestion-pin',
      html: `<div style="position:relative;width:36px;height:36px;display:flex;align-items:center;justify-content:center;">
        <span class="animate-ping" style="position:absolute;inset:2px;border-radius:9999px;background:rgba(16,185,129,0.55);"></span>
        <span style="position:relative;display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:linear-gradient(135deg,#06B6D4,#10B981);color:#FFFFFF;font-size:12px;font-weight:800;border:2px solid #FFFFFF;box-shadow:0 4px 14px rgba(16,185,129,0.55);">+</span>
      </div>`,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
    });

    const marker = L.marker([suggestion.lat, suggestion.lon], {
      icon: pulseIcon,
      zIndexOffset: 700,
    });
    marker.bindTooltip(
      `<div style="font-size:12px;line-height:1.35;">
        <div style="font-weight:700;color:#10B981;">Optimaler Vorschlag (+${suggestion.gainPercent.toFixed(1).replace('.', ',')} %)</div>
        <div style="font-size:11px;opacity:0.85;">${escapeHtml(suggestion.rationale)}</div>
      </div>`,
      { direction: 'top', offset: [0, -16] }
    );
    marker.addTo(layer);
  }, [mapReady, suggestion]);

  const handleZoomIn = () => mapRef.current?.zoomIn();
  const handleZoomOut = () => mapRef.current?.zoomOut();
  const handleRecenter = () => {
    mapRef.current?.flyTo(dispatchCenter, zoomForRadiusKm(stageRadiusKm), {
      duration: 0.45,
    });
  };

  const activeKindSpec = MAP_STATION_KIND_BY_ID[activePlaceKind];

  return (
    <div className="relative w-full h-[380px] md:h-[560px] overflow-hidden rounded-2xl border border-[var(--kc-border-panel)] bg-[#090B0E]">
      <div
        ref={containerRef}
        data-testid="wachplaner-map-canvas"
        className="h-full w-full cursor-crosshair"
        aria-label="Interaktive Wachplaner-Karte zur Standort- und Abdeckungsplanung"
      />

      {/* Top-right Map Controls */}
      <div className="pointer-events-auto absolute right-3 top-3 z-[400] flex flex-col gap-1.5">
        <button
          type="button"
          onClick={handleZoomIn}
          aria-label="Karte vergrößern"
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-pill-nav)] text-[var(--kc-text-primary)] backdrop-blur-md transition-colors hover:border-[var(--kc-text-muted)] cursor-pointer"
        >
          <Plus className="h-4 w-4" strokeWidth={1.8} />
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          aria-label="Karte verkleinern"
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-pill-nav)] text-[var(--kc-text-primary)] backdrop-blur-md transition-colors hover:border-[var(--kc-text-muted)] cursor-pointer"
        >
          <Minus className="h-4 w-4" strokeWidth={1.8} />
        </button>
        <button
          type="button"
          onClick={handleRecenter}
          aria-label="Auf Leitstellen-Einsatzgebiet zentrieren"
          title="Auf Einsatzgebiet zentrieren"
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-pill-nav)] text-[var(--kc-text-primary)] backdrop-blur-md transition-colors hover:border-[var(--kc-text-muted)] cursor-pointer"
        >
          <Crosshair className="h-4 w-4" strokeWidth={1.8} />
        </button>
      </div>

      {/* Bottom-left Active Click Mode Indicator */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] max-w-[70%]">
        <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-pill-nav)] px-3 py-1.5 text-[11.5px] font-medium text-[var(--kc-text-primary)] backdrop-blur-md shadow-sm">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{
              backgroundColor:
                clickMode === 'place_station'
                  ? activeKindSpec.colorHex
                  : '#3B82F6',
            }}
          />
          <span className="truncate">
            {clickMode === 'place_station'
              ? `Klick setzt: ${activeKindSpec.label}`
              : 'Klick verschiebt Leitstellen-Mittelpunkt'}
          </span>
        </div>
      </div>

      {/* Bottom-right OSM + CARTO Attribution */}
      <div className="pointer-events-auto absolute bottom-3 right-3 z-[400] rounded-lg border border-[var(--kc-border-panel)] bg-[var(--kc-surface-pill-nav)] px-2 py-0.5 text-[10px] text-[var(--kc-text-muted)] backdrop-blur-md">
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-[var(--kc-text-primary)] transition-colors"
        >
          © OpenStreetMap
        </a>{' '}
        · © CARTO
      </div>
    </div>
  );
}
