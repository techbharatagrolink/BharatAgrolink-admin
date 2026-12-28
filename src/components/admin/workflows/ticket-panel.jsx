"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, HelpCircle, Loader2, Lock, Paperclip, Pencil, SendHorizontal, Settings, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/form";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { formatPhpDate } from "@/lib/format";
import { deleteTicketMessageAction, editTicketMessageAction, ticketMessageAction, updateTicketAction } from "@/lib/actions/admin/workflows";

/* Ticket detail widgets, as PHP support/admin_ticket_details.php. */

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const PUSHER_SRC = "https://js.pusher.com/8.2/pusher.min.js";
const POLL_MS = 15000;

const MAX_MESSAGE = 4000;
const MAX_INPUT_PX = 160;

/*
 * Rich text pasted from ChatGPT, Word or a web page arrives as HTML; the chat stores plain text. Keep its
 * structure as text: paragraphs and headings on their own lines, list items as "• " / "1. " lines, line breaks.
 */
function htmlToChatText(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const BLOCK = new Set(["P", "DIV", "H1", "H2", "H3", "H4", "H5", "H6", "UL", "OL", "LI", "TABLE", "TR", "BLOCKQUOTE", "PRE", "HR", "SECTION", "ARTICLE"]);
  let out = "";
  const newline = (count = 1) => {
    // A list item's own <p> must not push its text off the "1. " / "• " marker line.
    if (/(^|\n)[ \t]*(•|\d+\.) $/.test(out)) return;
    const trimmed = out.replace(/[ \t]+$/, "");
    const have = trimmed.length - trimmed.replace(/\n+$/, "").length;
    out = trimmed + "\n".repeat(trimmed ? Math.max(0, count - have) : 0);
  };
  const walk = (node, depth) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const inPre = node.parentElement?.closest("pre");
      out += inPre ? node.textContent : node.textContent.replace(/\s+/g, " ");
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const tag = node.tagName;
    if (tag === "SCRIPT" || tag === "STYLE") return;
    if (tag === "BR") return newline();
    if (tag === "LI") {
      newline();
      const list = node.parentElement;
      const index = list?.tagName === "OL" ? [...list.children].filter((c) => c.tagName === "LI").indexOf(node) + Number(list.getAttribute("start") || 1) : 0;
      out += `${"  ".repeat(Math.max(0, depth - 1))}${index ? `${index}.` : "•"} `;
      node.childNodes.forEach((child) => walk(child, depth));
      return newline();
    }
    if (tag === "TD" || tag === "TH") {
      node.childNodes.forEach((child) => walk(child, depth));
      out += " | ";
      return;
    }
    const block = BLOCK.has(tag);
    if (block) newline(/^H\d$|^P$|^UL$|^OL$|^TABLE$|^BLOCKQUOTE$|^PRE$/.test(tag) && !node.closest("li") ? 2 : 1);
    node.childNodes.forEach((child) => walk(child, tag === "UL" || tag === "OL" ? depth + 1 : depth));
    if (block) newline(/^H\d$|^P$|^UL$|^OL$|^TABLE$|^BLOCKQUOTE$|^PRE$/.test(tag) && !node.closest("li") ? 2 : 1);
  };
  walk(doc.body, 0);
  return out
    .split("\n")
    .map((line) => line.replace(/ \| $/, "").replace(/[ \t]+$/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// A select shows its first option when the stored value is not one of them (as the PHP form did).
const pick = (value, options) => (options.includes(value) ? value : options[0]);

function ResolutionStatusNotice({ resolution, currentStatus }) {
  if (resolution?.confirmed) {
    return (
      <div className="mb-3 flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-xs text-emerald-900">
        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" aria-hidden />
        <div>
          <div className="font-semibold">Confirmed by user</div>
          <div className="text-emerald-800/90">
            Requester confirmed the query is resolved{resolution.confirmedAt ? ` (${formatPhpDate(resolution.confirmedAt, "d M, H:i")})` : ""}.
          </div>
        </div>
      </div>
    );
  }
  if (resolution?.pending) {
    return (
      <div className="mb-3 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs text-amber-900">
        <Clock className="mt-0.5 size-3.5 shrink-0 text-amber-600" aria-hidden />
        <div>
          <div className="font-semibold">Awaiting user confirmation</div>
          <div className="text-amber-800/90">A resolution button was sent. Status cannot be marked Resolved until the user clicks it.</div>
        </div>
      </div>
    );
  }
  if (resolution?.declined || resolution?.state === "declined") {
    return (
      <div className="mb-3 flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs text-rose-900">
        <HelpCircle className="mt-0.5 size-3.5 shrink-0 text-rose-600" aria-hidden />
        <div>
          <div className="font-semibold">User still needs help</div>
          <div className="text-rose-800/90">Reply in chat to send a new resolution confirmation button.</div>
        </div>
      </div>
    );
  }
  if (currentStatus === "Resolved") return null;
  return (
    <div className="mb-3 flex items-start gap-2 rounded-md border border-line bg-surface px-2.5 py-2 text-xs text-ink-muted">
      <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <div>Reply to the user to send a resolution confirmation button. Resolved stays locked until they confirm.</div>
    </div>
  );
}

/** The "Admin Controls" box: status + department, saved together. Resolved is locked until user confirms. */
export function TicketAdminControls({ id, status, department, statuses, departments, resolution }) {
  const router = useRouter();
  const { notify } = useToast();
  const canMarkResolved = Boolean(resolution?.confirmed) || status === "Resolved";
  const allStatuses = statuses.includes(status) ? statuses : [status, ...statuses];
  const [form, setForm] = useState({ status: pick(status, allStatuses), department: pick(department, departments) });
  const [busy, startBusy] = useTransition();

  const save = (event) => {
    event.preventDefault();
    if (form.status === "Resolved" && !canMarkResolved) {
      notify({ message: "This ticket cannot be marked as Resolved until the user confirms their query is resolved.", tone: "error" });
      return;
    }
    startBusy(async () => {
      const r = await updateTicketAction(id, form);
      notify({ message: r.message, tone: r.ok ? "success" : "error" });
      if (r.ok) router.refresh();
    });
  };

  return (
    <form onSubmit={save} className="mb-5 rounded-lg border border-line bg-surface-muted p-3 shadow-sm">
      <h2 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-brand-700">
        <Settings className="size-4" aria-hidden /> Admin Controls
      </h2>
      <ResolutionStatusNotice resolution={resolution} currentStatus={status} />
      <div className="space-y-2">
        <Field label="Status">
          {({ id: fid }) => (
            <Select id={fid} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {allStatuses.map((option) => {
                const locked = option === "Resolved" && !canMarkResolved;
                return (
                  <option key={option} value={option} disabled={locked}>
                    {locked ? "Resolved (awaiting user)" : option}
                  </option>
                );
              })}
            </Select>
          )}
        </Field>
        <Field label="Department">{({ id: fid }) => <Select id={fid} value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} options={departments} />}</Field>
      </div>
      <Button type="submit" size="sm" className="mt-3 w-full border-transparent bg-ink text-surface hover:bg-ink hover:opacity-90" loading={busy}>
        Update
      </Button>
    </form>
  );
}

let pusherScript = null;

/** Loads the Pusher browser client the PHP page used, once per page. */
function loadPusher() {
  if (window.Pusher) return Promise.resolve(window.Pusher);
  pusherScript ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = PUSHER_SRC;
    script.async = true;
    script.onload = () => (window.Pusher ? resolve(window.Pusher) : reject(new Error("Pusher did not load.")));
    script.onerror = () => {
      pusherScript = null;
      script.remove();
      reject(new Error("Pusher did not load."));
    };
    document.head.appendChild(script);
  });
  return pusherScript;
}

