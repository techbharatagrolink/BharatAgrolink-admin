import { useId, useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * useId() that can never cause a hydration mismatch. React's useId values depend on the shape of the whole tree
 * above the component; when anything up there renders differently in the browser than on the server, every id
 * below shifts and React reports "attributes didn't match" (label htmlFor, aria-controls…). This returns
 * `fallback` in the server HTML and during hydration (identical on both sides), and the real id right after.
 * Client-side navigations and dialogs opened later get the real id from their first render.
 */
export function useSafeId(fallback) {
  const id = useId();
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  return hydrated ? id : fallback;
}
