/**
 * Re-takes the User Manual screenshots (public/manual/*.png) from a running admin panel.
 *
 *   node scripts/manual-screenshots.mjs [baseUrl] [only,names]
 *
 * baseUrl defaults to http://localhost:3000. The first run opens a browser window on the login page: sign in
 * there and the script carries on by itself. The sign-in is held in memory for that run only and never saved.
 * Table cells, grid cells, record values and anything marked data-pii (the signed-in user's name, the
 * customer card on an order) are blurred, so no personal data ends up in the manual.
 * Uses the installed Microsoft Edge (set MANUAL_BROWSER=chrome for Chrome).
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const BASE = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const ONLY = process.argv[3] ? new Set(process.argv[3].split(",")) : null;
const OUT = path.join(process.cwd(), "public", "manual");
const channel = process.env.MANUAL_BROWSER === "chrome" ? "chrome" : "msedge";

const PRIVACY_CSS = `
  [data-pii], #admin-main tbody td, #admin-main .ag-cell, #admin-main dd,
  #admin-main a[href^="tel:"], #admin-main a[href^="mailto:"] { filter: blur(9px) !important; }
  #admin-main thead th, #admin-main .ag-header-cell { filter: none !important; }
  nextjs-portal, [data-nextjs-toast], [data-sonner-toaster], [role="status"][aria-live] { display: none !important; }
`;

/**
 * Opens a browser window on the login page and waits for you to sign in. The session is kept in memory for
 * this run only: nothing (no password, cookie or token) is written to disk, so every run asks you to sign in.
 */
async function login() {
  console.log("A browser window is open on the admin login page. Sign in there; the screenshots start right after.");
  const headed = await chromium.launch({ channel, headless: false });
  try {
    const context = await headed.newContext({ viewport: { width: 1280, height: 860 } });
    const page = await context.newPage();
    await page.goto(`${BASE}/admin/login`, { timeout: 120_000 });
    await page.waitForURL((url) => url.pathname.startsWith("/admin") && !url.pathname.startsWith("/admin/login"), { timeout: 15 * 60_000 });
    return await context.storageState();
  } finally {
    await headed.close();
  }
}

async function settle(page) {
  await page.waitForLoadState("networkidle", { timeout: 30_000 }).catch(() => {});
  // wait for loading placeholders (Skeleton → .ui-shimmer) to be replaced by the real page
  await page.waitForFunction(() => !document.querySelector("#admin-main .ui-shimmer"), null, { timeout: 90_000 }).catch(() => {});
  await page.addStyleTag({ content: PRIVACY_CSS });
  // Record pages: the "Customer & delivery" card shows a name and address. Blur everything in that card
  // except its title row (the card = smallest box holding both the title and the "Deliver to" block).
  await page.evaluate(() => {
    const title = [...document.querySelectorAll("#admin-main *")].find((el) => !el.children.length && /^customer\s*&\s*delivery$/i.test(el.textContent.trim()));
    if (!title) return;
    let card = title.parentElement;
    while (card && card.id !== "admin-main" && !/deliver to/i.test(card.textContent)) card = card.parentElement;
    if (!card || card.id === "admin-main") return;
    for (const part of card.children) if (!part.contains(title)) part.style.setProperty("filter", "blur(9px)", "important");
  });
  await page.waitForTimeout(800);
}

async function open(page, href) {
  await page.goto(`${BASE}${href}`, { waitUntil: "domcontentloaded", timeout: 180_000 });
  await settle(page);
}

/** The content area (right of the sidebar, below the top bar), cut to the window. */
async function mainClip(page) {
  const box = await page.locator("#admin-main").boundingBox();
  const vp = page.viewportSize();
  const y = Math.max(0, box.y);
  return { x: box.x, y, width: Math.min(box.width, vp.width - box.x), height: Math.min(vp.height - y, 820) };
}

const shots = {
  sidebar: async (page) => {
    await open(page, "/admin/dashboard");
    return { locator: page.locator('aside[aria-label="Admin navigation"]') };
  },
  topbar: async (page) => {
    await open(page, "/admin/dashboard");
    const header = page.locator("header").first();
    const box = await header.boundingBox();
    return { clip: { x: box.x, y: box.y, width: box.width, height: box.height } };
  },
  search: async (page) => {
    await open(page, "/admin/dashboard");
    const input = page.locator("#admin-global-search");
    await input.click();
    await input.pressSequentially("orders", { delay: 60 });
    await page.waitForSelector("#admin-global-search-list li[role=option]", { timeout: 20_000 });
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(1500);
    const form = await page.locator('form[role="search"]').boundingBox();
    const list = await page.locator('form[role="search"] > div.absolute').boundingBox();
    const pad = 16;
    return { clip: { x: form.x - pad, y: Math.max(0, form.y - pad), width: form.width + pad * 2, height: list.y + list.height - form.y + pad * 2 } };
  },
  list: async (page) => {
    await open(page, "/admin/orders");
    return { clip: await mainClip(page) };
  },
  record: async (page) => {
    await open(page, "/admin/orders");
    const href = await page.evaluate(() => [...document.querySelectorAll('#admin-main a[href^="/admin/orders/"]')].map((a) => a.getAttribute("href")).find((h) => /^\/admin\/orders\/[^/?#]*\d[^/?#]*$/.test(h)));
    if (!href) throw new Error("no order link found on /admin/orders");
    await open(page, href);
    return { clip: await mainClip(page) };
  },
  account: async (page) => {
    await open(page, "/admin/account");
    // the list of modules is not private: keep it readable
    await page.addStyleTag({ content: "#admin-main .ag-cell { filter: none !important; }" });
    return { clip: await mainClip(page) };
  },
  "w-seller": (page) => open(page, "/admin/vendors/verification").then(async () => ({ clip: await mainClip(page) })),
  "w-product": (page) => open(page, "/admin/products/pending").then(async () => ({ clip: await mainClip(page) })),
  "w-order": (page) => open(page, "/admin/operations").then(async () => ({ clip: await mainClip(page) })),
  "w-return": (page) => open(page, "/admin/returns").then(async () => ({ clip: await mainClip(page) })),
  "w-payout": (page) => open(page, "/admin/payouts").then(async () => ({ clip: await mainClip(page) })),
  "w-lead": (page) => open(page, "/admin/crm/leads").then(async () => ({ clip: await mainClip(page) })),
  "w-b2b": (page) => open(page, "/admin/b2b/rfqs").then(async () => ({ clip: await mainClip(page) })),
  "w-staff": (page) => open(page, "/admin/users/new").then(async () => ({ clip: await mainClip(page) })),
};

const browser = await chromium.launch({ channel });
try {
  const session = await login();
  fs.mkdirSync(OUT, { recursive: true });
  const context = await browser.newContext({ storageState: session, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5, colorScheme: "light" });
  const page = await context.newPage();
  for (const [name, take] of Object.entries(shots)) {
    if (ONLY && !ONLY.has(name)) continue;
    const file = path.join(OUT, `${name}.png`);
    try {
      const target = await take(page);
      if (new URL(page.url()).pathname.startsWith("/admin/login")) throw new Error("signed out");
      if (target.locator) await target.locator.screenshot({ path: file });
      else await page.screenshot({ path: file, clip: target.clip });
      console.log(`ok    ${name}`);
    } catch (error) {
      console.log(`skip  ${name}: ${error.message.split("\n")[0]}`);
    }
  }
  await context.close();
} finally {
  await browser.close();
}
