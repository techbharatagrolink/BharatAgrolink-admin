"use client";

import { useEffect, useRef, useState } from "react";

const INDIA = { lat: 22.9, lng: 79.5 };
const SDK = "https://sdk.mappls.com/map/sdk/web?v=3.0&access_token=";
// The backup map: free, no key and no daily limit. The hashes make the browser refuse a changed file.
const BACKUP = "https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl";
const BACKUP_JS_HASH = "sha384-SYKAG6cglRMN0RVvhNeBY0r3FYKNOJtznwA0v7B5Vp9tr31xAHsZC0DqkQ/pZDmj";
const BACKUP_CSS_HASH = "sha384-MinO0mNliZ3vwppuPOUnGa+iq619pfMhLVUXfC4LHwSCvF9H+6P/KO4Q7qBOYV5V";
const BACKUP_STYLE = "https://tiles.openfreemap.org/styles/liberty";
const SLOW_MS = 15000;
const RETRY_MS = 60 * 60 * 1000;

const loads = {};

/** Adds a map script once per page visit and waits for it; a failed load can be tried again. */
function loadScript(name, attributes, isReady) {
  loads[name] ??= new Promise((resolve, reject) => {
    const fail = () => {
      delete loads[name];
      reject(new Error(`${name} did not load`));
    };
    const script = Object.assign(document.createElement("script"), { async: true, onerror: fail, ...attributes });
    script.onload = () => {
      const started = Date.now();
      const ready = () => (isReady() ? resolve() : Date.now() - started > SLOW_MS ? fail() : setTimeout(ready, 100));
      ready();
    };
    document.head.appendChild(script);
  });
  return loads[name];
}

/*
 * Both maps are the same kind inside (MapLibre), so only making the map and a marker differ. A marker's html is
 * put in a 34 x 48 px box whose bottom centre is the place: Mappls does that itself, the backup does it here.
 */
const ENGINES = {
  mappls: {
    load: (mapKey) => loadScript("mappls", { src: SDK + encodeURIComponent(mapKey) }, () => window.mappls?.Map),
    map: (box) => new window.mappls.Map(box.id, { center: INDIA, zoom: 4, zoomControl: true, location: false }),
    marker: (map, { lat, lng, html, popupHtml }) => new window.mappls.Marker({ map, position: { lat, lng }, html, fitbounds: false, ...(popupHtml && { popupHtml }) }),
  },
  backup: {
    load: () => {
      if (!document.querySelector("link[data-backup-map]")) {
        const link = Object.assign(document.createElement("link"), { rel: "stylesheet", href: `${BACKUP}.css`, integrity: BACKUP_CSS_HASH, crossOrigin: "anonymous" });
        link.dataset.backupMap = "";
        document.head.appendChild(link);
      }
      return loadScript("backup", { src: `${BACKUP}.js`, integrity: BACKUP_JS_HASH, crossOrigin: "anonymous" }, () => window.maplibregl?.Map);
    },
    map: (box) => {
      const map = new window.maplibregl.Map({ container: box, style: BACKUP_STYLE, center: INDIA, zoom: 4 });
      map.addControl(new window.maplibregl.FullscreenControl());
      map.addControl(new window.maplibregl.NavigationControl(), "bottom-right");
      return map;
    },
    marker: (map, { lat, lng, html, popupHtml }) => {
      const element = document.createElement("div");
      element.style.cssText = `width:34px;height:48px;${popupHtml ? "" : "pointer-events:none"}`;
      element.innerHTML = html; // built above from escaped text
      const marker = new window.maplibregl.Marker({ element, anchor: "bottom" }).setLngLat([lng, lat]);
      if (popupHtml) marker.setPopup(new window.maplibregl.Popup({ offset: 46, maxWidth: "260px" }).setHTML(popupHtml));
      return marker.addTo(map);
    },
  },
};

const escapeHtml = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const ICONS = {
  home: '<path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  area: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/>',
  hub: '<path d="M3 21V9l9-5 9 5v12M7 21v-9h10v9M7 16.5h10"/>',
  store: '<path d="M4 4h16l1.5 5a3 3 0 0 1-2.5 2.9V20H5v-8.1A3 3 0 0 1 2.5 9zM9 20v-5h6v5"/>',
};
const FONT = "system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";

/** A 1px box exactly on the place: the bottom centre of the marker's 34 x 48 px box (see ENGINES). */
const AT_PLACE = "position:relative;left:17px;top:48px;width:1px;height:1px";

