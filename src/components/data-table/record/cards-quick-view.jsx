"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { preloadQuickView } from "./record-cache";

const QuickView = dynamic(() => import("./quick-view").then((m) => m.QuickView), { ssr: false });
/** Clicks on links, buttons, checkboxes or form fields inside a card keep their own behaviour. */
const interactive = (target) => Boolean(target?.closest?.("a, button, input, select, textarea, label, [role=button], [role=menuitem], [role=checkbox]"));

/*
 * The quick view for a screen's own phone cards (tables that draw cards below md instead of the grid): tapping
 * a card opens the same quick view as the table's rows. Wrap the card list and mark each card with
 * data-qv-index={index}. columns: the table's columns ({ key, label, render? }); rows: the same rows.
 * A cell is drawn by column.render(row, index), else row.cells[key] (pre-drawn cells), else row[key].
 */
/**
 * listId (no children): instead of wrapping the cards, listen for taps on the element marked
 * data-qv-list={listId} (cards inside it marked data-qv-index) — for screens whose card list stays as it is.
 */
/**
 * anchor ("li" | "div"): placed as the first child of the card list itself; it leaves a hidden marker element
 * and listens on its parent list — no ids, identical markup on the server and in the browser.
 */
export function CardsQuickView({ columns, rows, children, className, listId, anchor }) {
  const [index, setIndex] = useState(null);
  const anchorRef = useRef(null);
  const pick = (e, scope) => {
    const card = e.target.closest?.(scope);
    if (!card || interactive(e.target)) return;
    const i = Number(card.getAttribute("data-qv-index"));
    if (Number.isInteger(i) && rows[i]) setIndex(i);
  };
  useEffect(() => {
    const list = anchor ? anchorRef.current?.parentElement : null;
    if (!list) return undefined;
    const onClick = (e) => {
      const card = e.target.closest?.("[data-qv-index]");
      if (card && list.contains(card)) pick(e, "[data-qv-index]");
    };
    list.addEventListener("click", onClick);
    return () => list.removeEventListener("click", onClick);
  });
  useEffect(() => {
    if (!listId) return undefined;
    const onClick = (e) => pick(e, `[data-qv-list="${listId}"] [data-qv-index]`);
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  });

  // The quick view's code is fetched while the page is idle, so the first tap opens it at once.
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 1500));
    const cancel = window.cancelIdleCallback ?? clearTimeout;
    const handle = idle(preloadQuickView);
    return () => cancel(handle);
  }, []);

  const meta = columns.filter((c) => !/^select$/i.test(String(c.key))).map((c) => ({ key: c.key, label: typeof c.label === "string" ? c.label : String(c.key), render: c.render }));
  const cellOf = (c, i) => {
    const row = rows[i];
    if (typeof c.render === "function") return c.render(row, i);
    if (row?.cells && c.key in row.cells) return row.cells[c.key];
    const v = row?.[c.key];
    return v == null || v === "" ? "—" : typeof v === "object" ? null : String(v);
  };

  const view =
    index != null && rows[index] ? (
        <QuickView
          row={rows[index] ?? {}}
          columns={meta}
          keyKeys={meta.map((c) => c.key)}
          renderValue={(c) => cellOf(c, index)}
          position={`${index + 1} of ${rows.length}`}
          onPrev={index > 0 ? () => setIndex(index - 1) : undefined}
          onNext={index < rows.length - 1 ? () => setIndex(index + 1) : undefined}
          onClose={() => setIndex(null)}
        />
      ) : null;
  if (anchor) {
    const Marker = anchor;
    return (
      <>
        <Marker ref={anchorRef} hidden aria-hidden="true" />
        {view}
      </>
    );
  }
  if (listId) return view;
  return (
    <div className={className} onClick={(e) => pick(e, "[data-qv-index]")}>
      {children}
      {view}
    </div>
  );
}
