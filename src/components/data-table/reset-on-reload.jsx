"use client";

import { Suspense } from "react";
import { useResetOnReload } from "./use-query-state";

function Reset({ keys }) {
  useResetOnReload("form", keys);
  return null;
}

/**
 * For pages with their own filter form (not the shared list filters): a page refresh clears these URL keys, so
 * filters applied before do not stick (the date and other page settings stay).
 */
export function ResetFiltersOnReload({ keys }) {
  return (
    <Suspense fallback={null}>
      <Reset keys={keys} />
    </Suspense>
  );
}
