import { test, expect } from "@playwright/test";
import { SKIP_MESSAGE, hasAuth } from "./auth.mjs";
import { VIEWPORTS } from "./routes.mjs";

/*
 * CRM Lead Sheet sales targets: the KPI cards sit above the lead table, a card opens its detail pop-up without
 * leaving the page, the panel collapses (remembered), and nothing scrolls the page sideways on phone, tablet or
 * desktop. Needs the API with migration 2026-12-21-001 applied; skipped when the panel is not there.
 */

test.skip(!hasAuth(), SKIP_MESSAGE);

const panel = (page) => page.getByRole("region", { name: "Sales targets" });

test.describe("CRM sales targets", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/admin/crm/leads");
    const visible = await panel(page).waitFor({ timeout: 20_000 }).then(() => true, () => false);
    test.skip(!visible, "no sales target panel for this login (no target agents, or the API migration is missing)");
  });

  test("cards show figures, not a load error", async ({ page }) => {
    await expect(panel(page).getByText("Sales targets could not be loaded")).toHaveCount(0);
    for (const label of ["Monthly target", "Sales (orders placed)", "Orders placed", "Monthly pending", "Achievement", "Today's target", "Today's sales", "Today's pending", "Working days left", "Next day target"]) {
      await expect(panel(page).getByRole("button", { name: new RegExp(`^${label}:`) })).toBeVisible();
    }
  });

  test("a card opens its details over the sheet without changing page", async ({ page }) => {
    const url = page.url();
    await panel(page).getByRole("button", { name: /^Sales \(orders placed\):/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("tab", { name: "Orders" })).toHaveAttribute("aria-selected", "true");
    await dialog.getByRole("tab", { name: "Daily performance" }).click();
    await expect(dialog.getByText(/Monthly target/)).toBeVisible();
    await dialog.getByRole("tab", { name: "Adjustments & history" }).click();
    await expect(dialog.getByText("Monthly history")).toBeVisible();
    expect(page.url()).toBe(url);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });

  test("collapse is remembered after a reload", async ({ page }) => {
    await panel(page).getByRole("button", { name: "Hide target cards", exact: true }).click();
    await expect(panel(page).getByRole("button", { name: /^Monthly target:/ })).toHaveCount(0);
    await page.reload();
    await panel(page).waitFor();
    const show = panel(page).getByRole("button", { name: "Show target cards", exact: true });
    await expect(show).toBeVisible();
    await show.click();
    await expect(panel(page).getByRole("button", { name: /^Monthly target:/ })).toBeVisible();
  });

  test("switching pop-up tabs back and forth never breaks the page", async ({ page }) => {
    await panel(page).getByRole("button", { name: /^Today's target:/ }).click();
    const dialog = page.getByRole("dialog");
    for (const tab of ["Orders", "Adjustments & history", "Daily performance", "Adjustments & history", "Orders"]) {
      await dialog.getByRole("tab", { name: tab }).click();
      await expect(dialog.getByRole("tab", { name: tab })).toHaveAttribute("aria-selected", "true");
    }
    await expect(page.getByText("Something went wrong")).toHaveCount(0);
  });

  // the project's responsive viewports (e2e/routes.mjs): phone, large phone, tablet, laptop, desktop
  for (const { name, width, height } of VIEWPORTS) {
    test(`no sideways page scroll at ${name}px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.reload();
      await panel(page).waitFor();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });
  }

  test("the target panel fits a 360px phone", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.reload();
    await panel(page).waitFor();
    const sticksOut = await panel(page).evaluate((root) =>
      [root, ...root.querySelectorAll("*")].filter((el) => el.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5).length,
    );
    expect(sticksOut).toBe(0);
  });
});