/** A pin whose tip is on the place. The map is always light, so these colours do not follow the dark theme. */
const pinHtml = ({ id, text, icon, color, big, name, label }) => {
  const w = big ? 38 : 28;
  const h = Math.round(w * 1.25);
  const inside = ICONS[icon]
    ? `<svg x="9" y="8" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${ICONS[icon]}</svg>`
    : `<text x="16" y="19.5" text-anchor="middle" font-family="${FONT}" font-size="${String(text).length > 1 ? 11 : 13}" font-weight="700" fill="${color}">${escapeHtml(text)}</text>`;
  const chip = name || label
    ? `<span data-chip style="position:absolute;left:0;top:5px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;width:max-content;max-width:190px;padding:${name ? "3px 9px" : "1px 7px"};border-radius:8px;background:#fff;color:#1b2232;font:600 ${name ? 12 : 11}px/16px ${FONT};box-shadow:0 2px 6px rgba(15,23,42,.28)">${name ? `<span style="max-width:172px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(name)}</span>` : ""}${label ? `<span style="color:${name ? color : "#3a4458"};white-space:nowrap">${escapeHtml(label)}</span>` : ""}</span>`
    : "";
  return `<div data-pin="${escapeHtml(id)}" style="${AT_PLACE};cursor:pointer"><svg ${big ? "data-main-pin" : ""} style="position:absolute;left:${-w / 2}px;bottom:0;filter:drop-shadow(0 3px 4px rgba(15,23,42,.35))" width="${w}" height="${h}" viewBox="0 0 32 40"><path d="M16 39C16 39 30 25.5 30 15A14 14 0 0 0 2 15C2 25.5 16 39 16 39Z" fill="${color}" stroke="#fff" stroke-width="2"/><circle cx="16" cy="15" r="9.5" fill="#fff"/>${inside}</svg>${chip}</div>`;
};

const routeLabelHtml = (text) =>
  `<div style="${AT_PLACE};pointer-events:none"><span data-route-label style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:max-content;padding:4px 12px;border-radius:999px;background:#1b2232;color:#fff;font:600 12px/18px ${FONT};white-space:nowrap;border:2px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,.35)">${escapeHtml(text)}</span></div>`;

const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * Hides the labels that would cover a more important one; zooming in brings them back. On a short route the distance
 * label gives way to the main pins: the same km is under the hub.
 */
function declutter(box) {
  const rectsOf = (selector) => [...box.querySelectorAll(selector)].map((el) => [el, el.getBoundingClientRect()]);
  const taken = [];
  const place = ([el, rect], others) => {
    const covered = others.some((o) => overlaps(rect, o));
    el.style.visibility = covered ? "hidden" : "visible";
    if (!covered) taken.push(rect);
  };
  const mainPins = rectsOf("[data-main-pin]").map(([, rect]) => rect);
  for (const label of rectsOf("[data-route-label]")) place(label, mainPins);
  for (const chip of rectsOf("[data-chip]").reverse()) place(chip, taken); // the most important pins are drawn last
}

const ROUTE = "delivery-intel-route";
const CASING = "delivery-intel-route-casing";

/**
 * markers: [{ id, lat, lng, text or icon, color, big, name, label, title, detail }]. Clicking the map calls onPick({ lat, lng });
 * clicking a marker calls onMarker(id). route: { path: [[lng, lat], ...], label } is drawn as a dashed line.
 * Mappls draws the map; when it can't (daily limit, no key, not reachable), the backup does.
 * fitKey: the view moves to fitTo (points) only when this changes, so placing a pin does not jump the map.
 */
export function HubMap({ mapKey, ...props }) {
  const [mapplsFailed, setMapplsFailed] = useState(false);
  // The daily limit resets while the page may still be open: try Mappls again after a while.
  useEffect(() => {
    if (!mapplsFailed) return undefined;
    const timer = setTimeout(() => setMapplsFailed(false), RETRY_MS);
    return () => clearTimeout(timer);
  }, [mapplsFailed]);
  const engine = !mapKey || mapplsFailed ? "backup" : "mappls";
  return <MapView key={engine} engine={engine} mapKey={mapKey} onFail={() => setMapplsFailed(true)} {...props} />;
}

