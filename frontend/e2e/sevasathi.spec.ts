import { expect, test } from "@playwright/test";

test.describe("SevaSathi End-to-End Flow", () => {
  test("elder HELP, cancel, family live SSE accept/resolve, and simulated fall", async ({
    browser,
    request,
  }) => {
    const resetResp = await request.post("http://127.0.0.1:8000/api/demo/reset");
    expect(resetResp.ok()).toBeTruthy();

    const context = await browser.newContext();
    const elderPage = await context.newPage();
    const familyPage = await context.newPage();

    await elderPage.goto("/?role=elder");
    await familyPage.goto("/?role=family");

    await expect(familyPage.getByText("Kamala Devi")).toBeVisible();

    // 1. Elder unlocks audio gate
    await elderPage.getByRole("button", { name: "START" }).click();

    // 2. Elder triggers HELP and cancels within 5s countdown
    await elderPage.getByRole("button", { name: "HELP" }).click();
    await expect(elderPage.getByRole("button", { name: "CANCEL" })).toBeVisible();
    await elderPage.getByRole("button", { name: "CANCEL" }).click();
    await expect(familyPage.getByRole("button", { name: /Accept \(Family\)/ })).toHaveCount(0);

    // 3. Elder triggers HELP and lets 5s countdown finish
    await elderPage.getByRole("button", { name: "HELP" }).click();
    const acceptBtn = familyPage.getByRole("button", { name: /Accept \(Family\)/ });
    await expect(acceptBtn).toBeVisible({ timeout: 12_000 });

    // 4. Family accepts -> Elder sees "Help is coming" live via SSE
    await acceptBtn.click();
    await expect(familyPage.getByRole("button", { name: "Accepted" })).toBeVisible();
    await expect(elderPage.getByText("Help is coming")).toBeVisible();

    // 5. Family resolves alert
    await familyPage.getByRole("button", { name: "Resolve" }).click();
    await expect(familyPage.getByRole("button", { name: "Resolve" })).toHaveCount(0);

    // 6. Family triggers simulated fall (TEST)
    await familyPage
      .getByRole("main")
      .getByRole("button", { name: /Simulate Fall \(TEST\)/ })
      .click();
    await expect(familyPage.getByText("TEST").first()).toBeVisible();

    await request.post("http://127.0.0.1:8000/api/demo/reset");
    await context.close();
  });

  test("mobile 375px viewport renders without horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });

    await page.goto("/?role=elder");
    await expect(page.getByRole("button", { name: "START" })).toBeVisible();
    const elderOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(elderOverflow).toBe(false);

    await page.goto("/?role=family");
    await expect(page.getByText("Kamala Devi")).toBeVisible();
    const familyOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(familyOverflow).toBe(false);
  });

  test("production mode hides demo-only controls", async ({ page }) => {
    await page.route("**/api/config", async (route) => {
      const resp = await route.fetch();
      const data = await resp.json();
      await route.fulfill({ json: { ...data, demo_mode: false } });
    });
    await page.route("**/api/state", async (route) => {
      const resp = await route.fetch();
      const data = await resp.json();
      await route.fulfill({ json: { ...data, demo_mode: false } });
    });

    await page.goto("/");
    await expect(page.getByText("SevaSathi Care Network")).toBeVisible();

    await page.goto("/?role=family");
    await expect(page.getByText("Kamala Devi")).toBeVisible();
    await expect(page.getByRole("button", { name: /Simulate Fall \(TEST\)/ })).toHaveCount(0);
  });
});
