/*
 * The lead sheet filters the sales target panel follows, read the same way on the server (page.js) and in the
 * browser (the panel, while a filter change is on its way):
 *   from / to   -> the Order activity section's date range (else this month so far)
 *   assignedTo  -> the agent whose targets are shown (managers only; "Unassigned" is not an agent)
 */
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** get(key) -> the URL value ("" or undefined when absent). */
export function targetFiltersOf(get) {
  const one = (k) => {
    const v = get(k);
    return Array.isArray(v) ? v[0] : v;
  };
  const day = (v) => (typeof v === "string" && DAY.test(v) ? v : "");
  const assignedTo = one("assignedTo");
  return {
    from: day(one("from")),
    to: day(one("to")),
    agentName: typeof assignedTo === "string" && assignedTo.trim() && assignedTo !== "Unassigned" ? assignedTo.trim().slice(0, 150) : "",
  };
}

export const targetFilterKey = ({ from = "", to = "", agentName = "" } = {}) => `${from}_${to}_${agentName}`;
