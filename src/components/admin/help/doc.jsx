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

/** One content width for every block of the help pages, so hero, notes, columns and footer line up. */
export const WRAP = "mx-auto w-full max-w-[1120px] px-5 sm:px-8";

/** Navy identity strip + hero with the gold rule; `children` (e.g. the help search) sits under the subtitle. */
export function DocHero({ eyebrow, title, sub, meta = [], strip, children }) {
  return (
    <>
      <div className={`${C.deep} text-[12.5px] tracking-[.02em] text-[#EDE8DA]`}>
        <div className={`${WRAP} flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3`}>
          <span>
            <b className="font-semibold text-white">Bharat Agrolink</b>
            <span className="hidden sm:inline"> · Agrolink Manufacturing Private Limited</span>
          </span>
          <span className="text-[#D9CBA0]">{strip}</span>
        </div>
      </div>
      <header className={`${C.navy} relative overflow-hidden border-b-[5px] border-[#8A6D1D] text-white`}>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(900px_380px_at_100%_0%,rgba(217,180,106,0.24),transparent_70%),radial-gradient(700px_320px_at_0%_100%,rgba(95,211,155,0.12),transparent_70%)]"
        />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.09)_1px,transparent_1px)] [background-size:22px_22px]" />
        <div className={`${WRAP} relative pt-11 pb-10 sm:pt-16 sm:pb-14`}>
          <p className="mb-3 flex items-center gap-2.5 text-[12.5px] font-semibold tracking-[.08em] text-[#D9CBA0] uppercase">
            <span className="h-px w-8 bg-[#D9B46A]" aria-hidden />
            {eyebrow}
          </p>
          <h1 className={`mb-3 max-w-[22ch] text-[clamp(30px,5.2vw,48px)] leading-[1.1] font-semibold ${C.serif}`}>{title}</h1>
          <p className="max-w-[58ch] text-[15px] text-[#D8DEE6] sm:text-base">{sub}</p>
          {children && <div className="mt-7">{children}</div>}
          {meta.length > 0 && (
            <dl className="mt-8 flex flex-wrap gap-x-8 gap-y-3 border-t border-white/15 pt-5 text-[13px]">
              {meta.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[11px] font-semibold tracking-[.06em] text-[#B9C3CE] uppercase">{label}</dt>
                  <dd className="mt-0.5 font-semibold text-white">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </header>
    </>
  );
}

/** Section heading used across the help pages: gold eyebrow, serif title, optional intro. */
export function SectionHead({ id, eyebrow, title, intro, className = "" }) {
  return (
    <div id={id} className={`scroll-mt-24 ${className}`}>
      {eyebrow && <p className={`mb-1.5 text-[11.5px] font-semibold tracking-[.08em] uppercase ${C.gold}`}>{eyebrow}</p>}
      <h2 className={`text-[26px] leading-tight font-semibold sm:text-[28px] ${C.serif} ${C.head}`}>{title}</h2>
      {intro && <p className={`mt-1.5 max-w-[68ch] text-[15px] ${C.soft}`}>{intro}</p>}
    </div>
  );
}

export function DocFooter({ children }) {
  return (
    <footer className={`${C.deep} border-t-[3px] border-[#8A6D1D] text-[12.5px] text-[#B9C3CE]`}>
      <div className={`${WRAP} py-7 text-center`}>{children}</div>
    </footer>
  );
}
