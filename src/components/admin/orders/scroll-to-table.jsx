"use client";

import { useEffect, useRef } from "react";

/**
 * Put right above a page's table: when the page opens (fresh load, refresh or arriving from another page)
 * it scrolls down so the table is at the top of the screen, below the sticky header. Filtering or paging
 * the table later does not scroll again, as this stays mounted. A #hash in the URL wins.
 */
export function ScrollToTable() {
  const ref = useRef(null);
  useEffect(() => {
    if (window.location.hash) return undefined;
    // One frame later, so Next's own scroll-to-top and the browser's scroll restore have run first.
    const frame = requestAnimationFrame(() => ref.current?.scrollIntoView({ block: "start" }));
    return () => cancelAnimationFrame(frame);
  }, []);
  return <div ref={ref} aria-hidden className="scroll-mt-20" />;
}
