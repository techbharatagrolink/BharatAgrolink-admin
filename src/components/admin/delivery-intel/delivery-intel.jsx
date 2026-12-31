"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, House, Search, LocateFixed, MapPin, Minus, Route, Store, Warehouse, X } from "lucide-react";
import { assessLocationAction, findCustomerAction, routePathAction } from "@/lib/actions/admin/delivery-intel";
import { parseLocation } from "@/lib/parse-location";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/form";
import { Notice } from "@/components/ui/page";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { cn } from "@/lib/utils";
import { HubMap } from "./hub-map";

const PIN_STATUS = {
  SERVICEABLE: ["success", "Serviceable"],
  NOT_SERVICEABLE: ["danger", "Not serviceable"],
  EMBARGO: ["danger", "Embargo (temporarily stopped)"],
  REVIEW: ["warning", "Needs checking"],
  UNKNOWN: ["warning", "Unknown"],
};
const CUSTOMER_FROM = {
  gps: "Exact place the customer shared on the website or app.",
  order: "Place from the latest order address (village or city, not the exact house).",
  lead: "Place from the CRM lead (village or city, not the exact house).",
};
const PURPOSES = [
  { value: "delivery", label: "Customer delivery", icon: House },
  { value: "pickup", label: "Seller pickup", icon: Store },
];
const PICKED = "Place picked on the map";
const HERE = "My current place";
const ROUGH_METRES = 150;
const COLORS = { place: "#dc2626", area: "#d97706", nearest: "#15803d", inCharge: "#7c3aed", hub: "#2563eb" };

