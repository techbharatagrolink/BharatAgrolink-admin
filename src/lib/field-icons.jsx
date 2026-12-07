import {
  Ban,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  CircleDot,
  Download,
  Eye,
  FileText,
  Hash,
  IndianRupee,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  Pencil,
  Percent,
  Phone,
  Printer,
  RefreshCw,
  Send,
  Store,
  Tag,
  Trash2,
  Truck,
  User,
  UserPlus,
  XCircle,
} from "lucide-react";

/*
 * Coloured icons by meaning, so fields and actions read at a glance (same palette as the sidebar and tabs).
 * Works in server and client components (no hooks).
 */

const FIELD_RULES = [
  [/status|stage|state of/i, CircleDot, "text-violet-600"],
  [/amount|price|total|value|revenue|payable|paid|balance|mrp|cost|fee|gmv|refund|wallet|₹/i, IndianRupee, "text-emerald-600"],
  [/percent|rate|margin|commission|%/i, Percent, "text-emerald-600"],
  [/date|time|created|updated|placed|due|at$|since|expires|starts|ends|seen|activity/i, CalendarDays, "text-sky-600"],
  [/phone|mobile|whatsapp/i, Phone, "text-teal-600"],
  [/email|mail/i, Mail, "text-indigo-600"],
  [/address|city|state|pincode|pin code|location|destination|zone|area/i, MapPin, "text-rose-600"],
  [/courier|awb|shipment|tracking|delivery|dispatch|pickup/i, Truck, "text-sky-700"],
  [/seller|vendor|company|supplier|store/i, Store, "text-teal-700"],
  [/customer|buyer|user|name|owner|agent|author|staff|person|lead/i, User, "text-amber-600"],
  [/product|item|sku|variant|stock|qty|quantity|category|brand/i, Package, "text-orange-600"],
  [/order|invoice|id$|^id|number|code|reference/i, Hash, "text-slate-500"],
  [/note|remark|comment|description|message|reason/i, MessageSquare, "text-slate-500"],
  [/tag|type|kind|source|channel|section|placement/i, Tag, "text-indigo-500"],
];

/** { Icon, tone } for a field, from its label / key / column type; null when nothing fits. */
export function fieldIcon(label, key, type) {
  if (type === "currency") return { Icon: IndianRupee, tone: "text-emerald-600" };
  if (type === "status" || type === "badge") return { Icon: CircleDot, tone: "text-violet-600" };
  if (type === "date" || type === "datetime") return { Icon: CalendarDays, tone: "text-sky-600" };
  if (type === "mobile") return { Icon: Phone, tone: "text-teal-600" };
  if (type === "email") return { Icon: Mail, tone: "text-indigo-600" };
  const text = `${typeof label === "string" ? label : ""} ${key ?? ""}`;
  for (const [re, Icon, tone] of FIELD_RULES) if (re.test(text)) return { Icon, tone };
  return null;
}

/** A field label with its coloured icon. */
export function FieldLabel({ label, fieldKey, type, className = "" }) {
  const hit = fieldIcon(label, fieldKey, type);
  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 font-semibold ${className}`}>
      {hit ? <hit.Icon className={`size-3.5 shrink-0 ${hit.tone}`} strokeWidth={2.25} aria-hidden /> : null}
      <span className="min-w-0 truncate">{label}</span>
    </span>
  );
}

const ACTION_RULES = [
  [/delete|remove/i, Trash2, "text-danger-ink"],
  [/cancel|reject|suspend|block|disable|unpublish|deactivate/i, XCircle, "text-danger-ink"],
  [/approve|accept|activate|enable|reactivate|complete|done|mark .*paid/i, CheckCircle2, "text-emerald-600"],
  [/verify|kyc/i, BadgeCheck, "text-sky-600"],
  [/edit|update|change|rename/i, Pencil, "text-brand-600"],
  [/sync|refresh|retry|regenerate|recalculate/i, RefreshCw, "text-sky-600"],
  [/print|label/i, Printer, "text-slate-600"],
  [/download|export|invoice|manifest|document/i, Download, "text-indigo-600"],
  [/assign|add .*agent|set responsible|set sales/i, UserPlus, "text-amber-600"],
  [/publish|send|resend|schedule|notify/i, Send, "text-violet-600"],
  [/remark|note|comment|message/i, MessageSquare, "text-teal-600"],
  [/ban|blacklist/i, Ban, "text-danger-ink"],
  [/view|open|details|journey/i, Eye, "text-brand-600"],
  [/report|statement/i, FileText, "text-indigo-600"],
];

/** { Icon, tone } for an action button from its label; null when nothing fits. */
export function actionIcon(label) {
  const text = String(label ?? "");
  for (const [re, Icon, tone] of ACTION_RULES) if (re.test(text)) return { Icon, tone };
  return null;
}