function MapView({ engine, mapKey, onFail, markers, route, fitTo, fitKey, onPick, onMarker }) {
  const boxRef = useRef(null);
  const mapRef = useRef(null);
  const drawnRef = useRef([]);
  const pickRef = useRef(onPick);
  const failRef = useRef(onFail);
  const pinClickAt = useRef(0);
  const [state, setState] = useState("loading");

  useEffect(() => {
    pickRef.current = onPick;
    failRef.current = onFail;
  }, [onPick, onFail]);

  useEffect(() => {
    let gone = false;
    let map = null;
    let slow = null;
    const fail = () => {
      if (gone) return;
      if (engine === "mappls") failRef.current();
      else if (!mapRef.current) setState("failed");
    };
    ENGINES[engine]
      .load(mapKey)
      .then(() => {
        if (gone || !boxRef.current) return;
        map = ENGINES[engine].map(boxRef.current);
        slow = setTimeout(fail, SLOW_MS);
        map.on("load", () => {
          clearTimeout(slow);
          if (gone) return;
          mapRef.current = map;
          setState("ready");
        });
        // The daily limit can end while the map is open: its pieces are then refused.
        map.on("error", (e) => {
          if (engine === "mappls" && [401, 403, 429].includes(e?.error?.status)) fail();
        });
        map.on("click", (e) => {
          // A click on a marker or its popup also reaches the map: that is not a new location.
          if (Date.now() - pinClickAt.current < 400) return;
          if (e?.lngLat) pickRef.current?.({ lat: Number(e.lngLat.lat.toFixed(6)), lng: Number(e.lngLat.lng.toFixed(6)) });
        });
      })
      .catch(fail);
    return () => {
      gone = true;
      clearTimeout(slow);
      mapRef.current = null;
      drawnRef.current = [];
      map?.remove?.();
    };
  }, [mapKey, engine]);

  useEffect(() => {
    const map = mapRef.current;
    if (state !== "ready" || !map) return undefined;
    for (const marker of drawnRef.current) marker.remove();
    drawnRef.current = markers.map(
      (m) =>
        ENGINES[engine].marker(map, {
          lat: m.lat,
          lng: m.lng,
          html: pinHtml(m),
          popupHtml: `<div style="font:13px/1.45 ${FONT};color:#1b2232;max-width:240px;padding:2px"><b>${escapeHtml(m.title)}</b><br>${escapeHtml(m.detail)}</div>`,
        }),
    );
    // The pins reach their new spots a moment after the map stops, so measure them after that.
    let timer = null;
    const tidy = () => {
      clearTimeout(timer);
      timer = setTimeout(() => boxRef.current && declutter(boxRef.current), 150);
    };
    tidy();
    map.on("moveend", tidy);
    map.on("idle", tidy);
    return () => {
      clearTimeout(timer);
      map.off("moveend", tidy);
      map.off("idle", tidy);
    };
  }, [markers, state, engine]);

  useEffect(() => {
    const map = mapRef.current;
    if (state !== "ready" || !map || !route) return undefined;
    map.addSource(ROUTE, { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: route.path } } });
    // A white edge under the dashes keeps the route readable over roads and names.
    map.addLayer({ id: CASING, type: "line", source: ROUTE, layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": "#ffffff", "line-width": 9, "line-opacity": 0.9 } });
    map.addLayer({ id: ROUTE, type: "line", source: ROUTE, layout: { "line-join": "round" }, paint: { "line-color": "#dc2626", "line-width": 4.5, "line-dasharray": [2, 1.2] } });
    const [lng, lat] = route.path.length > 2 ? route.path[Math.floor(route.path.length / 2)] : [(route.path[0][0] + route.path[1][0]) / 2, (route.path[0][1] + route.path[1][1]) / 2];
    const label = ENGINES[engine].marker(map, { lat, lng, html: routeLabelHtml(route.label) });
    return () => {
      label.remove();
      if (mapRef.current !== map) return; // the map itself is gone
      for (const id of [ROUTE, CASING]) if (map.getLayer(id)) map.removeLayer(id);
      if (map.getSource(ROUTE)) map.removeSource(ROUTE);
    };
  }, [route, state, engine]);

  const fitRef = useRef(fitTo);
  useEffect(() => {
    fitRef.current = fitTo;
  }, [fitTo]);
  useEffect(() => {
    const map = mapRef.current;
    const shown = fitRef.current;
    if (state !== "ready" || !map || !fitKey || !shown.length) return;
    const lats = shown.map((m) => m.lat);
    const lngs = shown.map((m) => m.lng);
    map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: { top: 70, bottom: 70, left: 90, right: 120 }, maxZoom: 14 });
  }, [fitKey, state]);

  return (
    <div className="relative h-[420px] overflow-hidden bg-surface-muted lg:h-[600px]"
      onClickCapture={(e) => {
        if (e.target.tagName === "CANVAS") return;
        pinClickAt.current = Date.now();
        const id = e.target.closest("[data-pin]")?.dataset.pin;
        if (id) onMarker?.(id);
      }}
    >
      <div id="delivery-intel-map" ref={boxRef} className="h-full w-full" />
      {state !== "ready" && (
        <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-ink-muted" role="status">
          {state === "loading" ? "Loading map…" : "The map could not load. You can still type a location; the list below works without the map."}
        </p>
      )}
    </div>
  );
}
