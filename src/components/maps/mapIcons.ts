"use client";

import L from "leaflet";

export function makeDivIcon(label: string, bg: string, border = "#ffffff") {
  const safeLabel = label.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const badgeHtml = safeLabel
    ? `<span style="margin-bottom:2px;padding:1px 6px;border-radius:9999px;background:#ffffff;color:${bg};border:1.5px solid ${bg};font-size:10px;font-weight:800;line-height:1.25;white-space:nowrap;box-shadow:0 2px 6px rgba(15,23,42,0.2);">${safeLabel}</span>`
    : "";

  return L.divIcon({
    className: "freshkart-map-pin",
    html: `<div style="position:relative;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;width:34px;height:60px;">${badgeHtml}<svg width="34" height="42" viewBox="0 0 34 42" style="display:block;overflow:visible;filter:drop-shadow(0 3px 6px rgba(15,23,42,0.34));"><path d="M17 2C9.268 2 3 8.268 3 16c0 9.625 14 23.5 14 23.5S31 25.625 31 16C31 8.268 24.732 2 17 2Z" fill="${bg}" stroke="${border}" stroke-width="2.2"/><circle cx="17" cy="15.5" r="5.2" fill="#ffffff"/></svg></div>`,
    iconSize: [34, 60],
    iconAnchor: [17, 58],
    popupAnchor: [0, -56],
  });
}
