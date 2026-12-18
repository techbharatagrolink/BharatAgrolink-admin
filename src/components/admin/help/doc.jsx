/**
 * Shared look of the Help pages (Help & Guide, User Manual), taken from the Bharat Agrolink Seller Agreement:
 * navy / gold on "paper", serif headings, gold number chips, navy-headed tables, deep-green links.
 * Light mode uses the agreement's palette; dark mode falls back to the panel's theme tokens.
 */

export const C = {
  navy: "bg-[#1F3B57]",
  deep: "bg-[#152A3E]",
  head: "text-[#1F3B57] dark:text-[#9DB8D6]",
  gold: "text-[#8A6D1D] dark:text-[#D9B46A]",
  line: "border-[#DDD8CC] dark:border-line",
  paper: "bg-[#FBFAF7] dark:bg-surface",
  panel: "bg-[#F3F0E7] dark:bg-surface-muted",
  card: "bg-white dark:bg-surface-muted",
  ink: "text-[#232323] dark:text-ink",
  soft: "text-[#5B5B5B] dark:text-ink-soft",
  serif: "[font-family:'Source_Serif_4',Georgia,'Times_New_Roman',serif]",
  // Links: one deep green (agri), different from the navy headings, so anything clickable stands out.
  link: "font-semibold text-[#0B7A4B] underline decoration-[#0B7A4B]/40 underline-offset-[3px] transition-colors hover:text-[#075C38] hover:decoration-current dark:text-[#5FD39B] dark:decoration-[#5FD39B]/50 dark:hover:text-[#8BE6B9]",
  navLink: "text-[#0B7A4B] hover:text-[#075C38] hover:underline underline-offset-2 dark:text-[#5FD39B] dark:hover:text-[#8BE6B9]",
};

/** Gold number chip, like the agreement's clause numbers. */
export function Num({ children, className = "" }) {
  return <span className={`shrink-0 rounded-[3px] bg-[#8A6D1D] px-2 py-[3px] font-sans text-[13px] font-bold text-white ${className}`}>{children}</span>;
}

/** "**bold**" in help text → <b>. */
export function Rich({ text }) {
  return String(text)
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, i) => (part.startsWith("**") ? <b key={i} className="font-semibold">{part.slice(2, -2)}</b> : part));
}

/** Navy-headed table. data-no-clean keeps the panel-wide table style from greying the header text. */
export function Sched({ head, widths = [], children }) {
  return (
    <div className="overflow-x-auto" data-no-stack data-no-clean>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={h || i} style={widths[i] ? { width: widths[i] } : undefined} className={`${C.navy} px-3 py-2.5 text-left text-[12.5px] font-semibold tracking-[.02em] text-white`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr>td]:border-b [&>tr>td]:border-[#DDD8CC] [&>tr>td]:px-3 [&>tr>td]:py-2.5 [&>tr>td]:align-top dark:[&>tr>td]:border-line [&>tr:nth-child(even)>td]:bg-[#F3F0E7] dark:[&>tr:nth-child(even)>td]:bg-surface-muted">
          {children}
        </tbody>
      </table>
    </div>
  );
}

/** Keys as <kbd> chips. */
export function Keys({ keys }) {
  return (
    <span className="flex flex-wrap gap-1">
      {keys.map((k) => (
        <kbd key={k} className={`rounded border bg-white px-1.5 py-0.5 font-mono text-xs dark:bg-surface ${C.line}`}>{k}</kbd>
      ))}
    </span>
  );
}

/** Navy identity strip + hero with the gold rule. */
export function DocHero({ eyebrow, title, sub, meta = [], strip }) {
  return (
    <>
      <div className={`${C.deep} flex flex-wrap items-center justify-between gap-1.5 px-6 py-3.5 text-[13px] tracking-[.02em] text-[#EDE8DA]`}>
        <span>
          <b className="font-semibold text-white">Bharat Agrolink</b> · Agrolink Manufacturing Private Limited
        </span>
        <span className="text-[#D9CBA0]">{strip}</span>
      </div>
      <header className={`${C.navy} border-b-[5px] border-[#8A6D1D] px-6 pt-14 pb-12 text-white`}>
        <div className="mx-auto max-w-[760px]">
          <p className="mb-2.5 text-[13px] font-semibold text-[#C7B888] uppercase">{eyebrow}</p>
          <h1 className={`mb-3.5 text-[clamp(30px,5vw,42px)] leading-[1.15] font-semibold ${C.serif}`}>{title}</h1>
          <p className="mb-5.5 max-w-[52ch] text-base text-[#D8DEE6]">{sub}</p>
          {meta.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-x-5.5 gap-y-1.5 border-t border-white/20 pt-4 text-[13px] text-[#B9C3CE]">
              {meta.map(([label, value]) => (
                <span key={label}>
                  <b className="font-semibold text-white">{label}</b> {value}
                </span>
              ))}
            </div>
          )}
        </div>
      </header>
    </>
  );
}

export function DocFooter({ children }) {
  return <footer className={`${C.deep} px-6 py-7 text-center text-[12.5px] text-[#B9C3CE]`}>{children}</footer>;
}
