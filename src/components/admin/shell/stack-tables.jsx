"use client";

import { useEffect } from "react";

/*
 * Phones: every plain <table> in the admin content becomes a list of cards (see .ba-stack rules in
 * globals.css). This labels each body cell with its column heading (data-label) so the card can show
 * "Heading: value". Runs on load and whenever the page changes (client navigation, tabs, show more).
 * Skipped: tables without a heading row, tables that already have their own phone layout (class "hidden"),
 * and anything inside [data-no-stack] (wide matrices that must stay a grid).
 */

function headings(table) {
  const rows = table.tHead?.rows;
  if (!rows?.length) return null;
  const out = [];
  for (const th of rows[rows.length - 1].cells) {
    const text = (th.getAttribute("aria-label") || th.textContent || "").replace(/\s+/g, " ").trim();
    for (let i = 0; i < (th.colSpan || 1); i++) out.push(text);
  }
  return out;
}

function label(table) {
  if (table.closest("[data-no-stack]") || /(^|\s)hidden(\s|$)/.test(table.className)) return;
  const heads = headings(table);
  if (!heads) return;
  for (const body of table.tBodies) {
    for (const tr of body.rows) {
      let col = 0;
      for (const td of tr.cells) {
        const text = heads[col] ?? "";
        if (td.getAttribute("data-label") !== text) td.setAttribute("data-label", text);
        col += td.colSpan || 1;
      }
    }
  }
  if (!table.hasAttribute("data-stack")) table.setAttribute("data-stack", "");
}

export function StackTables({ rootId = "admin-main" }) {
  useEffect(() => {
    const root = document.getElementById(rootId);
    if (!root) return;
    let queued = false;
    const run = () => {
      queued = false;
      root.querySelectorAll("table").forEach(label);
    };
    run();
    const observer = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(run);
    });
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [rootId]);
  return null;
}
