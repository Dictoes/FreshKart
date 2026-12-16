import { Suspense, lazy, type ComponentProps } from "react";

const LazyLocationPickerMap = lazy(
  () => import("@/components/maps/LocationPickerMap")
);
const LazyLiveTrackingMap = lazy(
  () => import("@/components/maps/LiveTrackingMap")
);
const LazyAdminOpsMap = lazy(
  () => import("@/components/maps/AdminOpsMap")
);

export function DynamicLocationPickerMap(
  props: ComponentProps<typeof LazyLocationPickerMap>
) {
  return (
    <Suspense
      fallback={
        <div className="h-72 w-full rounded-2xl bg-slate-100 animate-pulse flex items-center justify-center text-xs text-slate-500">
          Loading interactive map...
        </div>
      }
    >
      <LazyLocationPickerMap {...props} />
    </Suspense>
  );
}

export function DynamicLiveTrackingMap(
  props: ComponentProps<typeof LazyLiveTrackingMap>
) {
  return (
    <Suspense
      fallback={
        <div className="h-72 w-full rounded-2xl bg-slate-100 animate-pulse flex items-center justify-center text-xs text-slate-500">
          Loading live delivery map...
        </div>
      }
    >
      <LazyLiveTrackingMap {...props} />
    </Suspense>
  );
}

export function DynamicAdminOpsMap(
  props: ComponentProps<typeof LazyAdminOpsMap>
) {
  return (
    <Suspense
      fallback={
        <div className="h-80 w-full rounded-2xl bg-slate-100 animate-pulse flex items-center justify-center text-xs text-slate-500">
          Loading live operations map...
        </div>
      }
    >
      <LazyAdminOpsMap {...props} />
    </Suspense>
  );
}
