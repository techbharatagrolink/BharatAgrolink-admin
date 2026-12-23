import { navigation } from "@/lib/content/admin/navigation";
import { glossary, rules, screenGuide, workflows } from "@/lib/content/admin/user-manual";

/**
 * Everything the Help search can find, each pointing at its place in the User Manual:
 * task guides, every sidebar screen, business rules and glossary terms.
 */
export function buildHelpIndex() {
  const items = workflows.map((w) => ({ kind: "Guide", title: w.title, detail: w.who, href: `/admin/help/manual#${w.id}` }));
  for (const section of navigation) {
    for (const item of section.items) {
      for (const leaf of item.children ?? [item]) {
        if (!leaf.href) continue;
        const trail = [section.section || "Hiring", item.children ? item.label : null].filter(Boolean).join(" › ");
        items.push({ kind: "Screen", title: leaf.label, detail: trail, text: screenGuide[leaf.key] || "", href: `/admin/help/manual#screen-${leaf.key}` });
      }
    }
  }
  for (const [topic, rule] of rules) items.push({ kind: "Rule", title: topic, detail: rule, href: "/admin/help/manual#schedB" });
  for (const [term, meaning] of glossary) items.push({ kind: "Term", title: term, detail: meaning, href: "/admin/help/manual#schedC" });
  return items;
}
