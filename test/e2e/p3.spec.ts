import { test, expect, type Page } from "@playwright/test";
const out = process.env.P3_SHOTS;
const players =
  "Alex Blair Casey Drew Eli Finn Gray Harper Iris Jay Kai Lee Max Nina"
    .split(" ")
    .map((display_name, i) => ({
      display_name,
      id: String(i),
      roster_type: "regular",
      archived_at: null,
    }));
const ids = players.map((p) => p.id);
const teams = [ids.slice(0, 4), ids.slice(4, 8), ids.slice(8, 12)];
const run = (
  id: string,
  start: string,
  status = "scheduled",
  title = "Tuesday night",
  location = "North Gym",
  game_count = 0,
) => ({
  id,
  title,
  location,
  status,
  starts_at: start,
  ends_at: new Date(Date.parse(start) + 7200000).toISOString(),
  version: 1,
  game_count,
  target_team_size: 4,
  notes: "",
});
const history = [
  run("old", "2027-01-03T00:30:00Z", "completed", "Open gym", "North Gym", 8),
  run(
    "last",
    "2027-01-10T00:30:00Z",
    "completed",
    "Saturday pickup",
    "North Gym",
    8,
  ),
];
async function setup(page: Page, theme: string) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date("2027-01-12T17:00Z"));
  await page.addInitScript(
    (theme) =>
      localStorage.setItem(
        "dynasty.appearance.v1",
        JSON.stringify({ theme, reduced: true }),
      ),
    theme,
  );
  const state = { events: history, auth: "ok", teams, writes: 0 };
  await page.route("https://example.test/**", (route) => {
    const url = new URL(route.request().url());
    const json = (json: unknown) => route.fulfill({ json });
    const events = state.events;
    const attendance = events.flatMap((e) =>
      players.map(({ id }) => ({
        event_id: e.id,
        player_id: id,
        status: +id < 12 ? "yes" : "maybe",
      })),
    );
    const games = events.flatMap((e) =>
      Array.from({ length: e.game_count }, (_, i) => ({
        id: e.id + i,
        sequence: i + 1,
        version: 1,
        event_id: e.id,
        group_id: "test",
        submission_id: "s" + i,
        source_team_a: 1,
        source_team_b: i % 2 ? 2 : 3,
        source_soft_revision: 1,
        a: teams[0],
        b: teams[i % 2 ? 1 : 2],
        score_a: i === 6 ? null : 11,
        score_b: i === 6 ? null : 6 + (i % 5),
        winner_side: "A",
        archived_at: null,
      })),
    );
    switch (url.pathname.split("/").pop()) {
      case "authorize":
        return route.fulfill({
          status: 302,
          headers: {
            location: url.searchParams.get("redirect_to") + "?code=mock",
          },
        });
      case "token":
        return json({
          access_token: "mock",
          refresh_token: "mock",
          expires_in: 3600,
          token_type: "bearer",
          user: { id: "test" },
        });
      case "memberships":
        if (state.auth === "busy")
          return new Promise<void>((resolve) =>
            setTimeout(
              () => resolve(route.fulfill({ json: [{ group_id: "test" }] })),
              1500,
            ),
          );
        if (state.auth === "error")
          return route.fulfill({ status: 400, json: { code: "bad" } });
        return json(state.auth === "pending" ? [] : [{ group_id: "test" }]);
      case "run_snapshot":
        return json(
          state.auth === "denied"
            ? null
            : { group_id: "test", players, events, attendance },
        );
      case "stats_snapshot":
        return json({ group_id: "test", players, events, games });
      case "event_play_snapshot": {
        const { booking } = route.request().postDataJSON();
        return json({
          players,
          teams: state.teams,
          attendance: attendance.filter((a) => a.event_id === booking),
          revision: 1,
          games: games.filter((g) => g.event_id === booking),
        });
      }
      case "save_run_change": {
        state.writes++;
        const { command } = route.request().postDataJSON();
        Object.assign(
          events.find((e) => e.id === command.id)!,
          command,
        );
        return json(command.id);
      }
      default:
        return route.fulfill({ status: 204 });
    }
  });
  async function snap(name: string, width = 390, height = 844) {
    await page.setViewportSize({ width, height });
    await page.mouse.move(0, 0);
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
    });
    expect(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    ).toBe(true);
    if (out)
      await page.screenshot({
        path: out + "/app-" + name + "-" + width + "-" + theme + ".jpg",
        quality: 92,
      });
  }
  return { state, snap };
}
for (const theme of ["dark", "light"]) {
  test("P3 access " + theme, async ({ page, context }) => {
    const { state, snap } = await setup(page, theme);
    await page.goto("./");
    const google = page.getByText("Continue with Google");
    await google.waitFor();
    await snap("2-0");
    await snap("2-0", 320, 640);
    await snap("2-short", 375, 568);
    await snap("2-wide", 844, 390);
    await page.setViewportSize({ width: 390, height: 844 });
    state.auth = "busy";
    await google.click();
    await page.getByText("Signing in", { exact: true }).waitFor();
    await snap("2-1");
    await page.locator(".home").waitFor();
    for (const [k, auth, label] of [
      [2, "pending", "Access pending"],
      [3, "denied", "Access denied"],
      [4, "error", "Sign-in failed"],
    ] as const) {
      state.auth = auth;
      await page.reload();
      await page.getByText(label, { exact: true }).waitFor();
      await snap("2-" + k);
    }
    state.auth = "ok";
    await page.reload();
    await page.locator(".home").waitFor();
    await page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) =>
        k.endsWith("-auth-token"),
      )!;
      localStorage.removeItem(key);
      const channel = new BroadcastChannel(key);
      channel.postMessage({ event: "SIGNED_OUT", session: null });
      channel.close();
    });
    await page.getByText("Session expired", { exact: true }).waitFor();
    await snap("2-6");
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await context.setOffline(true);
    await page.reload();
    await page.getByText("You’re offline", { exact: true }).waitFor();
    await snap("2-5");
  });
  test("P3 adaptive home " + theme, async ({ page }) => {
    test.setTimeout(80000);
    const { state, snap } = await setup(page, theme);
    const upcoming = run("a", "2027-01-20T00:30Z"),
      same = run("a", "2027-01-13T00:30Z");
    const live = run(
      "a",
      same.starts_at,
      "in_progress",
      "Pickup",
      "North Gym",
      3,
    );
    state.events = [...history, upcoming];
    await page.goto("./");
    await page.getByText("Continue with Google").click();
    for (let i = 0; i < 12; i++) {
      await page.clock.setFixedTime(
        new Date(i === 2 ? "2027-01-13T00:10Z" : "2027-01-12T17:00Z"),
      );
      if (i) {
        state.events =
          i < 3
            ? [...history, same]
            : i < 9
              ? [
                  ...history,
                  live,
                  ...(i === 7
                    ? [
                        run(
                          "b",
                          same.starts_at,
                          "in_progress",
                          "Late pickup",
                          "West Gym",
                        ),
                      ]
                    : []),
                ]
              : i === 9
                ? [
                    ...history,
                    run(
                      "recent",
                      "2027-01-12T00:30Z",
                      "completed",
                      "Pickup",
                      "North Gym",
                      8,
                    ),
                  ]
                : i === 10
                  ? history
                  : [];
        await page.evaluate(
          ({ i, teams }) => {
            const key = "dynasty.court.v1.test.test.a";
            if (i >= 3 && i <= 6)
              sessionStorage.setItem(
                key,
                JSON.stringify({
                  id: "draft",
                  phase: i === 3 ? "score" : i === 4 ? "live" : "setup",
                  scores: i === 3 ? ["9", "8"] : ["", ""],
                  sides: teams.slice(0, 2),
                  slots: [0, 1],
                  bench: [[], []],
                  undo: [],
                  revision: 1,
                  reviewed: 1,
                  reverse: false,
                  only: [],
                  sequence: i === 6 ? 0 : 3,
                }),
              );
            else sessionStorage.removeItem(key);
          },
          { i, teams },
        );
        await page.reload();
      }
      await page.locator(".home .numbers").waitFor();
      const labels = [
        "Upcoming run",
        "Game day",
        "Start run",
        "Live score on this device",
        "Game 4",
        "Up next",
        "Team setup",
        "Choose run",
        "View active run",
        "View recap",
        "Schedule run",
        "Let’s play.",
      ];
      await expect(page.locator(".feature")).toContainText(labels[i]);
      await snap("0-" + i);
      if (!i) {
        await snap("0-0", 320, 640);
        await page.setViewportSize({ width: 390, height: 844 });
        await page
          .getByRole("heading", { name: "Group performance" })
          .evaluate((el) => el.scrollIntoView());
        await snap("scroll");
        await page.getByRole("button", { name: "Team standings" }).click();
        await expect(page.locator(".result-row").first()).toContainText("Pine");
        await page
          .getByRole("heading", { name: "Latest results" })
          .evaluate((el) => el.scrollIntoView());
        await snap("standings");
        for (const width of [320, 390]) {
          await page.setViewportSize({ width, height: 844 });
          await expect(page.locator(".leader em").first()).toHaveText("100.0%");
          expect(
            await page.locator(".leader em").evaluateAll((nodes) =>
              nodes.every((n) => {
                const range = document.createRange();
                range.selectNodeContents(n);
                return (
                  range.getClientRects().length === 1 &&
                  n.getBoundingClientRect().right <= innerWidth
                );
              }),
            ),
          ).toBe(true);
        }
        await page.getByRole("button", { name: "Season", exact: true }).click();
        await page.getByRole("button", { name: "Last 10" }).click();
      }
      if (i === 9) {
        await page.getByText("Share recap").click();
        await expect(
          page.getByRole("dialog", { name: "Share recap" }),
        ).toBeVisible();
        await page.goBack();
      }
      if (i === 10) {
        await page.getByText("Schedule run").click();
        await expect(
          page.getByText("North Gym", { exact: true }),
        ).toBeVisible();
        await page.goBack();
      }
    }
    expect(state.writes).toBe(0);
    for (const saved of [true, false]) {
      state.events = [...history, { ...same, id: saved ? "draw" : "empty" }];
      state.teams = saved ? teams : [];
      await page.clock.setFixedTime(new Date("2027-01-13T00:00:00Z"));
      await page.goto("./");
      await page.reload();
      await page.getByRole("button", { name: /Start run/ }).click();
      await expect(page).toHaveURL(saved ? /\?court$/ : /\?tab=Teams$/);
      await page.evaluate(() => sessionStorage.clear());
    }
    expect(state.writes).toBe(2);
  });
  test("P3 run calendar " + theme, async ({ page }) => {
    const { state, snap } = await setup(page, theme);
    state.events = [
      ...history,
      run("a", "2027-01-14T23:00Z", "scheduled", "Early run"),
      run("b", "2027-01-15T01:30Z", "scheduled", "Late pickup", "West Court"),
      run(
        "c",
        "2027-01-16T15:00Z",
        "scheduled",
        "Weekend pickup",
        "West Court",
      ),
      run("d", "2027-01-20T00:30Z"),
    ];
    await page.goto("./#/runs?day=2027-01-14");
    await page.getByText("Continue with Google").click();
    await page.getByLabel(/Thursday, January 14, 2027, 2 runs/).waitFor();
    await snap("1-0");
    await snap("1-0", 320, 640);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByText(/Show month/).click();
    await snap("1-1");
    await page.getByLabel("Previous month").click();
    await expect(page.locator(".month")).toContainText("2026");
    await page.getByLabel("Previous month").click();
    await expect(page.locator(".calendar button")).toHaveCount(42);
    await page.getByLabel("Next month").click();
    await page.getByLabel("Next month").click();
    await page.getByText(/Show week/).click();
    await page.locator(".strip").evaluate((el) => {
      const touch = (clientX: number) =>
        new Touch({ identifier: 1, target: el, clientX, clientY: 100 });
      el.dispatchEvent(
        new TouchEvent("touchstart", { bubbles: true, touches: [touch(250)] }),
      );
      el.dispatchEvent(
        new TouchEvent("touchend", {
          bubbles: true,
          changedTouches: [touch(30)],
        }),
      );
    });
    await page.getByLabel(/Thursday, January 21, 2027/).waitFor();
    await page.getByLabel("Previous week").click();
    await page
      .locator(".desc")
      .filter({ hasText: "Early run" })
      .first()
      .hover();
    await page.mouse.down();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.mouse.up();
    await page.keyboard.press("Escape");
    await page.getByText("All runs ↗").click();
    await snap("1-2");
    await page.getByText("History", { exact: true }).click();
    await snap("1-3");
    await page.getByText("‹ Calendar").click();
    for (const [i, status] of [
      "scheduled",
      "in_progress",
      "completed",
    ].entries()) {
      Object.assign(state.events[2], { status, game_count: i === 2 ? 8 : 0 });
      await page.reload();
      await page.getByLabel("Actions for Early run").click();
      await snap("1-" + (4 + i));
      if (i === 1) {
        await page.evaluate(() =>
          sessionStorage.setItem(
            "dynasty.court.v1.test.test.a",
            JSON.stringify({
              id: "x",
              sequence: 0,
              phase: "score",
              slots: [0, 1],
              sides: [["1"], ["2"]],
              scores: ["2", "1"],
              only: [],
              undo: [],
              bench: [[], []],
            }),
          ),
        );
        await page.getByText("End run").click();
        await expect(page.getByText(/Unsaved game/)).toBeVisible();
      }
      await page.keyboard.press("Escape");
      await expect(page.getByLabel("Actions for Early run")).toBeFocused();
    }
    expect(state.writes).toBe(0);
    await page.setViewportSize({ width: 320, height: 640 });
    await page.addStyleTag({ content: "html{font-size:200%}" });
    await snap("large", 320, 640);
  });
}
