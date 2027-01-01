import { test, expect, type Page } from "@playwright/test";

async function fixture(page: Page, theme: string, path: string) {
  page.setDefaultTimeout(4000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(
    (theme) =>
      localStorage.setItem(
        "dynasty.appearance.v1",
        JSON.stringify({ theme, reduced: true }),
      ),
    theme,
  );
  const players = "Alex Blair Casey Devon Ellis Finn Gray Harper Indy Jazz Kit"
    .split(" ")
    .map((display_name, i) => ({
      display_name,
      id: String(i),
      roster_type: "regular",
      archived_at: null,
    }));
  const events = ["North Gym", "East Court", "City Arena"].map(
    (location, i) => ({
      id: String(i),
      location,
      title: ["Lunch run", "Evening run", "Sunday run"][i],
      starts_at: "2030-01-06T" + [17, 21, 12][i] + ":00Z",
      status: ["in_progress", "scheduled", "completed"][i],
      target_team_size: 4,
      game_count: i === 2 ? 2 : 0,
    }),
  );
  const games: Record<string, unknown>[] = [];
  const teams = [
    ["0", "1", "2", "3"],
    ["4", "5", "6", "7"],
    ["8", "9", "10"],
  ];
  await page.route("https://example.test/**", (r) => {
    const url = new URL(r.request().url());
    const json = (json: unknown) => r.fulfill({ json });
    switch (url.pathname.split("/").pop()) {
      case "authorize":
        return r.fulfill({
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
        return json([{ group_id: "test" }]);
      case "run_snapshot":
        return json({ group_id: "test", players, events, attendance: [] });
      case "stats_snapshot":
        return json({ group_id: "test", players, events, games });
      case "event_play_snapshot": {
        const { booking } = r.request().postDataJSON();
        return json({
          players,
          attendance: players.map((p) => ({
            event_id: booking,
            player_id: p.id,
            status: "yes",
          })),
          teams,
          revision: 1,
          games,
        });
      }
      case "save_play_change": {
        const { command, request_id } = r.request().postDataJSON();
        const id = "game-" + request_id;
        if (!games.some((g) => g.id === id))
          games.push({
            ...command,
            id,
            submission_id: request_id,
            sequence: games.length + 1,
            version: 1,
            archived_at: null,
          });
        return json(id);
      }
      default:
        return r.fulfill({ status: 204 });
    }
  });
  await page.goto("./#/" + path);
  await page.getByText("Continue with Google").click();
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  async function snap(name: string) {
    await page.mouse.move(0, 0);
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    expect(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    ).toBe(true);
    if (process.env.P5_SCREENSHOTS)
      await page.screenshot({
        path: process.env.P5_SCREENSHOTS + "/p5-" + name + "-" + theme + ".png",
      });
  }
  return { games, teams, tap, snap };
}
for (const theme of ["dark", "light"])
  test("P5 local courtside " + theme, async ({ page }) => {
    const { games, teams, tap, snap } = await fixture(
      page,
      theme,
      "runs/0?court",
    );
    const original = structuredClone(teams);
    const candidate = (s: string) =>
      page.locator(".candidate").filter({ hasText: s }).click();
    await page.getByText("Start game").waitFor();
    await snap("match");
    await tap("Start game");
    await tap("Substitute Alex");
    await snap("sub");
    await candidate("Indy");
    await tap("Substitute Indy");
    await candidate("Alex");
    await snap("credit");
    await tap("Open scoreboard");
    await tap("Pine plus 2");
    const event = page.locator(".trail-event");
    await expect(event).toHaveAttribute("data-up", "false");
    await expect(event).toHaveAttribute("data-down", "false");
    await tap("Lake plus 1");
    await tap("Older point");
    await expect(event).toHaveAttribute("data-up", "false");
    await expect(event).toHaveAttribute("data-down", "true");
    await tap("Return to live point");
    await tap("Adjust score");
    page.once("dialog", (d) => d.accept());
    await tap("Reset score");
    await expect(page.locator(".score-grid strong")).toHaveText(["00", "00"]);
    await expect(page.getByLabel("Older point")).toBeDisabled();
    for (let i = 0; i < 4; i++) {
      await tap("Pine plus 2");
      await tap("Lake plus 2");
    }
    await tap("Pine plus 1");
    await tap("Undo");
    await page.reload();
    await tap("Redo");
    const totals = page.locator(".score-grid strong");
    await expect(totals).toHaveText(["09", "08"]);
    await snap("score");
    await tap("Change Pine lineup");
    await tap("Substitute Alex");
    await snap("sheet");
    const search = page.getByLabel("Find pickup");
    await search.fill("Unknown");
    await expect(page.getByText("No eligible players found.")).toBeVisible();
    await page.setViewportSize({ width: 390, height: 410 });
    await snap("empty");
    await tap("Close");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(
      () => (document.documentElement.style.fontSize = "150%"),
    );
    await snap("large");
    await page.evaluate(() => (document.documentElement.style.fontSize = ""));
    const box = (await page
      .getByRole("button", { name: "Pine plus 1" })
      .boundingBox())!;
    const swipe = async (dy: number) => {
      await page.mouse.move(box.x + 20, box.y + 54);
      await page.mouse.down();
      await page.mouse.move(box.x + 20, box.y + 54 + dy, { steps: 6 });
      await page.mouse.up();
    };
    await swipe(39);
    await expect(page.getByLabel("Older point")).toHaveText("8 / 9");
    await snap("history");
    await swipe(-39);
    await expect(page.getByLabel("Older point")).toHaveText("Last point");
    await expect(totals).toHaveText(["09", "08"]);
    await tap("Older point");
    await tap("Return to live point");
    await tap("Adjust score");
    page.once("dialog", (d) => d.dismiss());
    await tap("Reset score");
    await expect(totals).toHaveText(["09", "08"]);
    await tap("Adjust score");
    await page.setViewportSize({ width: 320, height: 640 });
    await snap("narrow");
    await page.setViewportSize({ width: 375, height: 568 });
    await snap("short");
    await page.setViewportSize({ width: 844, height: 390 });
    await snap("landscape");
    await tap("Spectator view");
    await snap("widewatch");
    await page.setViewportSize({ width: 390, height: 844 });
    await tap("Older point");
    await expect(page.getByLabel("Older point")).toHaveText("Last point", {
      timeout: 6500,
    });
    await tap("Lock spectator view");
    await snap("watch");
    await expect(page.getByLabel("Scorekeeper")).toHaveCount(0);
    await page.getByLabel("Unlock spectator view").press("Enter");
    await tap("Lock spectator view");
    const unlock = page.getByLabel("Unlock spectator view");
    await unlock.hover();
    await page.mouse.down();
    await page.waitForTimeout(2100);
    await page.mouse.up();
    await tap("Scorekeeper");
    await tap("Pine plus 2");
    await tap("Record result");
    await snap("result");
    await tap("Save result");
    await page.getByText("Game 1 saved").waitFor();
    expect(games[0]).toMatchObject({
      score_a: 11,
      score_b: 8,
      a: ["0", "1", "2", "3", "8"],
    });
    await snap("next");
    await tap("+ Pickup Ridge");
    await tap("Cancel");
    await tap("+ Pickup Ridge");
    await snap("pickup");
    await candidate("Ellis");
    await snap("borrow");
    await tap("Start game");
    await tap("Record result");
    await tap("Ridge wins");
    await snap("winner");
    await tap("Save result");
    await page.getByText("Game 2 saved").waitFor();
    expect(games[1]).toMatchObject({
      score_a: null,
      score_b: null,
      b: ["8", "9", "10", "4"],
    });
    await tap("Next matchup →");
    await tap("Change matchup");
    await page.getByLabel("Side A").selectOption("1");
    await page.getByLabel("Side B").selectOption("0");
    await snap("override");
    await tap("Start game");
    await tap("Record result");
    await tap("Final score");
    await page.getByLabel("Lake score").fill("9");
    await page.getByLabel("Pine score").fill("9");
    await tap("Lake wins");
    await expect(
      page.getByRole("button", { name: "Save result" }),
    ).toBeDisabled();
    await page.getByLabel("Pine score").fill("7");
    await tap("Lake wins");
    await tap("Save result");
    await page.getByText("Game 3 saved").waitFor();
    expect(games[2]).toMatchObject({
      score_a: 9,
      score_b: 7,
      a: original[1],
      b: original[0],
    });
    expect(teams).toEqual(original);
  });
