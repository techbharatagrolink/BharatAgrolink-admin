import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { assertPermission } from "@/lib/auth/session";
import { syncAisensy } from "@/lib/services/admin/crm-sheet";

/*
 * POST: AiSensy WhatsApp sync of the lead sheet. A route handler, not a server action: a browser tab runs its
 * server actions one at a time, so the sync (it calls AiSensy, seconds) held up the activity feed, a lead's
 * timeline and the customer profile that were asked for after it.
 */

const reply = (body, status = 200) => NextResponse.json(body, { status });

export async function POST(request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  let sameOrigin = false;
  try {
    sameOrigin = Boolean(origin && host && new URL(origin).host === host);
  } catch {
    sameOrigin = false;
  }
  if (!sameOrigin) return reply({ ok: false, message: "Invalid request origin." }, 403);

  const gate = await assertPermission("crm.leads", "add");
  if (!gate.ok) return reply({ ok: false, message: gate.message }, gate.user ? 403 : 401);

  const result = await syncAisensy(gate.user);
  if (result.ok && ((result.created || 0) > 0 || (result.updated || 0) > 0)) revalidatePath("/admin/crm/leads");
  return reply(result);
}
