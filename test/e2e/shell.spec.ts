import { test, expect } from "@playwright/test";
test("Google callback, approval, mobile routes and sign out", async ({
  page,
}) => {
  let approved = false;
  await page.route("https://example.test/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/authorize")) {
      expect(url.searchParams.get("provider")).toBe("google");
      return route.fulfill({
        status: 302,
        headers: {
          location: url.searchParams.get("redirect_to") + "?code=mock",
        },
      });
    }
    if (url.pathname.endsWith("/token"))
      return route.fulfill({
        json: {
          access_token: "mock",
          refresh_token: "mock",
          expires_in: 3600,
          token_type: "bearer",
          user: { id: "test" },
        },
      });
    if (url.pathname.endsWith("/stats_snapshot"))
      return route.fulfill({
        json: { group_id: "test", players: [], events: [], games: [] },
      });
    if (url.pathname.endsWith("/run_snapshot"))
      return route.fulfill({
        json: { group_id: "test", players: [], events: [], attendance: [] },
      });
    if (url.pathname.endsWith("/memberships"))
      return route.fulfill({ json: approved ? [{ group_id: "test" }] : [] });
    return route.fulfill({ status: 204 });
  });
  await page.goto("./#/stats");
  await page.getByText("Continue with Google").click();
  await expect(page.getByText("Approval required")).toBeVisible();
  await expect(page.getByRole("navigation")).toHaveCount(0);
  approved = true;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("No games recorded")).toBeVisible();
  await page.getByText("Home", { exact: true }).click();
  await page.getByText("View events").click();
  await expect(page.getByText("No events yet")).toBeVisible();
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
  await page.getByText("Sign out").click();
  await expect(page.getByText("Continue with Google")).toBeVisible();
});
test("offline shell", async ({ page, context }) => {
  await page.goto("./");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("status")).toContainText("offline");
});