/**
 * Re-reads the ticket whenever a message is posted on its Pusher channel - by
 * this panel, the PHP admin, the website or the seller panel. Without Pusher
 * settings it polls instead, so replies still show up without a reload.
 */
function useLiveTicket(realtime) {
  const router = useRouter();
  const { key, cluster, channel, event } = realtime ?? {};
  useEffect(() => {
    if (!key || !channel) {
      const timer = setInterval(() => {
        if (document.visibilityState === "visible") router.refresh();
      }, POLL_MS);
      return () => clearInterval(timer);
    }
    let pusher = null;
    let cancelled = false;
    loadPusher()
      .then((Pusher) => {
        if (cancelled) return;
        pusher = new Pusher(key, { cluster });
        const ch = pusher.subscribe(channel);
        const refresh = () => router.refresh();
        ch.bind(event || "new-message", refresh);
        ch.bind("ticket-updated", refresh);
        ch.bind("message-updated", refresh);
        ch.bind("message-deleted", refresh);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      pusher?.disconnect();
    };
  }, [key, cluster, channel, event, router]);
}

/** Edit box for one message: starts from its text; Enter saves, Shift+Enter new line, Esc cancels. */
function MessageEditor({ message: m, bubble, onCancel, onSave, saving }) {
  const [draft, setDraft] = useState(m.message);
  const draftRef = useRef(null);
  useEffect(() => {
    const box = draftRef.current;
    if (!box) return;
    box.focus();
    box.setSelectionRange(box.value.length, box.value.length);
  }, []);
  useEffect(() => {
    const box = draftRef.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${Math.min(box.scrollHeight, 240)}px`;
  }, [draft]);
  const save = () => draft.trim() && onSave(m.id, draft);
  return (
    <li className={cn("relative mb-2 w-full max-w-[85%] rounded-lg px-3 py-2 text-[0.95rem] text-[#111b21] shadow-[0_1px_2px_rgba(0,0,0,0.1)]", bubble)}>
      <textarea
        ref={draftRef}
        value={draft}
        rows={1}
        maxLength={MAX_MESSAGE}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") return onCancel();
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            save();
          }
        }}
        aria-label="Edit message"
        className="block w-full resize-none rounded border border-[#008069]/40 bg-white/80 px-2 py-1 leading-snug outline-none focus:border-[#008069]"
      />
      <div className="mt-1.5 flex justify-end gap-2 text-xs">
        <button type="button" onClick={onCancel} disabled={saving} className="rounded px-2 py-1 text-[#54656f] hover:bg-black/5">
          Cancel
        </button>
        <button type="button" onClick={save} disabled={saving || !draft.trim()} className="flex items-center gap-1 rounded bg-[#008069] px-2.5 py-1 font-medium text-white hover:bg-[#006d5b] disabled:bg-[#ccc]">
          {saving && <Loader2 className="size-3 animate-spin" aria-hidden />} Save
        </button>
      </div>
    </li>
  );
}

const PROMPT_BADGE = {
  pending: { label: "Waiting for user response", className: "bg-amber-100 text-amber-800 border-amber-200" },
  confirmed: { label: "Confirmed resolved by user", className: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  declined: { label: "User still needs help", className: "bg-rose-100 text-rose-800 border-rose-200" },
  superseded: { label: "Replaced by newer reply", className: "bg-slate-100 text-slate-600 border-slate-200" },
};

/** Automated follow-up card sent after each public admin reply (requester sees clickable resolution buttons). */
function ResolutionPromptCard({ message: m, requesterName }) {
  const state = m.resolutionPrompt?.status || "pending";
  const badge = PROMPT_BADGE[state] ?? PROMPT_BADGE.pending;
  const options = m.resolutionPrompt?.options ?? [
    { id: "resolved", label: "Yes, my query is resolved" },
    { id: "not_resolved", label: "No, I still need help" },
  ];
  return (
    <li className="mx-auto my-3 w-full max-w-[420px] rounded-xl border border-[#008069]/30 bg-white/95 px-4 py-3 text-center text-[#111b21] shadow-sm">
      <div className="mb-1.5 flex flex-wrap items-center justify-center gap-2">
        <span className="text-[0.72rem] font-bold tracking-wide text-[#008069] uppercase">Resolution confirmation sent</span>
        <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[0.68rem] font-semibold", badge.className)}>{badge.label}</span>
      </div>
      <p className="text-[0.88rem] leading-snug text-[#111b21]">{m.message}</p>
      <div className="mt-2.5 flex flex-wrap justify-center gap-2">
        {options.map((opt) => {
          const isYes = opt.id === "resolved";
          const chosen = (isYes && state === "confirmed") || (!isYes && state === "declined");
          return (
            <span
              key={opt.id}
              aria-disabled="true"
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold",
                chosen
                  ? isYes
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-rose-600 bg-rose-600 text-white"
                  : isYes
                    ? "border-[#008069]/40 bg-[#e7f6f2] text-[#006d5b]"
                    : "border-slate-300 bg-slate-50 text-slate-700",
                state === "superseded" && "opacity-60",
              )}
            >
              {chosen && <CheckCircle2 className="size-3" aria-hidden />}
              {opt.label}
            </span>
          );
        })}
      </div>
      <div className="mt-2 text-[0.68rem] text-[#667781]">
        Shown to {requesterName || "the requester"} · {formatPhpDate(m.at, "d M Y H:i a")}
      </div>
    </li>
  );
}

/*
 * One chat bubble. An admin's own message (any admin's for a super admin) opens an Edit / Delete menu on click or
 * right click; Edit swaps the text for MessageEditor.
 */
function MessageBubble({ message: m, mine, manageable, menuOpen, onMenu, editing, onEdit, onCancelEdit, onSave, onDelete, saving }) {
  const bubble = m.internal ? "ml-auto border border-[#ffe69c] bg-[#fff5c4]" : mine ? "ml-auto rounded-tr-none bg-[#d9fdd3]" : "mr-auto rounded-tl-none bg-white";

  const openMenu = (event) => {
    if (!manageable || editing) return;
    if (event.target.closest("a, button, textarea")) return;
    if (event.type === "click" && window.getSelection()?.toString()) return; // selecting text to copy
    event.preventDefault();
    onMenu(menuOpen ? null : m.id);
  };

  if (editing) return <MessageEditor message={m} bubble={bubble} onCancel={onCancelEdit} onSave={onSave} saving={saving} />;


  return (
    <li
      onClick={openMenu}
      onContextMenu={openMenu}
      title={manageable ? "Click to edit or delete" : undefined}
      className={cn("relative mb-2 w-fit max-w-[85%] rounded-lg px-3 py-2 text-[0.95rem] leading-snug text-[#111b21] shadow-[0_1px_2px_rgba(0,0,0,0.1)]", bubble, manageable && "cursor-pointer")}
    >
      {menuOpen && (
        <div role="menu" className="absolute top-1 right-full z-30 mr-1.5 w-32 overflow-hidden rounded-md border border-[#dee2e6] bg-white py-1 text-sm shadow-lg">
          <button type="button" role="menuitem" onClick={() => onEdit(m.id)} className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#111b21] hover:bg-[#f0f2f5]">
            <Pencil className="size-3.5" aria-hidden /> Edit
          </button>
          <button type="button" role="menuitem" onClick={() => onDelete(m)} className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-red-600 hover:bg-red-50">
            <Trash2 className="size-3.5" aria-hidden /> Delete
          </button>
        </div>
      )}
      {m.internal && (
        <div className="mb-1 flex items-center gap-1 border-b border-[#ffc107] pb-1 text-xs font-bold text-[#cc9a06]">
          <Lock className="size-3" aria-hidden /> INTERNAL
        </div>
      )}
      {!mine && !m.internal && <span className="mb-0.5 block text-[0.8rem] font-bold text-[#e542a3]">{m.sender}</span>}
      <span className="wrap-break-word whitespace-pre-wrap">{m.message}</span>
      {m.attachmentUrl && (
        <div className="mt-2">
          <a href={m.attachmentUrl} target="_blank" rel="noopener noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.attachmentUrl} alt="Attachment" loading="lazy" className="mt-1 max-w-[200px] cursor-pointer rounded-md" />
          </a>
        </div>
      )}
      <span className="float-right mt-1.5 ml-2.5 text-[0.7rem] text-[#999]">{formatPhpDate(m.at, "d M Y H:i a")}</span>
    </li>
  );
}

/** The WhatsApp-style chat: header, messages, image attach with preview, internal-note switch, send. */
export function TicketChat({ id, subject, requesterName, messages, viewer, realtime, canReply, resolution }) {
  const router = useRouter();
  const { notify } = useToast();
  const [text, setText] = useState("");
  const [internal, setInternal] = useState(false);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [sent, setSent] = useState([]);
  const [busy, startBusy] = useTransition();
  const bodyRef = useRef(null);
  const fileRef = useRef(null);
  const [menuFor, setMenuFor] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [changing, startChange] = useTransition();
  // Edits / deletes / superseded prompts this tab made, shown until the refreshed page has them.
  const [changed, setChanged] = useState({});
  const [superseded, setSuperseded] = useState({});
  useLiveTicket(realtime);

  // Server rows win; a message this tab just sent shows until the refreshed page includes it.
  const known = new Set(messages.map((m) => String(m.id)));
  const shown = [...messages, ...sent.filter((m) => !known.has(String(m.id)))]
    .filter((m) => !changed[m.id]?.deleted)
    .map((m) => {
      let next = changed[m.id]?.message != null ? { ...m, message: changed[m.id].message } : m;
      if (superseded[next.id] && next.kind === "resolution_prompt" && next.resolutionPrompt?.status === "pending") {
        next = { ...next, resolutionPrompt: { ...next.resolutionPrompt, status: "superseded" } };
      }
      return next;
    });
  const isMine = (m) => m.senderType === "admin" && viewer?.id != null && String(m.senderId) === String(viewer.id);
  // Own messages, or any admin's for a super admin (never automated resolution prompts).
  const canManage = (m) => m.kind !== "resolution_prompt" && m.senderType === "admin" && (isMine(m) || Boolean(viewer?.superAdmin));

  useEffect(() => {
    if (menuFor == null) return;
    const close = (event) => !event.target.closest?.('[role="menu"]') && setMenuFor(null);
    const onKey = (event) => event.key === "Escape" && setMenuFor(null);
    const timer = setTimeout(() => document.addEventListener("click", close), 0);
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuFor]);

  const saveEdit = (messageId, draft) =>
    startChange(async () => {
      const r = await editTicketMessageAction(id, messageId, draft);
      if (!r?.ok) {
        notify({ message: r?.message || "Could not edit the message.", tone: "error" });
        return;
      }
      setChanged((c) => ({ ...c, [messageId]: { message: r.item?.message ?? draft.trim() } }));
      setEditingId(null);
      router.refresh();
    });

  const confirmDelete = () =>
    startChange(async () => {
      const target = deleting;
      const r = await deleteTicketMessageAction(id, target.id);
      if (!r?.ok) {
        notify({ message: r?.message || "Could not delete the message.", tone: "error" });
        return;
      }
      setChanged((c) => ({ ...c, [target.id]: { deleted: true } }));
      setDeleting(null);
      notify({ message: "Message deleted.", tone: "success" });
      router.refresh();
    });

  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [shown.length]);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const clearFile = () => {
    setFile(null);
    setPreview(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const chooseFile = (event) => {
    const chosen = event.target.files?.[0];
    if (!chosen) return;
    if (!chosen.type.startsWith("image/")) {
      notify({ message: "Please choose an image.", tone: "error" });
      event.target.value = "";
      return;
    }
    if (chosen.size > MAX_IMAGE_BYTES) {
      notify({ message: "The image must be 5 MB or smaller.", tone: "error" });
      event.target.value = "";
      return;
    }
    setFile(chosen);
    setPreview(URL.createObjectURL(chosen));
  };

  const inputRef = useRef(null);
  // The message box grows with its text (up to MAX_INPUT_PX, then scrolls), as in WhatsApp.
  useEffect(() => {
    const box = inputRef.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${Math.min(box.scrollHeight, MAX_INPUT_PX)}px`;
  }, [text]);

  // Enter sends; Shift+Enter is a new line (not while an IME is composing a word).
  const onMessageKeyDown = (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  };

  // Formatted text (ChatGPT, Word, web pages): keep its lines, lists and paragraphs. Markdown from ChatGPT's
  // copy button (plain text only) loses its **bold** / __bold__ markers and "#" heading marks, which the
  // chat would show as-is.
  const onMessagePaste = (event) => {
    const html = event.clipboardData?.getData("text/html");
    const plain = event.clipboardData?.getData("text/plain") ?? "";
    const markdown = !html && /\*\*[^*\n]+\*\*|__[^_\n]+__|^#{1,6} /m.test(plain);
    if (!html && !markdown) return;
    const pasted = html
      ? htmlToChatText(html)
      : plain.replace(/\*\*([^*\n]+)\*\*/g, "$1").replace(/__([^_\n]+)__/g, "$1").replace(/^#{1,6} +/gm, "").replace(/^[ \t]*[-*] +/gm, "• ");
    if (!pasted) return;
    event.preventDefault();
    const box = event.currentTarget;
    const start = box.selectionStart ?? text.length;
    const end = box.selectionEnd ?? text.length;
    const next = (text.slice(0, start) + pasted + text.slice(end)).slice(0, MAX_MESSAGE);
    setText(next);
    const caret = Math.min(start + pasted.length, next.length);
    requestAnimationFrame(() => box.setSelectionRange(caret, caret));
  };

  const send = (event) => {
    event.preventDefault();
    if (!text.trim() || busy) return;
    const formData = new FormData();
    formData.set("message", text);
    if (internal) formData.set("is_internal", "1");
    if (file) formData.set("image", file);
    startBusy(async () => {
      const r = await ticketMessageAction(id, formData);
      if (!r?.ok) {
        notify({ message: `Error: ${r?.message || "Failed to send message"}`, tone: "error" });
        return;
      }
      setText("");
      clearFile();
      if (Array.isArray(r.supersededPromptIds) && r.supersededPromptIds.length) {
        setSuperseded((prev) => {
          const next = { ...prev };
          for (const pid of r.supersededPromptIds) next[pid] = true;
          return next;
        });
      }
      const added = [r.item, r.promptItem].filter(Boolean);
      if (added.length) setSent((list) => [...list, ...added]);
      if (!internal) router.refresh();
    });
  };

  return (
    <section aria-label="Ticket chat" className="relative flex h-full min-h-0 flex-col overflow-hidden rounded-xl bg-[#efe7dd] shadow-[0_2px_10px_rgba(0,0,0,0.1)]" style={{ backgroundImage: "url('https://ik.imagekit.io/h7mvzndkk/seller.bharatagrolink.com/image.png?updatedAt=1763807199835')" }}>
      <div aria-hidden className="pointer-events-none absolute top-1/2 left-1/2 z-0 size-[300px] -translate-x-1/2 -translate-y-1/2 bg-contain bg-center bg-no-repeat opacity-30" style={{ backgroundImage: "url('https://ik.imagekit.io/h7mvzndkk/seller.bharatagrolink.com/whatsappbg.png')" }} />

      <header className="relative z-10 flex items-center gap-2 bg-[#008069] px-4 py-2.5 text-white">
        <div className="flex size-[35px] shrink-0 items-center justify-center rounded-full bg-white text-[0.8rem] font-bold text-[#008069]">#{id}</div>
        <div className="min-w-0 leading-tight">
          <div className="truncate font-bold">{subject}</div>
          <small className="text-xs opacity-90">{requesterName}</small>
        </div>
      </header>

      <ol ref={bodyRef} className="relative z-10 min-h-0 flex-1 overflow-y-auto p-5" aria-label="Messages" aria-live="polite">
        {shown.map((m) =>
          m.kind === "resolution_prompt" ? (
            <ResolutionPromptCard key={m.id} message={m} requesterName={requesterName} />
          ) : (
            <MessageBubble
              key={m.id}
              message={m}
              mine={isMine(m)}
              manageable={canReply && canManage(m)}
              menuOpen={menuFor === m.id}
              onMenu={setMenuFor}
              editing={editingId === m.id}
              onEdit={(messageId) => {
                setMenuFor(null);
                setEditingId(messageId);
              }}
              onCancelEdit={() => setEditingId(null)}
              onSave={saveEdit}
              onDelete={(msg) => {
                setMenuFor(null);
                setDeleting(msg);
              }}
              saving={changing}
            />
          ),
        )}
      </ol>

      {preview && (
        <div className="absolute inset-x-0 bottom-[70px] z-20 mx-3 rounded border border-[#dee2e6] bg-white p-2 text-[#111b21] shadow">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="Selected attachment" className="h-[50px] rounded" />
              <small className="font-bold">Image attached</small>
            </div>
            <button type="button" onClick={clearFile} className="rounded p-1 text-[#54656f] hover:bg-black/5" aria-label="Remove image">
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}

      {canReply && (
        <form onSubmit={send} className="relative z-10 flex items-end gap-2 bg-[#f0f2f5] p-2.5">
          <input ref={fileRef} type="file" name="image" accept="image/*" className="hidden" onChange={chooseFile} />
          <button type="button" onClick={() => fileRef.current?.click()} className="rounded-full p-1.5 text-[#54656f] hover:bg-black/5" aria-label="Attach image" title="Attach image">
            <Paperclip className="size-5" />
          </button>
          <div className="flex min-w-0 flex-1 items-center rounded-3xl bg-white px-4 py-2">
            <textarea
              ref={inputRef}
              name="message"
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onMessageKeyDown}
              onPaste={onMessagePaste}
              placeholder="Message... (Shift+Enter for a new line)"
              required
              maxLength={MAX_MESSAGE}
              autoComplete="off"
              aria-label="Message"
              className="block w-full resize-none border-none bg-transparent py-0.5 leading-snug text-[#111b21] outline-none placeholder:text-[#8696a0]"
            />
          </div>
          <label title="Internal Note" className="flex cursor-pointer items-center">
            <input type="checkbox" name="is_internal" checked={internal} onChange={(e) => setInternal(e.target.checked)} className="peer sr-only" />
            <span className="sr-only">Internal note</span>
            <span aria-hidden className="relative inline-flex h-5 w-9 items-center rounded-full bg-[#c9ced3] transition-colors peer-checked:bg-[#cc9a06] peer-focus-visible:ring-2 peer-focus-visible:ring-[#008069] peer-focus-visible:ring-offset-1 after:ml-0.5 after:size-4 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-4" />
          </label>
          <button type="submit" disabled={busy || !text.trim()} className="flex size-[45px] shrink-0 items-center justify-center rounded-full bg-[#008069] text-white shadow transition hover:bg-[#006d5b] disabled:cursor-not-allowed disabled:bg-[#ccc]" aria-label={internal ? "Add internal note" : "Send message and resolution prompt"} title={internal ? "Add internal note (hidden from user)" : resolution?.pending ? "Send reply & replace resolution confirmation prompt" : "Send reply & ask user to confirm resolution"}>
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <SendHorizontal className="size-5" aria-hidden />}
          </button>
        </form>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => !changing && setDeleting(null)}
        onConfirm={confirmDelete}
        loading={changing}
        title="Delete this message?"
        description={`"${String(deleting?.message ?? "").slice(0, 120)}${String(deleting?.message ?? "").length > 120 ? "…" : ""}" will be removed from the chat for the admin team and the ${requesterName ? requesterName : "requester"} too. This cannot be undone.`}
        confirmLabel="Delete"
      />
    </section>
  );
}