const km = (hub) => (hub?.roadKm != null ? `${hub.roadKm} km by road` : hub?.straightKm != null ? `${hub.straightKm} km straight line` : null);
const mins = (m) => (m == null ? "—" : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`);

function Service({ label, value, goodWhen = true }) {
  const good = value === goodWhen;
  const Icon = value == null ? Minus : good ? Check : X;
  return (
    <div className="flex items-center gap-2 rounded-lg border border-line bg-surface-muted px-2.5 py-2">
      <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full", value == null ? "bg-neutral-bg text-neutral-ink" : good ? "bg-success-bg text-success-ink" : "bg-danger-bg text-danger-ink")}>
        <Icon className="size-3.5" aria-hidden />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block text-micro text-ink-muted">{label}</span>
        <span className="block text-sm font-semibold text-ink">{value == null ? "Unknown" : value ? "Yes" : "No"}</span>
      </span>
    </div>
  );
}

function Spot({ icon: Icon, color, className }) {
  return (
    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full text-white", className)} style={{ background: color }}>
      <Icon className="size-4.5" aria-hidden />
    </span>
  );
}

function HubLine({ label, name, hub, note, address, color = COLORS.hub }) {
  const distance = km(hub);
  return (
    <div className="flex gap-3 rounded-lg border border-line p-3">
      <Spot icon={Warehouse} color={color} />
      <div className="min-w-0 flex-1">
        <p className="text-micro font-medium text-ink-muted">{label}</p>
        <p className="font-semibold text-ink">{name}</p>
        {distance && <p className="text-sm font-medium text-ink-soft tabular">{distance}{hub.minutes != null && ` · ${mins(hub.minutes)}`}</p>}
        {address && <p className="mt-1 text-small text-ink-muted">{address}</p>}
        {note && <p className="mt-1 text-small text-ink-muted">{note}</p>}
      </div>
    </div>
  );
}

/** One end of the route in the bar above the map. */
function RouteEnd({ icon, color, label, name, detail }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <Spot icon={icon} color={color} />
      <div className="min-w-0">
        <p className="text-micro text-ink-muted">{label}</p>
        <p className="truncate font-semibold text-ink" title={name}>{name}</p>
        {detail && <p className="truncate text-small text-ink-muted" title={detail}>{detail}</p>}
      </div>
    </div>
  );
}

/** Runs a server call again once: a call can get lost while a new version goes live. */
const twice = (call) => call().catch(() => call());

const placeText = (place) => [place.area, place.district, place.state].filter(Boolean).join(", ") + (place.pin ? ` (PIN ${place.pin})` : "");

/** The location is nowhere near the PIN: one of them is wrong, so no hub is suggested until it is corrected. */
function WrongPlace({ data, onUsePin, onClearLocation }) {
  const { place, pin } = data;
  return (
    <Notice tone="danger" title="Location and PIN do not match">
      <p>
        PIN {pin.pin} is {pin.district ? `in ${pin.district}` : "somewhere else"}, but this location is {place ? `in ${placeText(place)}` : "more than 100 km away from it"}. Correct one of them, then press Check.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" onClick={onClearLocation}>Remove location</Button>
        {place?.pin && <Button size="sm" onClick={() => onUsePin(place.pin)}>Use PIN {place.pin}</Button>}
      </div>
    </Notice>
  );
}

function Result({ data, point, onUsePin, onCheckPin, onClearLocation }) {
  const { pin, nearestHub, hubInCharge, websiteHubsForPin, summary, problems } = data;
  const [tone, text] = PIN_STATUS[pin.status] ?? PIN_STATUS.UNKNOWN;
  const blocked = pin.status === "EMBARGO" || pin.status === "NOT_SERVICEABLE";
  const wrongPlace = data.pinMatch === "far";
  const others = wrongPlace ? [] : websiteHubsForPin.filter((h) => h.code !== hubInCharge?.hub?.code);
  return (
    <div className="space-y-4 border-t border-line pt-4">
      {!pin.pin && (
        <Notice tone="warning" title="PIN code not found">
          <p>The hubs near this location are shown. Type the PIN code to also see COD, prepaid, pickup and the hub in charge.</p>
          {nearestHub?.pin && (
            <div className="mt-2 space-y-1.5">
              <p>The nearest hub is in PIN {nearestHub.pin}. Use it only if the {data.purpose === "pickup" ? "seller" : "customer"} confirms the same PIN.</p>
              <Button size="sm" onClick={() => onCheckPin(nearestHub.pin)}>Check with PIN {nearestHub.pin}</Button>
            </div>
          )}
        </Notice>
      )}
      {pin.pin && <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-micro text-ink-muted">PIN code</p>
          <p className="text-section font-semibold text-ink tabular">{pin.pin}</p>
          {pin.district && <p className="text-sm text-ink-soft">{pin.district}</p>}
        </div>
        <Badge tone={tone} dot>{text}</Badge>
      </div>}
      {point && (
        <div className="flex gap-3 rounded-lg bg-surface-muted p-3">
          <MapPin className="mt-0.5 size-4.5 shrink-0" style={{ color: COLORS.place }} aria-hidden />
          <div className="min-w-0">
            <p className="text-micro font-medium text-ink-muted">{data.purpose === "pickup" ? "Seller location" : "Customer location"}</p>
            <p className="text-sm font-medium text-ink">{data.place ? data.place.address || placeText(data.place) : "Address not available"}</p>
          </div>
        </div>
      )}
      {data.pinArea && (
        <div className="flex gap-3 rounded-lg bg-surface-muted p-3">
          <MapPin className="mt-0.5 size-4.5 shrink-0" style={{ color: COLORS.area }} aria-hidden />
          <div className="min-w-0">
            <p className="text-micro font-medium text-ink-muted">Area of this PIN (approximate)</p>
            <p className="text-sm font-medium text-ink">{data.pinArea.offices.slice(0, 6).join(", ") || pin.district || pin.pin}</p>
          </div>
        </div>
      )}
      {pin.status === "REVIEW" && pin.remark && <p className="text-small text-ink-soft">Delhivery remark: {pin.remark}</p>}
      {blocked ? (
        <Notice tone="danger">Delhivery is not serving this PIN now. Use another courier.</Notice>
      ) : (
        pin.status !== "UNKNOWN" && (
          <div className="grid grid-cols-2 gap-2">
            <Service label="COD" value={pin.cod} />
            <Service label="Prepaid" value={pin.prepaid} />
            <Service label="Pickup" value={pin.pickup} />
            <Service label="Remote area" value={pin.remoteArea} goodWhen={false} />
          </div>
        )
      )}
      {wrongPlace && <WrongPlace data={data} onUsePin={onUsePin} onClearLocation={onClearLocation} />}
      {data.addressNotFound && (
        <Notice tone="warning">“{data.addressNotFound}” was not found near PIN {pin.pin}, so distances are from {data.pinArea ? "the middle of the PIN area" : "the PIN's own hub"}. Click the customer&apos;s place on the map for the exact distance.</Notice>
      )}
      {data.searched && (
        data.searched.leftOut ? (
          <Notice tone="warning">The map does not know “{data.searched.leftOut}”, so distances are from the area: {data.searched.found}. For the exact distance, click the {data.purpose === "pickup" ? "seller" : "customer"}&apos;s place on the map and press Check.</Notice>
        ) : (
          <Notice tone="info">Found for “{data.searched.text}”: {data.searched.found}. If the pin on the map is not exact, click the right place and press Check.</Notice>
        )
      )}
      {data.pinMatch === "different" && (
        <Notice tone="warning">This location is in {placeText(data.place)}, not in PIN {pin.pin}. Confirm the PIN with the {data.purpose === "pickup" ? "seller" : "customer"}.</Notice>
      )}
      <div className="space-y-2">
        {wrongPlace ? null : nearestHub ? (
          <HubLine
            label={data.nearestIsInCharge ? "Nearest hub · Hub in charge of this PIN" : "Nearest hub"}
            color={COLORS.nearest}
            address={nearestHub.address}
            name={nearestHub.name}
            hub={nearestHub}
            note={nearestHub.certain ? null : nearestHub.basis === "road" ? "Nearest of the hubs checked. Another hub could be nearer." : "Road distance is not available, so this is by straight line."}
          />
        ) : (
          summary.locationMissing && <p className="text-sm text-ink-muted">{data.pinArea ? "Distances are from the middle of the PIN area. For the exact distance" : "To see the distance"} to the {data.purpose === "pickup" ? "seller" : "customer"}, click their place on the map and press Check.</p>
        )}
        {hubInCharge && !(nearestHub && data.nearestIsInCharge) && (
          <HubLine
            address={hubInCharge.hub?.address}
            label="Hub in charge of this PIN"
            color={COLORS.inCharge}
            name={hubInCharge.name}
            hub={wrongPlace ? null : hubInCharge.hub}
            note={hubInCharge.hub ? null : "Delhivery does not give this hub's location."}
          />
        )}
        {others.map((h) => (
          <HubLine key={h.code} label="Also shown for this PIN on Delhivery's website" name={h.name} hub={h} />
        ))}
      </div>
      {problems.map((p) => (
        <Notice key={p.source} tone="warning">{p.message}</Notice>
      ))}
    </div>
  );
}

/** Operation > Delivery Intelligence: which Delhivery hubs are near an address, by road, and what Delhivery offers there. */
export function DeliveryIntel({ mapKey }) {
  const [pin, setPin] = useState("");
  const [pinFound, setPinFound] = useState(false); // the PIN came from the location, not from the person
  const [purpose, setPurpose] = useState("delivery");
  const [locationText, setLocationText] = useState("");
  const [located, setLocated] = useState(null); // { text, point }: the box shows a place's name, this keeps its position
  const [customerText, setCustomerText] = useState("");
  const [customer, setCustomer] = useState(null); // the customer found by lead ID or mobile number
  const [customerError, setCustomerError] = useState("");
  const [finding, setFinding] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState("");
  const [roughMetres, setRoughMetres] = useState(0); // set when the device only knows its place roughly
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [pickedHub, setPickedHub] = useState(null); // whose route is on the map; null = the first one
  const [route, setRoute] = useState(null);
  const latest = useRef(0);

  const { point, address, error: locationError } = useMemo(
    () => (located && located.text === locationText ? { point: located.point } : parseLocation(locationText)),
    [locationText, located],
  );

  // Any edit makes the shown answer out of date: drop it, and ignore a check that is still running.
  const edit = useCallback((change) => {
    latest.current += 1;
    setBusy(false);
    setResult(null);
    setPickedHub(null);
    setLocateError("");
    setRoughMetres(0);
    setCustomer(null);
    setCustomerError("");
    change();
  }, []);
  // A PIN found from the old location does not belong to the new one.
  const changeLocation = useCallback((text) => edit(() => {
    setLocationText(text);
    if (pinFound) setPin("");
    setPinFound(false);
  }), [edit, pinFound]);
  const changePin = (value) => edit(() => {
    setPin(value);
    setPinFound(false);
  });
  const pick = useCallback((p) => {
    changeLocation(PICKED);
    setLocated({ text: PICKED, point: p });
  }, [changeLocation]);

  async function runCheck(input) {
    const run = ++latest.current;
    setBusy(true);
    setResult(null);
    setPickedHub(null);
    let answer;
    try {
      answer = await twice(() => assessLocationAction(input));
    } catch {
      answer = { ok: false, message: "The delivery check could not be reached. Refresh the page and try again." };
    }
    if (latest.current !== run) return;
    if (answer.ok && !input.pin && answer.data.pin.pin) {
      setPin(answer.data.pin.pin);
      setPinFound(true);
    }
    // Show the place by its name, not as latitude and longitude.
    if (answer.ok && answer.data.point) {
      const text = answer.data.place ? answer.data.place.address || placeText(answer.data.place) : input.text || PICKED;
      setLocated({ text, point: answer.data.point });
      setLocationText(text);
    }
    setResult(answer);
    setBusy(false);
  }

  /** The person is standing there: the location gives the PIN too, so nothing has to be typed. */
  function useMyLocation() {
    if (!navigator.geolocation) return setLocateError("This browser can't share its location.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const here = { lat: Number(coords.latitude.toFixed(6)), lng: Number(coords.longitude.toFixed(6)) };
        setLocating(false);
        edit(() => {
          setPin("");
          setLocationText(HERE);
          setLocated({ text: HERE, point: here });
          if (coords.accuracy > ROUGH_METRES) setRoughMetres(coords.accuracy);
        });
        runCheck({ pin: "", purpose, point: here, text: HERE });
      },
      () => {
        setLocating(false);
        setLocateError("Location was not shared. Click on the map or type it instead.");
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  function check(e) {
    e.preventDefault();
    runCheck({ pin, purpose, point, address, text: locationText });
  }

  /** Fills the place from what we know about the customer, and checks it. */
  async function findCustomer(e) {
    e.preventDefault();
    const run = ++latest.current;
    setFinding(true);
    setCustomerError("");
    const answer = await twice(() => findCustomerAction(customerText)).catch(() => ({ ok: false, message: "The customer could not be looked up. Refresh the page and try again." }));
    setFinding(false);
    if (latest.current !== run) return;
    if (!answer.ok) return setCustomerError(answer.message);
    const { point: gps, address: known, pin: knownPin } = answer.data;
    const text = known || (gps ? "Customer's saved place" : "");
    edit(() => {
      setPurpose("delivery");
      setPin(knownPin ?? "");
      setPinFound(false);
      setLocationText(text);
      setLocated(gps ? { text, point: gps } : null);
      setCustomer(answer.data);
    });
    runCheck({ pin: knownPin ?? "", purpose: "delivery", point: gps, address: gps ? "" : known, text });
  }

  const data = result?.ok ? result.data : null;
  const hubs = useMemo(() => (data && data.pinMatch !== "far" ? data.hubs : []), [data]);
  const fromPinHub = data?.measuredFrom === "pin_hub";
  const area = data?.pinArea ?? null; // PIN only: the middle of the PIN's area, not the customer's place
  // PIN only: the hub(s) serving the PIN come first, as on delhivery.com, then the others around it.
  const serving = fromPinHub || area ? data.websiteHubsForPin : [];
  const isServing = (hub) => serving.some((h) => h.code === hub.code);
  const rows = [...serving, ...hubs.filter((h) => !isServing(h))];

  // The line on the map: from the picked hub (else the nearest) to the customer, or to the PIN's hub when only a PIN
  // is known; the other way round for a pickup. Same ends and direction as the distances in the list.
  const line = useMemo(() => {
    if (!data || data.pinMatch === "far") return null;
    const end = fromPinHub ? (data.hubInCharge?.hub ?? data.websiteHubsForPin[0]) : (point ?? area);
    const candidates = [...hubs, ...(fromPinHub ? [] : data.websiteHubsForPin)];
    const hub = candidates.find((h) => h.code === pickedHub) ?? (area ? data.hubInCharge?.hub : null) ?? hubs[0];
    if (!end || !hub) return null;
    const a = { lat: hub.lat, lng: hub.lng };
    const b = { lat: end.lat, lng: end.lng };
    const [from, to] = data.purpose === "pickup" ? [b, a] : [a, b];
    return { key: [hub.code, from.lat, from.lng, to.lat, to.lng].join(), code: hub.code, hub, from, to };
  }, [data, hubs, fromPinHub, area, point, pickedHub]);

  useEffect(() => {
    if (!line) return undefined;
    let stale = false;
    const { hub, from, to, key } = line;
    routePathAction({ from, to })
      .catch(() => null)
      .then((path) => {
        if (stale) return;
        const distance = hub.roadKm != null ? `${hub.roadKm} km · ${mins(hub.minutes)}` : `${hub.straightKm} km straight line`;
        setRoute({ key, label: distance, path: [[from.lng, from.lat], ...(path ?? []), [to.lng, to.lat]] }); // the road ends near a pin, not on it
      });
    return () => {
      stale = true;
    };
  }, [line]);
  const shownRoute = line && route?.key === line.key ? route : null;

  const showRoute = (code) => {
    setPickedHub(code);
    document.getElementById("delivery-intel-map")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const markers = useMemo(() => {
    const list = [];
    const inChargeCode = data?.hubInCharge?.hub?.code;
    const shown = [...hubs];
    for (const h of data?.websiteHubsForPin ?? []) if (!shown.some((x) => x.code === h.code)) shown.push(h);
    shown.forEach((h, i) => {
      const nearest = data.pinMatch !== "far" && h.code === data.nearestHub?.code;
      const inCharge = h.code === inChargeCode;
      list.push({
        id: h.code,
        lat: h.lat,
        lng: h.lng,
        text: h.rank,
        icon: h.rank == null ? "hub" : null,
        name: nearest || inCharge ? h.name : null,
        color: nearest ? COLORS.nearest : inCharge ? COLORS.inCharge : COLORS.hub,
        big: nearest || inCharge,
        label: data.pinMatch !== "far" && h.roadKm != null ? `${h.roadKm} km` : null,
        // With a location, start close enough to see its route; with a PIN only, show the area.
        fit: nearest || inCharge || !hubs.length || ((fromPinHub || area) && i < 5),
        title: h.name,
        detail: [data.pinMatch === "far" ? null : fromPinHub && km(h) ? `${km(h)} from ${data.pinHubName}` : area && km(h) ? `${km(h)} from the PIN area` : km(h), nearest && "Nearest hub", inCharge && "Hub in charge"].filter(Boolean).join(" · "),
      });
    });
    if (point) list.push({ id: "place", ...point, icon: purpose === "pickup" ? "store" : "home", color: COLORS.place, big: true, name: data?.place?.area || (purpose === "pickup" ? "Seller" : "Customer"), title: purpose === "pickup" ? "Seller pickup location" : "Customer location", detail: data?.place?.address || "" });
    else if (area) list.push({ id: "place", lat: area.lat, lng: area.lng, icon: "area", color: COLORS.area, big: true, name: `PIN ${data.pin.pin} area`, title: `PIN ${data.pin.pin} area (approximate)`, detail: area.offices.slice(0, 6).join(", ") });
    return list.sort((a, b) => Number(a.big) - Number(b.big) || (b.text ?? 0) - (a.text ?? 0)); // the important pins and the nearer hubs on top
  }, [data, hubs, fromPinHub, area, point, purpose]);

  // PIN only: keep the whole area in view until a hub is picked. Otherwise show the full route.
  const fitRoute = shownRoute && (pickedHub || !fromPinHub);
  const fitTo = fitRoute ? shownRoute.path.map(([lng, lat]) => ({ lat, lng })) : markers.filter((m) => m.fit !== false);

  const who = purpose === "pickup" ? "Seller" : "Customer";
  const spot = area ? {
    icon: MapPin,
    color: COLORS.area,
    label: "PIN area (approximate)",
    name: [`PIN ${data.pin.pin}`, data.pin.district].filter(Boolean).join(", "),
    detail: area.offices.slice(0, 6).join(", "),
  } : {
    icon: purpose === "pickup" ? Store : House,
    color: COLORS.place,
    label: `${who} location`,
    name: data?.place ? data.place.area || data.place.district : point ? locationText : "",
    detail: data?.place ? data.place.address || placeText(data.place) : null,
  };
  const nearestCode = data?.nearestHub?.code;
  const inChargeHub = data?.hubInCharge?.hub;
  const hubEnd = (hub) => {
    const [color, label] = hub.code === nearestCode ? [COLORS.nearest, "Nearest hub"] : hub.code === inChargeHub?.code ? [COLORS.inCharge, "Hub in charge"] : [COLORS.hub, "Delhivery hub"];
    return { icon: Warehouse, color, label, name: hub.name, detail: hub.address };
  };
  let ends = null;
  if (line) {
    ends = [hubEnd(line.hub), fromPinHub ? hubEnd(inChargeHub ?? serving[0]) : spot];
    if (purpose === "pickup") ends.reverse();
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Check a location" />
          <CardBody className="space-y-4">
            <form onSubmit={findCustomer} className="space-y-2">
              <Field label="Lead ID or mobile number" error={customerError || undefined}>
                {({ id }) => (
                  <div className="flex gap-2">
                    <Input id={id} value={customerText} onChange={(e) => { setCustomerText(e.target.value); setCustomerError(""); }} maxLength={40} autoComplete="off" required />
                    <Button type="submit" loading={finding}><Search className="size-4" aria-hidden /> Find</Button>
                  </div>
                )}
              </Field>
              {customer && (
                <div className="rounded-lg bg-surface-muted px-3 py-2 text-small text-ink-soft">
                  <p className="font-semibold text-ink">{customer.name || "Customer"}{customer.leadCode && <span className="font-normal text-ink-muted"> · {customer.leadCode}</span>}</p>
                  <p>{CUSTOMER_FROM[customer.from]}</p>
                </div>
              )}
            </form>
            <form onSubmit={check} className="space-y-3 border-t border-line pt-4">
              <fieldset>
                <legend className="mb-1.5 text-label font-medium text-ink-soft">Check for</legend>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-surface-muted p-1">
                  {PURPOSES.map(({ value, label, icon: Icon }) => (
                    <label key={value} className={cn("flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-2 text-center text-small leading-tight font-medium has-focus-visible:outline-2 has-focus-visible:outline-brand-600", purpose === value ? "bg-surface text-brand-700 shadow-sm" : "text-ink-muted hover:text-ink")}>
                      <input type="radio" name="purpose" value={value} checked={purpose === value} onChange={() => edit(() => setPurpose(value))} className="sr-only" />
                      <Icon className="size-4 shrink-0" aria-hidden />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <Field label="PIN code" required={!point && !address} hint={(point || address) && !pin ? "Leave empty to find it from the location." : pinFound ? (data?.place?.source === "osm" ? `Found from the location. Confirm it with the ${purpose === "pickup" ? "seller" : "customer"}.` : "Found from the location.") : undefined}>
                {({ id }) => (
                  <Input id={id} inputMode="numeric" value={pin} onChange={(e) => changePin(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit PIN" pattern="[1-9][0-9]{5}" title="6-digit PIN code" required={!point && !address} />
                )}
              </Field>
              <Field label={purpose === "pickup" ? "Seller location" : "Customer location"} error={locationError || locateError || undefined} hint="Type a village or area with its city, paste a Google Maps link, or click on the map.">
                {({ id }) => <Input id={id} value={locationText} onChange={(e) => changeLocation(e.target.value)} placeholder="Arera Colony, Bhopal" autoComplete="off" />}
              </Field>
              <div className="grid grid-cols-[auto_1fr] gap-2">
                <Button type="submit" variant="primary" loading={busy} disabled={Boolean(locationError)}>Check</Button>
                <Button onClick={useMyLocation} loading={locating}><LocateFixed className="size-4" aria-hidden /> I am at this place</Button>
              </div>
            </form>
            {roughMetres > 0 && (
              <Notice tone="warning">
                This device knows its location only to about {roughMetres >= 1000 ? `${Math.round(roughMetres / 1000)} km` : `${Math.round(roughMetres)} m`}. If the pin on the map is not right, click the correct place and press Check.
              </Notice>
            )}
            {result && !result.ok && <Notice tone="danger">{result.message}</Notice>}
            {data && <Result data={data} point={point} onUsePin={changePin} onCheckPin={(p) => { changePin(p); runCheck({ pin: p, purpose, point, text: locationText }); }} onClearLocation={() => changeLocation("")} />}
          </CardBody>
        </Card>
        <Card className="overflow-hidden">
          <div className="flex min-h-[76px] flex-col justify-center gap-3 border-b border-line px-4 py-3 sm:flex-row sm:items-center" aria-live="polite">
            {ends ? (
              <>
                <RouteEnd {...ends[0]} />
                <div className="flex shrink-0 items-center gap-2 text-ink-muted">
                  <span className="rounded-full bg-brand-50 px-3 py-1 text-sm font-semibold text-brand-700 tabular">
                    {line.hub.roadKm != null ? `${line.hub.roadKm} km · ${mins(line.hub.minutes)}` : `${line.hub.straightKm} km straight line`}
                  </span>
                  <ArrowRight className="size-4 rotate-90 sm:rotate-0" aria-hidden />
                </div>
                <RouteEnd {...ends[1]} />
              </>
            ) : point ? (
              <RouteEnd {...spot} />
            ) : (
              <p className="flex items-center gap-2 text-sm text-ink-muted"><MapPin className="size-4 shrink-0" aria-hidden /> Click the map to mark the {who.toLowerCase()}&apos;s place, or enter a PIN code.</p>
            )}
          </div>
            <HubMap
              mapKey={mapKey}
              markers={markers}
              route={shownRoute}
              fitTo={fitTo}
              fitKey={fitRoute ? shownRoute.key : pickedHub ? null : data?.checkedAt}
              onPick={pick}
              onMarker={(id) => id !== "place" && setPickedHub(id)}
            />
          <ul className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-4 py-2.5 text-small text-ink-soft">
            {[area ? [COLORS.area, "PIN area (approximate)"] : [COLORS.place, who], [COLORS.nearest, "Nearest hub"], [COLORS.inCharge, "Hub in charge"], [COLORS.hub, "Other hubs (click one to see its route)"]].map(([color, label]) => (
              <li key={label} className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: color }} aria-hidden />{label}</li>
            ))}
          </ul>
        </Card>
      </div>
      {rows.length > 0 && (
        <Card>
          <CardHeader
            title={fromPinHub || area ? `Delhivery hubs for PIN ${data.pin.pin} (${rows.length})` : `Nearby Delhivery hubs (${hubs.length})`}
            description={[
              area ? `${serving.length ? `${serving.map((h) => h.name).join(", ")} ${serving.length > 1 ? "serve" : "serves"} this PIN. ` : ""}Distances are from the middle of the PIN area, not from the exact address.` : fromPinHub ? `${serving.map((h) => h.name).join(", ")} ${serving.length > 1 ? "serve" : "serves"} this PIN. The others are nearby: their distance is from ${data.pinHubName}, not from the ${purpose === "pickup" ? "seller" : "customer"}.` : `Sorted by road distance, ${purpose === "pickup" ? "seller to hub" : "hub to customer"}.`,
              data.summary.routed < data.summary.found && `Road distance found for ${data.summary.routed} of ${data.summary.found} hubs.`,
            ].filter(Boolean).join(" ")}
          />
          <MiniTable
            columns={[
              { key: "rank", label: "#", render: (r) => r.rank ?? "—" },
              {
                key: "name",
                label: "Hub",
                render: (r) => (
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <span className="font-medium text-ink">{r.name}</span>
                    {isServing(r) && <Badge tone="success">Serves this PIN</Badge>}
                    {r.code === data.nearestHub?.code && <Badge tone="success">Nearest</Badge>}
                    {r.code === data.hubInCharge?.hub?.code && <Badge tone="brand">In charge</Badge>}
                  </span>
                ),
              },
              { key: "roadKm", label: "Road km", render: (r) => r.roadKm ?? (fromPinHub && isServing(r) ? "—" : "Not available") },
              {
                key: "route",
                label: "Route",
                export: false,
                render: (r) =>
                  fromPinHub && isServing(r) ? "—" : (
                    <Button size="sm" variant={line?.code === r.code ? "primary" : "secondary"} aria-pressed={line?.code === r.code} onClick={(e) => { e.stopPropagation(); showRoute(r.code); }}>
                      <Route className="size-3.5" aria-hidden /> {line?.code === r.code ? "On map" : "Show"}
                    </Button>
                  ),
              },
              { key: "minutes", label: "Time", render: (r) => mins(r.minutes) },
              { key: "straightKm", label: "Straight km", render: (r) => r.straightKm ?? "—" },
              { key: "pin", label: "Hub PIN" },
              { key: "code", label: "Code" },
              { key: "address", label: "Address" },
            ]}
            rows={rows.map((h) => ({ ...h, id: h.code }))}
          />
        </Card>
      )}
    </div>
  );
}
