/* Sales target figures: whole rupees stay whole (₹6,000); paise show only when there are any (₹20,416.67). */

const whole = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const paise = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function rupees(value) {
  if (value == null || value === "" || Number.isNaN(Number(value))) return "—";
  const n = Math.round(Number(value) * 100) / 100;
  return (Number.isInteger(n) ? whole : paise).format(n);
}

export function monthLabel(month) {
  if (!/^\d{4}-\d{2}$/.test(month ?? "")) return month ?? "";
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function dayLabel(date, { weekday = true } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) return date ?? "";
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-IN", { ...(weekday ? { weekday: "short" } : {}), day: "numeric", month: "short", timeZone: "UTC" });
}

export const TONE_BORDER = {
  success: "border-l-success-ink",
  warning: "border-l-warning-ink",
  danger: "border-l-danger-ink",
  neutral: "border-l-line-strong",
  brand: "border-l-brand-600",
};

export const STATUS_PROGRESS_TONE = { success: "brand", warning: "warning", danger: "danger", neutral: "brand" };
