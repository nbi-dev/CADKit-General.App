'use client';

import React, { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import { useTheme } from '@/components/ThemeProvider';
import {
  BERLIN_CENTER,
  BERLIN_DEFAULT_ZOOM,
  BERLIN_SECTORS,
  BERLIN_SECTOR_DIVIDERS,
  BERLIN_MAJOR_STATIONS,
  TRANSPARENT_TILE_DATA_URL,
  resolveCartoApiKey,
  buildCartoDarkMatterTileUrl,
  buildCartoPositronTileUrl,
} from '@/lib/berlin-map-data';

const RESOLVED_CARTO_KEY = resolveCartoApiKey(
  process.env.NEXT_PUBLIC_CARTO_API_KEY
);
const CARTO_DARK_MATTER_URL = buildCartoDarkMatterTileUrl(RESOLVED_CARTO_KEY);
const CARTO_POSITRON_URL = buildCartoPositronTileUrl(RESOLVED_CARTO_KEY);

/**
 * Minimalist CARTO Dark Matter (Dark Mode) / CARTO Positron (Light Mode)
 * background map centered on Berlin with seamless multi-edge fades so no
 * clipped rectangular edges ever appear.
 */
export function BerlinHeroMap() {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<import('leaflet').Map | null>(null);
  const tileLayerRef = useRef<import('leaflet').TileLayer | null>(null);
  const overlayGroupRef = useRef<import('leaflet').LayerGroup | null>(null);
  const [tileState, setTileState] = useState<'loading' | 'loaded' | 'fallback'>(
    'loading'
  );
  const { theme } = useTheme();

  // Mount Leaflet map once
  useEffect(() => {
    let isMounted = true;
    let loadedCount = 0;
    let errorCount = 0;

    async function initMap() {
      const container = mapContainerRef.current;
      if (!container || mapInstanceRef.current) return;

      const L = (await import('leaflet')).default;
      if (!isMounted || !mapContainerRef.current) return;

      const isDark =
        document.documentElement.getAttribute('data-theme') !== 'light';

      const map = L.map(container, {
        center: BERLIN_CENTER,
        zoom: BERLIN_DEFAULT_ZOOM,
        zoomSnap: 0.25,
        zoomControl: false,
        attributionControl: false,
        dragging: false,
        scrollWheelZoom: false,
        doubleClickZoom: false,
        boxZoom: false,
        keyboard: false,
        touchZoom: false,
        preferCanvas: false,
      });

      const tileLayer = L.tileLayer(
        isDark ? CARTO_DARK_MATTER_URL : CARTO_POSITRON_URL,
        {
          maxZoom: 19,
          crossOrigin: 'anonymous',
          errorTileUrl: TRANSPARENT_TILE_DATA_URL,
        }
      );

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

      const overlayGroup = L.layerGroup().addTo(map);

      mapInstanceRef.current = map;
      tileLayerRef.current = tileLayer;
      overlayGroupRef.current = overlayGroup;

      renderOverlays(L, overlayGroup, isDark);
    }

    initMap();

    return () => {
      isMounted = false;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        tileLayerRef.current = null;
        overlayGroupRef.current = null;
      }
    };
  }, []);

  // Swap native CARTO Dark Matter <-> Positron tiles and vector overlays on theme toggle
  useEffect(() => {
    let active = true;
    async function syncTheme() {
      const tileLayer = tileLayerRef.current;
      const overlayGroup = overlayGroupRef.current;
      if (!overlayGroup) return;

      const isDark = theme === 'dark';
      if (tileLayer) {
        tileLayer.setUrl(isDark ? CARTO_DARK_MATTER_URL : CARTO_POSITRON_URL);
      }

      const L = (await import('leaflet')).default;
      if (!active) return;

      overlayGroup.clearLayers();
      renderOverlays(L, overlayGroup, isDark);
    }
    syncTheme();
    return () => {
      active = false;
    };
  }, [theme]);

  const canvasRgb = theme === 'dark' ? '9, 11, 14' : '244, 245, 247';

  return (
    <div
      className="pointer-events-none absolute inset-0 z-0 isolate overflow-hidden select-none bg-[var(--kc-bg-canvas)]"
      aria-label="OpenStreetMap und CARTO Hintergrundkarte von Berlin mit drei Sektoren und Großwachen"
      data-tile-state={tileState}
    >
      {/* Subtle cartographic fallback backdrop visible during initial load or tile offline state */}
      <div
        aria-hidden="true"
        className="kc-map-fallback-grid absolute inset-0 z-0"
      />

      {/* Live Leaflet CARTO Dark Matter / Positron Canvas (zero invert CSS filter) */}
      <div
        ref={mapContainerRef}
        data-testid="berlin-hero-map"
        data-tile-state={tileState}
        className={`kc-hero-leaflet relative h-full w-full ${
          tileState === 'fallback' ? 'kc-tiles-fallback' : ''
        }`}
      />

      {/* Central Readability Scrim (z-450): protects Hero headline & CTAs while keeping z-600 station pins crisp */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[450]"
        style={{
          background:
            theme === 'dark'
              ? `radial-gradient(ellipse 48% 64% at 50% 46%, rgba(${canvasRgb}, 0.88) 0%, rgba(${canvasRgb}, 0.54) 56%, rgba(${canvasRgb}, 0.14) 100%)`
              : `radial-gradient(ellipse 48% 64% at 50% 46%, rgba(${canvasRgb}, 0.90) 0%, rgba(${canvasRgb}, 0.56) 56%, rgba(${canvasRgb}, 0.12) 100%)`,
        }}
      />

      {/* Seamless Top Edge Blend (under floating Navbar) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-[550] h-28"
        style={{
          background: `linear-gradient(to bottom, rgba(${canvasRgb}, 0.88) 0%, rgba(${canvasRgb}, 0.45) 45%, rgba(${canvasRgb}, 0) 100%)`,
        }}
      />

      {/* Seamless Left Edge Vignette Fade */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-[550] w-24 sm:w-44"
        style={{
          background: `linear-gradient(to right, rgba(${canvasRgb}, 0.96) 0%, rgba(${canvasRgb}, 0.55) 42%, rgba(${canvasRgb}, 0) 100%)`,
        }}
      />

      {/* Seamless Right Edge Vignette Fade */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-[550] w-24 sm:w-44"
        style={{
          background: `linear-gradient(to left, rgba(${canvasRgb}, 0.96) 0%, rgba(${canvasRgb}, 0.55) 42%, rgba(${canvasRgb}, 0) 100%)`,
        }}
      />

      {/* Seamless Multi-Stop Bottom Fade terminating cleanly at 100% --kc-bg-canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[620] h-48 sm:h-52"
        style={{
          background: `linear-gradient(to bottom, rgba(${canvasRgb}, 0) 0%, rgba(${canvasRgb}, 0.28) 32%, rgba(${canvasRgb}, 0.72) 64%, rgba(${canvasRgb}, 0.96) 86%, rgba(${canvasRgb}, 1) 100%)`,
        }}
      />

      {/* Clean OpenStreetMap & CARTO Attribution */}
      <div className="pointer-events-auto absolute right-5 bottom-8 z-[680] hidden sm:flex items-center gap-1.5 rounded-full border border-[var(--kc-border-panel)] bg-[var(--kc-surface-glass)] px-2.5 py-0.5 text-[10.5px] text-[var(--kc-text-muted)] backdrop-blur-md">
        <span>Berlin ·</span>
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-[var(--kc-text-primary)] underline decoration-[var(--kc-border-strong)] underline-offset-2 transition-colors"
        >
          © OpenStreetMap-Mitwirkende (ODbL 1.0)
        </a>
        <span aria-hidden="true">·</span>
        <a
          href="https://carto.com/attributions"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-[var(--kc-text-primary)] underline decoration-[var(--kc-border-strong)] underline-offset-2 transition-colors"
        >
          © CARTO
        </a>
      </div>
    </div>
  );
}

function renderOverlays(
  L: typeof import('leaflet'),
  group: import('leaflet').LayerGroup,
  isDark: boolean
) {
  // 1. Subtle sector tint regions & sector labels (West / Mitte / Ost)
  BERLIN_SECTORS.forEach((sector) => {
    L.rectangle(sector.bounds, {
      color: 'transparent',
      weight: 0,
      fillColor: isDark ? sector.tintDark : sector.tintLight,
      fillOpacity: 1,
      interactive: false,
    }).addTo(group);

    const sectorHtml = `
      <div style="
        display:inline-flex;
        align-items:center;
        white-space:nowrap;
        padding:3px 10px;
        border-radius:999px;
        border:1px solid ${isDark ? 'rgba(255,255,255,0.14)' : 'rgba(203,213,225,0.88)'};
        background:${isDark ? 'rgba(11,14,20,0.82)' : 'rgba(255,255,255,0.92)'};
        box-shadow:${isDark ? '0 4px 12px rgba(0,0,0,0.35)' : '0 2px 10px rgba(15,23,42,0.08)'};
        backdrop-filter:blur(10px);
        -webkit-backdrop-filter:blur(10px);
        color:${isDark ? 'rgba(226,232,240,0.86)' : '#0F172A'};
        font-size:10px;
        font-weight:700;
        letter-spacing:0.1em;
        line-height:1.2;
      ">
        <span>${sector.label}</span>
      </div>
    `;

    L.marker(sector.labelPosition, {
      interactive: false,
      icon: L.divIcon({
        className: 'kc-sector-label-icon',
        html: sectorHtml,
        iconSize: [110, 22],
        iconAnchor: [55, 11],
      }),
    }).addTo(group);
  });

  // 2. Crisp dashed sector boundary dividers
  BERLIN_SECTOR_DIVIDERS.forEach((line) => {
    L.polyline(line, {
      color: isDark ? 'rgba(148, 163, 184, 0.28)' : 'rgba(51, 65, 85, 0.28)',
      weight: 1.25,
      dashArray: '5 7',
      interactive: false,
    }).addTo(group);
  });

  // 3. Three prominent Berlin major emergency station markers
  BERLIN_MAJOR_STATIONS.forEach((station) => {
    const markerBg = isDark
      ? 'rgba(17, 20, 27, 0.92)'
      : 'rgba(255, 255, 255, 0.94)';
    const markerBorder = isDark
      ? 'rgba(255, 255, 255, 0.14)'
      : 'rgba(203, 213, 225, 0.90)';
    const markerShadow = isDark
      ? '0 8px 20px rgba(0, 0, 0, 0.48)'
      : '0 4px 16px rgba(15, 23, 42, 0.12), 0 1px 3px rgba(15, 23, 42, 0.08)';
    const titleColor = isDark ? '#F8FAFC' : '#0F172A';
    const subColor = isDark ? '#9AA4B2' : '#334155';

    const pinHtml = `
      <div style="
        display:inline-flex;
        align-items:center;
        gap:8px;
        padding:5px 11px 5px 6px;
        border-radius:12px;
        background:${markerBg};
        border:1px solid ${markerBorder};
        box-shadow:${markerShadow};
        backdrop-filter:blur(10px);
        -webkit-backdrop-filter:blur(10px);
        white-space:nowrap;
        transform:translate(-50%, -50%);
      ">
        <span style="
          display:inline-flex;
          align-items:center;
          justify-content:center;
          min-width:26px;
          height:22px;
          padding:0 5px;
          border-radius:7px;
          background:${station.color};
          color:#FFFFFF;
          font-size:10px;
          font-weight:700;
          letter-spacing:0.04em;
        ">${station.badgeText}</span>
        <span style="display:flex;flex-direction:column;line-height:1.18;">
          <span style="font-size:11.5px;font-weight:600;color:${titleColor};">${station.shortName}</span>
          <span style="font-size:10px;font-weight:500;color:${subColor};">${station.fullName}</span>
        </span>
      </div>
    `;

    L.circleMarker([station.lat, station.lon], {
      radius: 16,
      color: station.color,
      weight: 1.25,
      opacity: 0.48,
      fillColor: station.color,
      fillOpacity: 0.16,
      interactive: false,
    }).addTo(group);

    L.marker([station.lat, station.lon], {
      interactive: false,
      icon: L.divIcon({
        className: 'kc-station-pin-icon',
        html: pinHtml,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      }),
    }).addTo(group);
  });
}
