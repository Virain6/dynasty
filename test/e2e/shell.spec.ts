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
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await page.getByText("All runs").click();
  await expect(page.getByText("No runs yet")).toBeVisible();
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
  await page.getByRole("button", { name: "Account settings" }).click();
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

test("D2 shell and Home appearance, device preferences and accessible controls", async ({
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
    target_team_size: 4,
    status: index < 2 ? "scheduled" : "completed",
    location: index % 2 ? "West Court" : "North Gym",
    game_count: [0, 0, 8, 6, 7][index],
  }));
  const players = Array.from({ length: 12 }, (_, i) => ({
    id: String(i),
    display_name: [
      "Alex",
      "Blair",
      "Cameron",
      "Devon",
      "Elliot",
      "Frankie",
      "Harper",
      "Jordan",
      "Morgan",
      "Parker",
      "Quinn",
      "Riley",
    ][i],
    roster_type: i === 3 ? "guest" : "regular",
    archived_at: null,
  }));
  const games = events.flatMap((event) =>
    Array.from({ length: event.game_count }, (_, n) => {
      const ids = players.map((p) => p.id);
      const sides = [...ids.slice(n), ...ids.slice(0, n)];
      return {
        id: event.id + "-" + n,
        event_id: event.id,
        sequence: n + 1,
        version: 1,
        winner_side: n % 3 ? "A" : "B",
        score_a: null,
        score_b: null,
        a: sides.slice(0, 4),
        b: sides.slice(4, 8),
      };
    }),
  );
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
  await page.route("**/rpc/stats_snapshot", (r) =>
    r.fulfill({ json: { group_id: "test", players, events, games } }),
  );
  await page.goto("./");
  await page.getByText("Continue with Google").click();
  const open = page.getByRole("button", { name: "Account settings" });
  const appearance = page.getByRole("button", {
    name: "Appearance",
    exact: true,
  });
  const dialog = page.getByRole("dialog", { name: "Appearance", exact: true });
  const body = page.locator("body");
  await expect(page.getByRole("link", { name: "View run" })).toHaveAttribute(
    "href",
    "#/runs/0",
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
    if (process.env.D2_SCREENSHOTS)
      await page.screenshot({
        path: process.env.D2_SCREENSHOTS + "/" + name + ".png",
      });
  };
  const tab = (name: string) =>
    page.getByRole("navigation").getByRole("link", { name, exact: true });
  await expect(page.getByRole("navigation").getByRole("link")).toHaveText([
    "Home",
    "Runs",
    "Players",
    "Stats",
  ]);
  await capture("d2-summit");
  await tab("Players").click();
  await expect(page.getByLabel("Search players")).toBeVisible();
  await capture("d2-players-dark");
  await page.evaluate(() => window.scrollTo(0, 105));
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(105);
  await tab("Home").click();
  await expect(page.getByText("Next run")).toBeVisible();
  await tab("Players").click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(105);
  await tab("Players").click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.getByLabel("Search players").fill("Alex");
  await tab("Runs").click();
  await expect(
    page.getByRole("heading", { name: "Runs", exact: true }),
  ).toBeVisible();
  await capture("d2-runs-dark");
  await tab("Stats").click();
  await expect(
    page.getByRole("region", { name: "Player statistics" }),
  ).toBeVisible();
  await capture("d2-stats-dark");
  await tab("Runs").click();
  await expect(page.getByLabel("Next month")).toBeVisible();
  await page.getByLabel("Next month").click();
  const selected = page.url();
  await tab("Players").click();
  await expect(page.getByLabel("Search players")).toHaveValue("Alex");
  await tab("Runs").click();
  await expect(page).toHaveURL(selected);
  await tab("Runs").click();
  await expect(page).toHaveURL(/#\/runs$/);
  await tab("Home").click();
  await open.click();
  await expect(appearance).toBeVisible();
  await capture("d2-account-dark");
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await open.click();
  await appearance.click();
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Reduce motion").check();
  await dialog.getByLabel("Snowfall Light").check();
  await page.keyboard.press("Escape");
  await expect(appearance).toBeVisible();
  await page.getByRole("button", { name: "Close settings" }).click();
  await expect(open).toBeFocused();
  await page.reload();
  await expect(page.getByText("Next run")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect(body).toHaveCSS("background-color", "rgb(245, 247, 243)");
  await capture("d2-snowfall");
  await tab("Players").click();
  await expect(page.getByLabel("Search players")).toBeVisible();
  await capture("d2-players-light");
  await tab("Runs").click();
  await expect(page.getByLabel("Next month")).toBeVisible();
  await capture("d2-runs-light");
  await tab("Stats").click();
  await expect(
    page.getByRole("region", { name: "Player statistics" }),
  ).toBeVisible();
  await capture("d2-stats-light");
  await tab("Runs").click();
  await expect(page.getByLabel("Next month")).toBeVisible();
  await page.getByText("Create run").click();
  await page.getByLabel("Location").fill("Unsubmitted");
  await open.click();
  await expect(appearance).toBeVisible();
  await capture("d2-account-light");
  await page.goBack();
  await expect(page.getByLabel("Location")).toHaveValue("Unsubmitted");
  await tab("Home").click();
  await open.click();
  await appearance.click();
  await expect(dialog.getByLabel("Reduce motion")).toBeChecked();
  await expect(open).toHaveCSS("transition-duration", /^0s(, 0s)*$/);
  await capture("d2-appearance");
  await dialog.getByLabel("Follow System").check();
  await dialog.getByLabel("Reduce motion").uncheck();
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await expect(body).toHaveCSS("background-color", "rgb(12, 25, 24)");
  await expect(open).toHaveCSS("transition-duration", /^0s(, 0s)*$/);
  await page.emulateMedia({ colorScheme: "light" });
  await expect(body).toHaveCSS("background-color", "rgb(245, 247, 243)");
  await dialog.getByRole("button", { name: "Back to settings" }).click();
  await page.getByRole("button", { name: "Close settings" }).click();
  await page.route("**/rpc/event_play_snapshot", (r) =>
    r.fulfill({
      json: { revision: 0, teams: [], games: [], players, attendance },
    }),
  );
  events[0].status = "in_progress";
  await page.getByRole("button", { name: "Refresh" }).click();
  const resume = page.getByRole("link", { name: "Resume run" });
  await expect(resume).toHaveCount(1);
  await expect(page.getByRole("link", { name: /View run/ })).toHaveCount(0);
  await capture("d2-live-light");
  await tab("Players").click();
  await expect(page.getByLabel("Search players")).toBeVisible();
  await expect(resume).toHaveCount(1);
  await resume.click();
  await expect(page).toHaveURL(/#\/runs\/0$/);
  await expect(resume).toHaveCount(0);
  await page.goto("./#/events/0/edit");
  await expect(page).toHaveURL(/#\/runs\/0\/edit$/);
  await page.reload();
  await expect(page.getByLabel("Location")).toHaveValue("North Gym");
  await page.goto("./#/events?day=2027-01-07");
  await expect(page).toHaveURL(/#\/runs\?day=2027-01-07$/);
  await tab("Home").click();
  await expect(page.getByText("In progress", { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addStyleTag({ content: "html{font-size:200%}" });
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
  await open.click();
  await appearance.click();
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
  await page
    .getByRole("button", { name: "Account settings", exact: true })
    .click();
  await page.getByLabel("Snowfall Light").check();
  await expect(page.getByRole("alert")).toContainText("Storage unavailable");
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Continue with Google" }),
  ).toBeVisible();
});
