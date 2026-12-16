"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { fetchRoadRoute } from "@/lib/supabase/api";
import { makeDivIcon } from "./mapIcons";

export interface TrackingPoint {
  lat: number;
  lng: number;
  label: string;
}

interface LiveTrackingMapProps {
  origin: TrackingPoint;
  stops: TrackingPoint[];
  rider?: TrackingPoint | null;
  heightClass?: string;
}

export default function LiveTrackingMap({
  origin,
  stops,
  rider,
  heightClass = "h-72",
}: LiveTrackingMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const [routeMeta, setRouteMeta] = useState<{
    distanceKm: number;
    durationMin: number;
  } | null>(null);

  const waypointsKey = useMemo(
    () =>
      [origin, ...stops]
        .map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`)
        .join("|"),
    [origin, stops]
  );

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current).setView([origin.lat, origin.lng], 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const routeGroup = L.layerGroup().addTo(map);
    const markerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    routeLayerRef.current = routeGroup;
    markerLayerRef.current = markerGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      routeLayerRef.current = null;
      markerLayerRef.current = null;
    };
  }, []);

  // Render markers immediately when origin, stops, or rider coordinates change
  useEffect(() => {
    const map = mapRef.current;
    const markerGroup = markerLayerRef.current;
    if (!map || !markerGroup) return;

    markerGroup.clearLayers();

    const coords: [number, number][] = [[origin.lat, origin.lng]];
    L.marker([origin.lat, origin.lng], {
      icon: makeDivIcon("Farm Hub", "#05A845"),
    })
      .bindPopup(`<b>Pickup:</b> ${origin.label}`)
      .addTo(markerGroup);

    stops.forEach((stop, idx) => {
      coords.push([stop.lat, stop.lng]);
      L.marker([stop.lat, stop.lng], {
        icon: makeDivIcon(`Drop ${idx + 1}`, "#DC2626"),
      })
        .bindPopup(`<b>Drop ${idx + 1}:</b> ${stop.label}`)
        .addTo(markerGroup);
    });

    if (rider) {
      coords.push([rider.lat, rider.lng]);
      L.marker([rider.lat, rider.lng], {
        icon: makeDivIcon("Rider", "#F59E0B"),
      })
        .bindPopup(`<b>Rider:</b> ${rider.label}`)
        .addTo(markerGroup);
    }

    if (coords.length > 0 && stops.length === 0) {
      const bounds = L.latLngBounds(coords);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
    }
  }, [origin, stops, rider]);

  // Fetch street-by-street OSRM road route and draw Grab-style layered polyline
  useEffect(() => {
    const map = mapRef.current;
    const routeGroup = routeLayerRef.current;
    if (!map || !routeGroup) return;

    const waypoints = [origin, ...stops].map((p) => ({ lat: p.lat, lng: p.lng }));
    if (waypoints.length < 2) {
      routeGroup.clearLayers();
      return;
    }

    const controller = new AbortController();

    async function loadRoadRoute() {
      try {
        const data = await fetchRoadRoute(waypoints, controller.signal);
        if (controller.signal.aborted || !mapRef.current || !routeLayerRef.current) {
          return;
        }

        const latLngs =
          data.coordinates?.length >= 2
            ? data.coordinates
            : waypoints.map((w) => [w.lat, w.lng] as [number, number]);

        routeLayerRef.current.clearLayers();

        // Outer road casing for crisp Grab-style street contrast
        L.polyline(latLngs, {
          color: "#064E3B",
          weight: 7,
          opacity: 0.22,
          lineJoin: "round",
          lineCap: "round",
        }).addTo(routeLayerRef.current);

        // Main green street path (dashed only if both OSRM hosts fail)
        L.polyline(latLngs, {
          color: "#05A845",
          weight: 4.5,
          opacity: 0.95,
          lineJoin: "round",
          lineCap: "round",
          dashArray: data.routed ? undefined : "6 6",
        }).addTo(routeLayerRef.current);

        const allBoundsPts: [number, number][] = [
          ...latLngs,
          ...waypoints.map((w) => [w.lat, w.lng] as [number, number]),
        ];
        if (rider) {
          allBoundsPts.push([rider.lat, rider.lng]);
        }

        mapRef.current.fitBounds(L.latLngBounds(allBoundsPts), {
          padding: [36, 36],
          maxZoom: 15,
        });

        if (data.routed && data.distanceKm != null && data.durationMin != null) {
          setRouteMeta({
            distanceKm: data.distanceKm,
            durationMin: data.durationMin,
          });
        } else {
          setRouteMeta(null);
        }
      } catch {
        // Ignore aborted or transient fetch failures
      }
    }

    loadRoadRoute();

    return () => {
      controller.abort();
    };
  }, [waypointsKey]);

  return (
    <div className="relative">
      <div
        ref={containerRef}
        className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200`}
      />
      {stops.length > 0 && routeMeta ? (
        <div className="pointer-events-none absolute bottom-3 left-3 z-[400] px-3 py-1 rounded-full bg-white/95 backdrop-blur-sm border border-slate-200 shadow-sm text-[11px] font-bold text-slate-800">
          {routeMeta.distanceKm.toFixed(1)} km • ~{routeMeta.durationMin} min road route
        </div>
      ) : null}
    </div>
  );
}
