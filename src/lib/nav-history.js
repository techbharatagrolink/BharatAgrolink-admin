/*
 * The admin page the person was on before the current one (in this browser tab), e.g. the sellers list before
 * "Add seller" opened in a pop-up. Updated by the admin shell on every navigation. Client-side only.
 */
let current = null;
let previous = null;

export function trackPath(path) {
  if (!path || path === current) return;
  previous = current;
  current = path;
}

export function previousPath() {
  return previous;
}
