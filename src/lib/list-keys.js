"use client";

import { useEffect } from "react";

/**
 * Keyboard helpers shared by every dropdown / suggestion list in the panel (global search, table search,
 * searchable selects, the sidebar menu search, status pickers, menus).
 */

/**
 * Keeps the option marked `data-active="true"` inside the scrolling `listRef` element in view when the
 * keyboard moves the highlight. Only that box scrolls (never the page). On the first option the list goes
 * back to the very top, so a group heading above it ("Pages", "Orders"…) shows again.
 */
export function useScrollActiveIntoView(listRef, active, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const list = listRef.current;
    const node = list?.querySelector('[data-active="true"]');
    if (!list || !node) return;
    if (active === 0) {
      list.scrollTop = 0;
      return;
    }
    const box = list.getBoundingClientRect();
    const row = node.getBoundingClientRect();
    const pad = 4;
    if (row.top < box.top + pad) list.scrollTop -= box.top + pad - row.top;
    else if (row.bottom > box.bottom - pad) list.scrollTop += row.bottom - (box.bottom - pad);
  }, [listRef, active, enabled]);
}

let lastPointer = { x: NaN, y: NaN };

/**
 * For an option's onMouseMove: true only when the pointer really moved. When the keyboard scrolls a list
 * under a still mouse, browsers fire mouse events on the row that slides under it; without this check
 * that row would grab the highlight back from the keyboard.
 */
export function pointerMoved(event) {
  const { clientX: x, clientY: y } = event;
  if (x === lastPointer.x && y === lastPointer.y) return false;
  lastPointer = { x, y };
  return true;
}

const ITEMS = '[role="option"],[role="menuitem"],[role="menuitemradio"],[role="menuitemcheckbox"],[role="checkbox"]';

/**
 * Arrow keys / Home / End for a menu or list whose items are real buttons or links: moves focus to the
 * next enabled item (focus also scrolls it into view), and Enter / Space then activate it natively.
 * Returns true when it handled the key.
 */
export function moveFocusInList(event, container) {
  if (!container || !["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return false;
  const items = [...container.querySelectorAll(ITEMS)]
    .map((el) => (el.matches("button,a,[tabindex]") ? el : el.querySelector("button,a,[tabindex]") || el))
    .filter((el) => !el.disabled && el.getAttribute("aria-disabled") !== "true" && el.offsetParent !== null);
  if (!items.length) return false;
  event.preventDefault();
  const at = items.findIndex((el) => el === document.activeElement || el.contains(document.activeElement));
  let next;
  if (event.key === "Home") next = 0;
  else if (event.key === "End") next = items.length - 1;
  else if (at === -1) next = event.key === "ArrowDown" ? 0 : items.length - 1;
  else next = (at + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
  items[next].focus();
  return true;
}

/**
 * Panel-wide: while focus is on an item of any open menu or list (role="menu" / role="listbox"), ↑ / ↓ /
 * Home / End move between its items and Enter / Space open the focused one. Lists that drive their own
 * keys (search boxes, selects) handle the event first and mark it handled, so they are left alone.
 */
export function useMenuArrowKeys() {
  useEffect(() => {
    const onKey = (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      if (!(target instanceof Element) || target.closest("input,textarea,select,[contenteditable='true']")) return;
      // AG Grid moves between cells with the arrows itself.
      if (target.closest(".ag-root-wrapper")) return;
      const menu = target.closest('[role="menu"],[role="listbox"]');
      if (menu) moveFocusInList(event, menu);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
}
