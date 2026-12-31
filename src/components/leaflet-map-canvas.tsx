"use client";

import * as React from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useTheme } from "next-themes";

export interface MapMarkerPoint {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  lat: number;
  lng: number;
  color: string;
  bg: string;
  pulse?: boolean;
  legsFilled: [boolean, boolean, boolean];
}

interface LeafletMapCanvasProps {
  points: readonly MapMarkerPoint[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  heightClassName?: string;
}

const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>';

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function createPinIcon(point: MapMarkerPoint, isSelected: boolean): L.DivIcon {
  const dotsHtml = point.legsFilled
    .map(
      (filled) =>
        `<span style="display:inline-block;width:5px;height:5px;border-radius:9999px;background:${
          filled ? "#059669" : "#94a3b8"
        };"></span>`
    )
    .join("");

  const pulseHtml = point.pulse
    ? `<span class="ch-map-pulse" style="background:${point.color};"></span>`
    : "";

  const ringBorder = isSelected
    ? `box-shadow: 0 0 0 3px var(--primary), 0 4px 12px rgba(0,0,0,0.22); transform: scale(1.06);`
    : `box-shadow: 0 2px 8px rgba(0,0,0,0.18);`;

  const html = `
    <div style="position:relative;display:flex;flex-direction:column;align-items:center;pointer-events:auto;">
      <div style="position:relative;display:flex;align-items:center;justify-content:center;width:34px;height:34px;">
        ${pulseHtml}
        <div style="position:relative;z-index:2;display:flex;align-items:center;justify-content:center;gap:2.5px;width:30px;height:30px;border-radius:9999px;background:${point.bg};border:2.5px solid ${point.color};transition:transform 150ms ease;${ringBorder}">
          ${dotsHtml}
        </div>
      </div>
      <span style="margin-top:2px;padding:1px 5px;border-radius:4px;background:var(--card);color:var(--foreground);border:1px solid ${
        isSelected ? "var(--primary)" : "var(--border)"
      };font-family:var(--font-mono),monospace;font-size:10px;font-weight:700;line-height:1.25;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,0.14);">
        ${escapeHtml(point.code)}
      </span>
    </div>
  `;

  return L.divIcon({
    className: "ch-leaflet-div-icon",
    html,
    iconSize: [78, 52],
    iconAnchor: [39, 17],
  });
}

export function LeafletMapCanvas({
  points,
  selectedId,
  onSelect,
  heightClassName = "h-[260px] sm:h-[330px] lg:h-[360px]",
}: LeafletMapCanvasProps) {
  const { resolvedTheme } = useTheme();
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<L.Map | null>(null);
  const markersLayerRef = React.useRef<L.LayerGroup | null>(null);
  const lastBoundsSignatureRef = React.useRef<string>("");

  React.useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [24.95, 91.46],
      zoom: 10,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    L.tileLayer(OSM_TILE_URL, {
      attribution: TILE_ATTRIBUTION,
      maxZoom: 18,
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    markersLayerRef.current = markersLayer;

    // Keep Leaflet tiles properly sized on mobile orientation / drawer resize
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && containerRef.current) {
      resizeObserver = new ResizeObserver(() => {
        map.invalidateSize({ animate: false });
      });
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      lastBoundsSignatureRef.current = "";
    };
  }, []);

  React.useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    if (points.length === 0) return;

    if (points.length > 1) {
      L.polyline(
        points.map((p) => [p.lat, p.lng] as [number, number]),
        {
          color: resolvedTheme === "dark" ? "#2dd4bf" : "#0f766e",
          weight: 2,
          opacity: 0.35,
          dashArray: "5 7",
        }
      ).addTo(layer);
    }

    for (const point of points) {
      const isSelected = point.id === selectedId;
      const marker = L.marker([point.lat, point.lng], {
        icon: createPinIcon(point, isSelected),
        zIndexOffset: isSelected ? 600 : 100,
      });

      marker.bindTooltip(
        `<div style="font-size:11px;line-height:1.35;"><strong>${escapeHtml(
          point.title
        )}</strong><br/><span style="opacity:0.8;">${escapeHtml(
          point.subtitle
        )}</span></div>`,
        { direction: "top", offset: [0, -16] }
      );

      marker.on("click", () => {
        onSelect(point.id);
      });

      marker.addTo(layer);
    }

    const boundsSig = points.map((p) => `${p.id}:${p.lat},${p.lng}`).join("|");
    if (boundsSig !== lastBoundsSignatureRef.current) {
      lastBoundsSignatureRef.current = boundsSig;
      if (points.length === 1) {
        map.setView([points[0].lat, points[0].lng], 12, { animate: false });
      } else {
        const bounds = L.latLngBounds(
          points.map((p) => [p.lat, p.lng] as [number, number])
        );
        map.fitBounds(bounds, {
          padding: [46, 46],
          maxZoom: 12,
          animate: false,
        });
      }
    }
  }, [points, selectedId, onSelect, resolvedTheme]);

  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId) return;
    const target = points.find((p) => p.id === selectedId);
    if (!target) return;
    if (!map.getBounds().pad(-0.15).contains([target.lat, target.lng])) {
      map.panTo([target.lat, target.lng], { animate: true, duration: 0.35 });
    }
  }, [selectedId, points]);

  return (
    <div
      ref={containerRef}
      className={`ch-leaflet-container relative z-0 w-full ${heightClassName}`}
    />
  );
}
