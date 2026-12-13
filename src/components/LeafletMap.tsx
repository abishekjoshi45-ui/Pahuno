import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  priceLabel?: string;
  slug?: string;
}

interface LeafletMapProps {
  markers: MapMarker[];
  center?: [number, number];
  zoom?: number;
  heightClass?: string;
  onSelectMarker?: (marker: MapMarker) => void;
}

export const LeafletMap: React.FC<LeafletMapProps> = ({
  markers,
  center = [27.7172, 85.324],
  zoom = 11,
  heightClass = 'h-96',
  onSelectMarker,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const first = markers[0];
    const initialCenter: [number, number] = first ? [first.lat, first.lng] : center;
    const map = L.map(containerRef.current, { scrollWheelZoom: false }).setView(initialCenter, zoom);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    markers.forEach((m) => {
      const icon = L.divIcon({
        className: 'pahuno-map-pin',
        html: `<div style="background:#123D32;color:#FAF7F0;padding:4px 10px;border-radius:8px;font-size:11px;font-weight:600;white-space:nowrap;border:1.5px solid #D4B477;box-shadow:0 3px 10px rgba(0,0,0,0.18);">${
          m.priceLabel || m.title.slice(0, 18)
        }</div>`,
        iconSize: [110, 28],
        iconAnchor: [55, 14],
      });
      const marker = L.marker([m.lat, m.lng], { icon }).addTo(map);
      marker.bindPopup(
        `<div style="font-family:Manrope,sans-serif;min-width:160px;">
          <strong style="color:#123D32;font-size:13px;">${m.title.replace(/</g, '&lt;')}</strong>
          ${m.subtitle ? `<div style="color:#525252;font-size:11px;margin-top:2px;">${m.subtitle.replace(/</g, '&lt;')}</div>` : ''}
          ${m.priceLabel ? `<div style="color:#123D32;font-weight:600;font-size:12px;margin-top:4px;">${m.priceLabel.replace(/</g, '&lt;')}</div>` : ''}
        </div>`,
      );
      if (onSelectMarker) {
        marker.on('click', () => onSelectMarker(m));
      }
    });

    if (markers.length > 1) {
      const bounds = L.latLngBounds(markers.map((m) => [m.lat, m.lng] as [number, number]));
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
    }

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [markers, center, zoom, onSelectMarker]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} rounded-xl overflow-hidden border border-[#E7E3DB] dark:border-neutral-800 z-0`}
    />
  );
};
