"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { makeDivIcon } from "./mapIcons";

export interface OpsMarker {
  lat: number;
  lng: number;
  title: string;
  subtitle: string;
  kind: "farm" | "hub" | "order" | "rider";
}

export default function AdminOpsMap({
  markers,
  heightClass = "h-80",
}: {
  markers: OpsMarker[];
  heightClass?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const groupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current).setView([10.3157, 123.8854], 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    groupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      groupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = groupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const colorMap: Record<OpsMarker["kind"], { tag: string; bg: string }> = {
      farm: { tag: "Farm", bg: "#05A845" },
      hub: { tag: "Hub", bg: "#047430" },
      order: { tag: "Drop-off", bg: "#DC2626" },
      rider: { tag: "Rider", bg: "#F59E0B" },
    };

    const pts: [number, number][] = [];
    markers.forEach((m) => {
      pts.push([m.lat, m.lng]);
      const style = colorMap[m.kind];
      L.marker([m.lat, m.lng], {
        icon: makeDivIcon(style.tag, style.bg),
      })
        .bindPopup(`<b>${m.title}</b><br/>${m.subtitle}`)
        .addTo(group);
    });

    if (pts.length > 0) {
      map.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 13 });
    }
  }, [markers]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200`}
    />
  );
}
