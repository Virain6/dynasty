import { test, expect } from "@playwright/test";
const out = process.env.P4;
const players =
  "Alex Blair Casey Drew Eli Finn Gray Harper Iris Jay Kai Lee Max Nina Owen Pat Quinn Riley Sam Terry Uma Val Wes Yara"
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
  notes: "Use the west entrance by the parking lot.",
});
for (const theme of ["dark", "light"])
  test("P4 booking, responses and management " + theme, async ({ page }) => {
    players[0].display_name = "Alex";
    test.setTimeout(90000);
    const current = run("r", "2027-01-13T00:30Z");
    const events = [
      run("a", "2026-12-30T00:30Z", "completed", "Gym", "North Gym", 2),
      run("b", "2027-01-06T00:30Z", "completed", "Gym", "North Gym", 2),
      current,
      run("future", "2027-01-15T01:00Z", "scheduled", "Open gym", "West Court"),
    ];
    const roster = players.slice(0, 19).map((p, i) => ({
      player_id: p.id,
      event_id: "r",
      version: 1,
      status: i < 12 ? "yes" : i < 15 ? "maybe" : i < 17 ? "no" : "pending",
    }));
    let saved = false;
    await page.clock.setFixedTime(new Date("2027-01-11T18:00Z"));
    await page.addInitScript(
      (theme) =>
        localStorage.setItem(
          "dynasty.appearance.v1",
          JSON.stringify({ theme, reduced: true }),
        ),
      theme,
    );
    await page.route("https://example.test/**", (r) => {
      const u = new URL(r.request().url()),
        json = (json: unknown) => r.fulfill({ json });
      const games = events.flatMap((e) =>
        Array.from({ length: e.game_count }, (_, i) => ({
          event_id: e.id,
          id: e.id + i,
          sequence: i + 1,
          version: 1,
          group_id: "test",
          source_soft_revision: 1,
          source_team_a: 1,
          source_team_b: 2,
          a: teams[0],
          b: teams[i ? 2 : 1],
          score_a: null,
          score_b: null,
          winner_side: "A",
          archived_at: null,
        })),
      );
      switch (u.pathname.split("/").pop()) {
        case "authorize":
          return r.fulfill({
            status: 302,
            headers: {
              location: u.searchParams.get("redirect_to") + "?code=test",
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
          return json([{ group_id: "test" }]);
        case "run_snapshot":
          return json({
            group_id: "test",
            events,
            players,
            attendance: roster,
          });
        case "stats_snapshot":
          return json({ group_id: "test", events, players, games });
        case "event_play_snapshot":
          return json({
            players,
            attendance: roster,
            teams: saved ? teams : [],
            revision: 1,
            games: games.filter(
              (g) => g.event_id === r.request().postDataJSON().booking,
            ),
          });
        case "save_run_change": {
          const { command: c } = r.request().postDataJSON();
          if (c.op === "event" && c.version === 0) {
            const id = "new" + events.length;
            events.push({ ...c, id, version: 1, game_count: 0 });
            return json(id);
          }
          const row =
            c.op === "event"
              ? current
              : roster.find((p) => p.player_id === c.id);
          if (!row || row.version !== c.version)
            return r.fulfill({ status: 409, json: { code: "PT409" } });
          Object.assign(row, c, { version: c.version + 1 });
          return json(c.id);
        }
        default:
          return r.fulfill({ status: 204 });
      }
    });
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const tap = (name: string) => button(name).click({ timeout: 3000 });
    const panel = page.getByRole("dialog");
    const open = async (path: string) => {
      await page.goto("./#/" + path);
      await page.reload();
      await page
        .locator(".booking-editor,.run-details")
        .first()
        .waitFor({ timeout: 4000 });
    };
    const snap = async (key: string, width = 390, height = 844) => {
      await page.setViewportSize({ width, height });
      await page.mouse.move(0, 0);
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise((res) =>
          requestAnimationFrame(() => requestAnimationFrame(res)),
        );
      });
      expect(
        await page.evaluate(() => document.body.scrollWidth <= innerWidth),
        key,
      ).toBe(true);
      if (out)
        await page.screenshot({
          path: out + "/app-" + key + "-" + width + "-" + theme + ".jpg",
          quality: 92,
        });
    };
    const pair = async (key: string) => {
      await snap(key);
      await snap(key, 320, 640);
      await page.setViewportSize({ width: 390, height: 844 });
    };
    await page.goto("./#/runs/new?day=2027-01-12&suggested");
    await page.getByText("Continue with Google").click();
    await page.locator(".booking-editor").waitFor();
    await pair("0-0");
    await open("runs/new");
    await pair("0-1");
    await open("runs/new?day=2027-01-14");
    await pair("0-2");
    await open("runs/new?copy=r");
    await pair("0-3");
    const field = (i: number) => page.locator(".booking-value").nth(i).click();
    await field(0);
    await pair("0-4");
    await page.keyboard.press("Escape");
    await field(1);
    await pair("0-5");
    await tap("90 min");
    await page.getByLabel("Start time").fill("23:30");
    await expect(page.getByLabel("End time")).toHaveValue("01:00");
    await page.keyboard.press("Escape");
    await field(2);
    await pair("0-6");
    await page.getByRole("searchbox").focus();
    await snap("keyboard", 390, 410);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.keyboard.press("Escape");
    await tap("More options");
    await pair("0-7");
    await tap("Create run");
    await expect(panel).toContainText("Possible duplicate");
    await pair("0-8");
    await page.keyboard.press("Escape");
    await field(1);
    await page.getByLabel("Start time").fill("20:00");
    await tap("Set time");
    await tap("Create run");
    await expect(panel).toContainText("90 min overlap");
    await pair("0-9");
    await panel.getByText("Keep editing").click();
    await field(1);
    await tap("No end time");
    await tap("Set time");
    await expect(page.locator(".booking-value").nth(1)).toContainText(
      "No end time",
    );
    await tap("Create run");
    await tap("Create anyway");
    await expect(page).toHaveURL(/runs\/new4$/);
    expect(events[4]).toMatchObject({
      ends_at: null,
      status: "scheduled",
      notes: current.notes,
    });
    await open("runs/r");
    await pair("1-0");
    await page.getByLabel("Maybe · 3").click();
    await expect(page.locator(".response-row:has(button)")).toHaveCount(3);
    await page.getByLabel("Maybe · 3").click();
    await expect(page.locator(".response-row:has(button)")).toHaveCount(19);
    await page.clock.setFixedTime(new Date("2027-01-12T18:00Z"));
    await open("runs/r");
    await pair("1-1");
    saved = true;
    await open("runs/r");
    await page.getByText(/3 teams saved/).waitFor({ timeout: 3000 });
    await pair("1-2");
    current.status = "in_progress";
    current.game_count = 2;
    await page.evaluate(() =>
      sessionStorage.setItem(
        "dynasty.court.v1.test.test.r",
        JSON.stringify({
          id: "local",
          sequence: 2,
          phase: "score",
          slots: [0, 1],
          sides: [["1"], ["2"]],
          scores: ["9", "8"],
          only: [],
          undo: [],
          bench: [[], []],
        }),
      ),
    );
    await open("runs/r");
    await pair("1-3");
    await page.evaluate(() => sessionStorage.clear());
    current.status = "completed";
    await open("runs/r");
    await page.getByText("2 games · 12 players").waitFor({ timeout: 3000 });
    await pair("1-4");
    current.status = "cancelled";
    current.game_count = 0;
    await open("runs/r");
    await pair("1-5");
    current.status = "scheduled";
    await open("runs/r?tab=Attendance");
    await pair("2-0");
    await page.getByLabel("Going · 12").click();
    await pair("2-1");
    await tap("Select");
    await page.getByLabel("Alex", { exact: false }).first().check();
    await page.getByLabel("Going · 12").click();
    await page.getByLabel("Search attendance").fill("Nina");
    await page.getByLabel(/Nina/).check();
    await page.getByLabel("Search attendance").fill("");
    await pair("2-2");
    await tap("Out");
    await page.getByText("2 updated").waitFor({ timeout: 3000 });
    await pair("2-3");
    roster[0].version++;
    roster[0].status = "maybe";
    await tap("Undo");
    await expect(page.getByText(/1 skipped/)).toBeVisible();
    expect(roster[0].status).toBe("maybe");
    expect(roster[13].status).toBe("maybe");
    roster.splice(5);
    await open("runs/r?attendance=add");
    await page
      .getByText("Last run", { exact: true })
      .waitFor({ timeout: 4000 });
    await pair("3-0");
    const search = page.getByLabel("Find player");
    await search.fill("Daniel");
    await pair("3-1");
    await search.fill("Alex Smith");
    await pair("3-2");
    await search.fill("");
    await tap("Select all 7");
    await tap("Going");
    await pair("3-3");
    await panel.getByText("Maybe").click();
    await expect(button("Add 7 as Maybe")).toBeEnabled();
    await open("runs/r/edit");
    await expect(button("Save changes")).toBeDisabled();
    await tap("More options");
    await page.getByLabel("Notes").fill("Bring the lighter ball");
    await pair("4-0");
    await tap("Close booking");
    await pair("4-1");
    await tap("Keep editing");
    await expect(page.getByLabel("Notes")).toHaveValue(
      "Bring the lighter ball",
    );
    await open("runs/r");
    await tap("Manage run");
    await tap("Cancel run");
    await pair("4-2");
    await page.getByLabel("Cancellation note").fill("Closed");
    await tap("Cancel run");
    await page.getByText("Closed").waitFor({ timeout: 3000 });
    await tap("Restore booking");
    await pair("4-3");
    await expect(panel).toContainText("Conflict");
    await panel.getByRole("button", { name: "Restore anyway" }).click();
    await expect(page.getByText("Game day", { exact: true })).toBeVisible();
    await open("runs/new?day=2027-01-19&suggested");
    const begin = Date.now();
    await tap("Create run");
    await expect(page).toHaveURL(/runs\/new5$/);
    console.log(
      "Familiar suggested booking automated submit to overview ms",
      Date.now() - begin,
    );
    players[0].display_name =
      "Very long synthetic name for narrow mobile screens";
    await open("runs/r?tab=Attendance");
    await snap("short", 375, 568);
    await snap("wide", 844, 390);
    await page.addStyleTag({ content: "html{font-size:200%}" });
    await snap("large", 320, 640);
  });
