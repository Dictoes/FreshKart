"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { makeDivIcon } from "./mapIcons";

export interface ServiceZoneCircle {
  lat: number;
  lng: number;
  radiusKm: number;
  label: string;
}

interface LocationPickerMapProps {
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number) => void;
  serviceZone?: ServiceZoneCircle;
  pinColor?: string;
  pinLabel?: string;
  heightClass?: string;
}

export default function LocationPickerMap({
  lat,
  lng,
  onChange,
  serviceZone,
  pinColor = "#DC2626",
  pinLabel = "Drop-off",
  heightClass = "h-72",
}: LocationPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current).setView([lat, lng], 14);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    if (serviceZone) {
      L.circle([serviceZone.lat, serviceZone.lng], {
        radius: serviceZone.radiusKm * 1000,
        color: "#05A845",
        weight: 2,
        dashArray: "6 4",
        fillColor: "#05A845",
        fillOpacity: 0.08,
      }).addTo(map);

      L.marker([serviceZone.lat, serviceZone.lng], {
        icon: makeDivIcon("CIT-U", "#064E3B"),
        interactive: true,
      })
        .bindPopup(`<b>${serviceZone.label}</b><br/>${serviceZone.radiusKm} km buyer delivery zone`)
        .addTo(map);
    }

    const marker = L.marker([lat, lng], {
      draggable: true,
      icon: makeDivIcon(pinLabel, pinColor),
    }).addTo(map);

    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      onChangeRef.current(
        Math.round(pos.lat * 100000) / 100000,
        Math.round(pos.lng * 100000) / 100000
      );
    });

    map.on("click", (e: L.LeafletMouseEvent) => {
      marker.setLatLng(e.latlng);
      onChangeRef.current(
        Math.round(e.latlng.lat * 100000) / 100000,
        Math.round(e.latlng.lng * 100000) / 100000
      );
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (markerRef.current && mapRef.current) {
      markerRef.current.setLatLng([lat, lng]);
      mapRef.current.panTo([lat, lng]);
    }
  }, [lat, lng]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200`}
    />
  );
}
