import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface Waypoint {
  lat: number;
  lng: number;
}

interface CachedRoute {
  coordinates: [number, number][];
  distanceKm: number;
  durationMin: number;
  routed: true;
}

interface OsrmResponse {
  code?: string;
  routes?: Array<{
    distance?: number;
    duration?: number;
    geometry?: {
      coordinates?: [number, number][];
    };
  }>;
}

const routeCache = new Map<string, CachedRoute>();

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json",
    },
  });
}

function isValidWaypoints(input: unknown): input is Waypoint[] {
  if (!Array.isArray(input) || input.length < 2 || input.length > 15) {
    return false;
  }
  return input.every(
    (w) =>
      w !== null &&
      typeof w === "object" &&
      typeof (w as Waypoint).lat === "number" &&
      Number.isFinite((w as Waypoint).lat) &&
      (w as Waypoint).lat >= -90 &&
      (w as Waypoint).lat <= 90 &&
      typeof (w as Waypoint).lng === "number" &&
      Number.isFinite((w as Waypoint).lng) &&
      (w as Waypoint).lng >= -180 &&
      (w as Waypoint).lng <= 180
  );
}

async function queryOsrmHost(
  baseUrl: string,
  coordStr: string
): Promise<CachedRoute | null> {
  const res = await fetch(
    `${baseUrl}/${coordStr}?overview=full&geometries=geojson`,
    {
      signal: AbortSignal.timeout(5000),
      headers: { "User-Agent": "FreshKart-Cebu/1.0" },
    }
  );
  if (!res.ok) return null;

  const json = (await res.json()) as OsrmResponse;
  const route = json.routes?.[0];
  const rawCoords = route?.geometry?.coordinates;
  if (json.code !== "Ok" || !rawCoords || rawCoords.length < 2) {
    return null;
  }

  const coordinates: [number, number][] = rawCoords.map(([lng, lat]) => [
    lat,
    lng,
  ]);
  const distanceKm = Math.round(((route.distance ?? 0) / 1000) * 100) / 100;
  const durationMin = Math.max(1, Math.round((route.duration ?? 60) / 60));

  return {
    coordinates,
    distanceKm,
    durationMin,
    routed: true,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const body = await req.json().catch(() => null);
  const waypoints = body?.waypoints;

  if (!isValidWaypoints(waypoints)) {
    return jsonResponse({ error: "Invalid waypoints" }, 400);
  }

  const coordStr = waypoints
    .map((w) => `${w.lng.toFixed(5)},${w.lat.toFixed(5)}`)
    .join(";");

  const cached = routeCache.get(coordStr);
  if (cached) {
    return jsonResponse(cached, 200);
  }

  try {
    let routed = await queryOsrmHost(
      "https://router.project-osrm.org/route/v1/driving",
      coordStr
    ).catch(() => null);

    if (!routed) {
      routed = await queryOsrmHost(
        "https://routing.openstreetmap.de/routed-car/route/v1/driving",
        coordStr
      ).catch(() => null);
    }

    if (routed) {
      if (routeCache.size >= 200) {
        const oldestKey = routeCache.keys().next().value;
        if (oldestKey) routeCache.delete(oldestKey);
      }
      routeCache.set(coordStr, routed);
      return jsonResponse(routed, 200);
    }
  } catch {
    // Fall through to clean waypoint fallback
  }

  return jsonResponse({
    coordinates: waypoints.map((w) => [w.lat, w.lng] as [number, number]),
    distanceKm: null,
    durationMin: null,
    routed: false,
  });
});
