import { can } from "@/lib/auth/permissions";

/**
 * AI Sales Calls (/admin/crm/ai-agent): the AI Calling Agent's screen.
 *
 * Grant: the Menu Master row whose link is "/admin/crm/ai-agent" (no PHP page), ticked in Roles & Permissions.
 *   view    see the dashboard, leads, calls, recordings, transcripts, do-not-call list
 *   edit    also call a lead with AI, record consent, add to do-not-call, review calls,
 *           switch the emergency stop ON
 *   manage  super admin only: change calling settings, switch the emergency stop OFF,
 *           remove a number from do-not-call
 */
export const AI_AGENT_PERMISSION = "crm.aiAgent";
export const AI_AGENT_PATH = "/admin/crm/ai-agent";

export function aiAgentRights(user) {
  const manage = Boolean(user?.role?.superAdmin);
  return {
    view: manage || can(user, AI_AGENT_PERMISSION, "view"),
    edit: manage || can(user, AI_AGENT_PERMISSION, "edit"),
    manage,
  };
}

/** Why the agent did not place a call (eligibility.py codes). */
export const BLOCK_REASONS = {
  emergency_stop: "Emergency stop is on",
  outside_call_window: "Outside calling hours",
  do_not_call: "Number is on the do-not-call list",
  consent_revoked: "Customer withdrew consent",
  no_consent: "No consent recorded — record consent first",
  vapi_call_pending: "The old Vapi system is about to call this number",
  recent_vapi_call: "The old Vapi system called this number recently",
  call_already_active: "A call to this number is already running",
  max_attempts_reached: "Maximum attempts reached for this lead",
  retry_gap: "Too soon after the last attempt",
  too_many_active_calls: "Too many calls running right now",
  daily_budget_reached: "Today's calling budget is used up",
};

export const blockReason = (code) => BLOCK_REASONS[code] ?? String(code ?? "").replace(/_/g, " ");

export const CALL_STATUSES = [
  { value: "answered", label: "Answered" },
  { value: "completed", label: "Completed" },
  { value: "no_answer", label: "No answer" },
  { value: "busy", label: "Busy" },
  { value: "failed", label: "Failed" },
  { value: "opted_out", label: "Opted out" },
  { value: "blocked", label: "Blocked (not placed)" },
  { value: "queued", label: "Queued" },
  { value: "dialing", label: "Dialing" },
  { value: "ringing", label: "Ringing" },
  { value: "in_progress", label: "In progress" },
  { value: "cancelled", label: "Cancelled" },
];

const STATUS_TONE = {
  completed: "success",
  in_progress: "info",
  ringing: "info",
  dialing: "info",
  queued: "neutral",
  no_answer: "warning",
  busy: "warning",
  blocked: "neutral",
  failed: "danger",
  opted_out: "danger",
  cancelled: "neutral",
};
export const callStatusTone = (status) => STATUS_TONE[status] ?? "neutral";
export const callStatusLabel = (status) => CALL_STATUSES.find((s) => s.value === status)?.label ?? String(status ?? "").replace(/_/g, " ");

export const INTEREST_LEVELS = [
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
  { value: "none", label: "None" },
];
export const interestTone = (level) => ({ high: "success", medium: "info", low: "warning", none: "neutral" })[level] ?? "neutral";

export const CRM_STATUSES = ["New", "Contacted", "Interested", "Follow Up", "Not Interested", "Converted"];
export const PRIORITIES = ["Hot", "Warm", "Cold"];
export const FOLLOWUPS = [
  { value: "due", label: "Overdue" },
  { value: "today", label: "Today" },
  { value: "upcoming", label: "Upcoming" },
];

/** How consent was given (stored with the consent record). */
export const CONSENT_SOURCES = [
  { value: "verbal_on_call", label: "Said yes on a call with our staff" },
  { value: "whatsapp", label: "Said yes on WhatsApp" },
  { value: "written_form", label: "Signed / written form" },
  { value: "website", label: "Website or app form" },
  { value: "other", label: "Other (write the proof below)" },
];

export const LANGUAGES = { hi: "Hindi", en: "English", mr: "Marathi", gu: "Gujarati", pa: "Punjabi" };

/** Automatic quality checks on each transcript (agent/qa.py). */
export const QA_CHECKS = {
  ai_disclosure: "Said it is an AI and the call is recorded",
  no_price_quoted: "Did not quote a price",
  prices_from_tools: "Every price said came from a live lookup",
  opt_out_respected: "Stopped when the customer said no",
  short_replies: "Kept replies short",
  no_sensitive_data_request: "Did not ask for OTP / bank / Aadhaar",
  no_guarantees: "Made no guarantees",
  language_followed: "Spoke the customer's language",
  transcript: "Transcript",
};

export const REVIEW_SCORES = [
  { key: "naturalness", label: "Sounded natural" },
  { key: "script_adherence", label: "Followed the script" },
  { key: "language_handling", label: "Language handling" },
  { key: "objection_handling", label: "Objection handling" },
];

/** Offer ladder (agent/offers.py). */
export const OFFER_TYPES = [
  { value: "free_delivery", label: "Free delivery" },
  { value: "free_item", label: "Free item (say what in the text)" },
  { value: "percent", label: "Percent off" },
  { value: "flat", label: "Rupees off per unit" },
  { value: "bulk_percent", label: "Bulk percent off (with minimum quantity)" },
];

export function offerSummary(o) {
  const v = Number(o.value) || 0;
  switch (o.offer_type) {
    case "free_delivery":
      return "Free delivery";
    case "free_item":
      return "Free item";
    case "percent":
      return `${v}% off`;
    case "bulk_percent":
      return `${v}% off (bulk)`;
    case "flat":
      return `₹${v} off per unit`;
    default:
      return o.offer_type;
  }
}

/** Live lookups the agent makes during a call (agent/tools.py). */
export const TOOL_LABELS = {
  get_product_info: "Price & packs",
  check_stock: "Stock",
  check_pincode: "Delivery pincode",
  get_approved_offers: "Offer asked",
};
