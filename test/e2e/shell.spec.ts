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

test("D1 Home appearance, device preferences and accessible controls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({
    colorScheme: "light",
    reducedMotion: "no-preference",
  });
  await page.clock.setFixedTime(new Date("2027-01-04T17:00Z"));
  const events = [
    "Tuesday Run",
    "Thursday Open Gym",
    "Sunday Session",
    "Holiday Run",
    "Tuesday Run",
  ].map((title, index) => ({
    title,
    id: String(index),
    starts_at:
      ["2027-01-06", "2027-01-08", "2027-01-04", "2026-12-30", "2026-12-23"][
        index
      ] + "T00:30:00Z",
    status: index < 2 ? "scheduled" : "completed",
    location: index % 2 ? "West Court" : "North Gym",
    game_count: [0, 0, 8, 6, 7][index],
  }));
  const players = Array.from({ length: 12 }, (_, i) => ({ id: String(i) }));
  const attendance = events.flatMap((event, i) =>
    players
      .slice(0, [10, 8, 12, 11, 10][i])
      .map((p) => ({ event_id: event.id, player_id: p.id, status: "yes" })),
  );
  await page.route("https://example.test/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/authorize"))
      return route.fulfill({
        status: 302,
        headers: {
          location: url.searchParams.get("redirect_to") + "?code=mock",
        },
      });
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
    if (url.pathname.endsWith("/memberships"))
      return route.fulfill({ json: [{ group_id: "test" }] });
    if (url.pathname.endsWith("/run_snapshot"))
      return route.fulfill({
        json: { group_id: "test", events, players, attendance },
      });
    return route.fulfill({ status: 204 });
  });
  await page.goto("./");
  await page.getByText("Continue with Google").click();
  const open = page.getByRole("button", { name: "Appearance", exact: true });
  const dialog = page.getByRole("dialog", { name: "Appearance", exact: true });
  const body = page.locator("body");
  await expect(page.getByRole("link", { name: "View run" })).toHaveAttribute(
    "href",
    "#/events/0",
  );
  await expect(body).toHaveCSS("background-color", "rgb(12, 25, 24)");
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(() =>
      ["Barlow Condensed", "Oswald", "Inter"].every((name) =>
        Array.from(document.fonts).some(
          (f) => f.family.includes(name) && f.status === "loaded",
        ),
      ),
    ),
  ).toBe(true);
  const capture = async (name: string) => {
    if (process.env.D1_SCREENSHOTS)
      await page.screenshot({
        path: process.env.D1_SCREENSHOTS + "/" + name + ".png",
      });
  };
  await capture("summit");
  await open.click();
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Reduce motion").check();
  await dialog.getByLabel("Snowfall Light").check();
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  await page.reload();
  await expect(page.getByText("Next run")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect(body).toHaveCSS("background-color", "rgb(245, 247, 243)");
  await capture("snowfall");
  await open.click();
  await expect(dialog.getByLabel("Reduce motion")).toBeChecked();
  await expect(open).toHaveCSS("transition-duration", /^0s(, 0s)*$/);
  await capture("appearance");
  await dialog.getByLabel("Follow System").check();
  await dialog.getByLabel("Reduce motion").uncheck();
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await expect(body).toHaveCSS("background-color", "rgb(12, 25, 24)");
  await expect(open).toHaveCSS("transition-duration", /^0s(, 0s)*$/);
  await page.emulateMedia({ colorScheme: "light" });
  await expect(body).toHaveCSS("background-color", "rgb(245, 247, 243)");
  await dialog.getByRole("button", { name: "Close appearance" }).click();
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addStyleTag({ content: "html{font-size:200%}" });
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
  await open.click();
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
});

test("invalid saved theme and denied preference writes keep sign-in usable", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("dynasty.appearance.v1", "invalid");
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "dynasty.appearance.v1")
        throw new DOMException("Storage disabled");
      return save.call(this, key, value);
    };
  });
  await page.goto("./");
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(12, 25, 24)",
  );
  await page.getByRole("button", { name: "Appearance", exact: true }).click();
  await page.getByLabel("Snowfall Light").check();
  await expect(page.getByRole("alert")).toContainText("Storage unavailable");
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Continue with Google" }),
  ).toBeVisible();
});
