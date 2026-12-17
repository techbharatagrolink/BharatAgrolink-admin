import { formatDateTime } from "@/lib/format";

/** The agent's database runs in IST and returns times without a zone: read them as IST, not the server's zone. */
export function asIst(value) {
  if (typeof value !== "string") return value;
  return /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(value) ? `${value.replace(" ", "T")}+05:30` : value;
}

export const when = (value) => (value ? formatDateTime(asIst(value)) : "—");

export function duration(seconds) {
  const s = Number(seconds);
  if (!Number.isFinite(s) || s <= 0) return "—";
  const m = Math.floor(s / 60);
  return m ? `${m}m ${String(Math.round(s % 60)).padStart(2, "0")}s` : `${Math.round(s)}s`;
}

/** Only https recordings play in the page (no mixed content, no other schemes). */
export const safeRecording = (url) => (typeof url === "string" && /^https:\/\/[^\s"'<>]+$/i.test(url) ? url : null);

export const yesNo = (v) => (v == null ? "—" : Number(v) || v === true ? "Yes" : "No");
