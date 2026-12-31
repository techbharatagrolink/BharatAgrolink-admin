const inIndia = (lat, lng) => lat >= 6 && lat <= 38 && lng >= 68 && lng <= 98;

/**
 * Reads a location typed or pasted by staff: "23.2599, 77.4126" or a full Google Maps link.
 * Other text
 * is taken as an address to look up. Returns { point }, { address }, { error } or {} for an empty box. A place's own pin in a link (!3d..!4d..) wins over the
 * map centre (@lat,lng), which is only where the screen was looking.
 */
export function parseLocation(text) {
  let value = String(text ?? "").trim();
  if (!value) return {};
  if (/^https?:\/\/(maps\.app\.goo\.gl|goo\.gl)\//i.test(value)) {
    return { error: "Short map links can't be read. Open the link, then copy the full address from the browser." };
  }
  try {
    value = decodeURIComponent(value);
  } catch {
    /* not encoded */
  }
  const num = "(-?\\d{1,3}\\.\\d+)";
  const isLink = /^https?:/i.test(value);
  const patterns = isLink
    ? [`!3d${num}!4d${num}`, `[?&](?:q|query|ll|destination)=(?:loc:)?${num},\\s*\\+?${num}`, `/(?:search|place|dir)/${num},\\s*\\+?${num}`, `@${num},${num}`]
    : [`^\\(?${num}\\s*[, ]\\s*${num}\\)?$`];
  for (const pattern of patterns) {
    const m = value.match(new RegExp(pattern));
    if (!m) continue;
    const lat = Number(m[1]);
    const lng = Number(m[2]);
    if (inIndia(lat, lng)) return { point: { lat, lng } };
    if (inIndia(lng, lat)) return { error: "Latitude and longitude look swapped. Write latitude first, for example 23.2599, 77.4126." };
    return { error: "This location is outside India." };
  }
  if (!isLink && (value.match(/\p{L}/gu)?.length ?? 0) >= 3) return { address: value.slice(0, 200) };
  return { error: "Location not understood. Write an address, or latitude and longitude like 23.2599, 77.4126, paste a Google Maps link, or click on the map." };
}
