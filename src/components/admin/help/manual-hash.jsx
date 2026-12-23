"use client";

import { useEffect } from "react";

/**
 * User Manual: when the address ends in #screen-… or #w-… (the "About this screen" button links here), opens the
 * folded Schedule A section holding that row, scrolls to it and highlights it for a moment.
 */
export function ManualHashOpener() {
  useEffect(() => {
    const go = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const target = id && document.getElementById(id);
      if (!target) return;
      const fold = target.closest("details");
      if (fold) fold.open = true;
      requestAnimationFrame(() => {
        target.scrollIntoView({ block: "center" });
        target.classList.add("manual-flash");
        setTimeout(() => target.classList.remove("manual-flash"), 2200);
      });
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, []);
  return null;
}
