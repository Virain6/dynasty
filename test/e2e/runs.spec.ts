import { request } from "node:http";
import { test, expect, type Page } from "@playwright/test";

// Only Google is simulated. Forward the browser's actual REST calls to the
// test server on its private Unix socket, never a configured project.
async function connect(page: Page, index: number, demo = false) {
  const [id, access_token] = JSON.parse(process.env.TEST_USERS!)[index];
  let lose = false;
  await page.route("https://example.test/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname.endsWith("/authorize"))
      return route.fulfill({
        status: 302,
        headers: {
          location: url.searchParams.get("redirect_to") + "?code=test",
        },
      });
    if (url.pathname.endsWith("/token"))
      return route.fulfill({
        json: {
          user: demo
            ? {
                id,
                email: "avery@example.test",
                user_metadata: { full_name: "Avery Lane" },
              }
            : { id },
          access_token,
          token_type: "bearer",
          refresh_token: "mock",
          expires_in: 3600,
        },
      });
    if (!url.pathname.startsWith("/rest/v1/"))
      return route.fulfill({ status: 204 });
    const result = await new Promise<{ status: number; body: string }>(
      (resolve, reject) => {
        const call = request(
          {
            socketPath: process.env.TEST_SOCKET,
            path: url.pathname.slice(8) + url.search,
            method: req.method(),
            headers: {
              authorization: req.headers().authorization,
              "content-type": "application/json",
            },
          },
          (res) => {
            let body = "";
            res.on("data", (chunk) => (body += chunk));
            res.on("end", () => resolve({ status: res.statusCode!, body }));
          },
        );
        call.on("error", reject);
        call.end(req.postData());
      },
    );
    if (
      lose &&
      (url.pathname.endsWith("save_run_change") ||
        url.pathname.endsWith("save_play_change")) &&
      result.status === 200
    ) {
      lose = false;
      return route.abort("failed");
    }
    return route.fulfill({ ...result, contentType: "application/json" });
  });
  return () => {
    lose = true;
  };
}
const tapSection = (p: Page, name: string) =>
  p.getByRole("link", { name, exact: true }).click();
test("two members share a run, recover a guest save and resolve RSVP conflicts", async ({
  page,
  browser,
}) => {
  test.skip(
    !process.env.TEST_SOCKET,
    "Use npm run test:integration for the isolated API",
  );
  test.setTimeout(60000);
  const other = await browser.newPage({
    viewport: { width: 375, height: 700 },
    timezoneId: "Asia/Tokyo",
    colorScheme: "dark",
  });
  other.setDefaultTimeout(5000);
  page.setDefaultTimeout(5000);
  const lose = await connect(page, 0);
  await connect(other, 1);
  await page.goto("./");
  await page.getByText("Continue with Google").click();
  await page.getByRole("link", { name: "Runs", exact: true }).click();
  await page
    .getByRole("button", { name: /20[0-9]{2}$/, expanded: false })
    .click();
  await page.getByLabel("Next month").click();
  await page.getByLabel("Previous month").click();
  await page.getByRole("link", { name: "Create run" }).click();
  await page.getByText("Choose time").click();
  await page.getByLabel("Start date").fill("2030-01-15");
  await page.getByLabel("Start time").fill("20:00");
  await page.getByRole("button", { name: "Set time" }).click();
  await page.getByText("Add location").click();
  await page.getByRole("searchbox", { name: "Location" }).fill("Court A");
  await page.context().setOffline(true);
  await expect(page.getByText(/offline/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Create run" })).toBeHidden();
  await page.context().setOffline(false);
  await expect(page.getByRole("searchbox", { name: "Location" })).toHaveValue(
    "Court A",
  );
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
  await page.getByText("Add Court A").click();
  await page.getByRole("button", { name: "Create run" }).click();
  await expect(
    page.getByRole("link", { name: "Attendance (0)" }),
  ).toBeVisible();
  await page.getByText("+ Add players").click();
  await page.getByLabel("Find player").fill("P1");
  await page.getByText("Add P1 as guest").click();
  lose();
  await page.getByText("Add 1 as Going").click();
  await expect(page.getByText(/Save unconfirmed/)).toBeVisible();
  await page.getByText("Add 1 as Going").click();
  await expect(
    page.getByRole("link", { name: "Attendance (1)" }),
  ).toBeVisible();
  await other.goto(page.url());
  await other.getByText("Continue with Google").click();
  await expect(
    other.getByRole("link", { name: "Attendance (1)" }),
  ).toBeVisible();
  await other.getByRole("link", { name: "Overview" }).click();
  await expect(other.locator(".when").getByText(/8:00/)).toBeVisible();
  await other.getByRole("link", { name: /Attendance/ }).click();
  await page.getByLabel("P1 · Going").click();
  await expect(
    page.getByRole("link", { name: "Attendance (0)" }),
  ).toBeVisible();
  await other.getByLabel("P1 · Out").click();
  await expect(other.getByText(/Someone changed/)).toBeVisible();
  await expect(other.getByLabel("P1 · Going")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await other.getByLabel("P1 · Maybe").click();
  await expect(other.getByLabel("P1 · Maybe")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await other.getByLabel("P1 · Going").click();
  await expect(
    other.getByRole("link", { name: "Attendance (1)" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Attendance (1)" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Players", exact: true }).click();
  await page.getByLabel("Search players").fill("P1");
  await page.getByRole("button", { name: "Manage P1", exact: true }).click();
  await page.getByText("Edit", { exact: true }).click();
  await page.getByLabel("Player name").fill("P2");
  await page.getByText("Save player").click();
  await expect(page.getByText("P2 · Guest")).toBeVisible();
  await other.reload();
  await expect(other.getByText(/P2 · Guest/)).toBeVisible();
  await other.getByRole("button", { name: "Manage run" }).click();
  await other.getByText("Cancel run", { exact: true }).click();
  await other.getByText("Cancel run", { exact: true }).click();
  await expect(other.getByRole("dialog")).toHaveCount(0);
  await other.getByRole("link", { name: "Overview" }).click();
  await expect(other.getByText("Cancelled", { exact: true })).toBeVisible();
  await expect(
    other.getByRole("link", { name: "Attendance (1)" }),
  ).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByLabel("Search players").fill("P2");
  await page.getByRole("button", { name: "Manage P2", exact: true }).click();
  await page.getByText("Archive", { exact: true }).click();
  await expect(page.getByText("No players found.")).toBeVisible();
  await page.getByLabel("Include archived").check();
  await page.getByText("Restore").click();
  await expect(page.getByText("Archive", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Home" }).click();
  await page.getByText("All runs").click();
  await page
    .getByText(/Run history/)
    .first()
    .click();
  await page.getByRole("button", { name: /Court A/ }).click();
  await page.getByRole("link", { name: /View run/ }).click();
  await expect(
    page.getByRole("link", { name: "Attendance (1)" }),
  ).toBeVisible();
  await page.route("**/rpc/run_snapshot", (route) =>
    route.fulfill({ contentType: "application/json", body: "null" }),
  );
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(page.getByText(/Access unavailable/)).toBeVisible();
  await expect(page.getByText(/P2 · Guest/)).toHaveCount(0);
  await other.close();
});

test("eleven players, independent games, recovery and shared corrections", async ({
  page,
  browser,
}) => {
  test.skip(!process.env.TEST_SOCKET, "Use test:integration");
  test.setTimeout(90000);
  const other = await browser.newPage({
    viewport: { width: 320, height: 640 },
    colorScheme: "dark",
  });
  const lose = await connect(page, 0);
  await connect(other, 1);
  await page.addInitScript(() => {
    const original = crypto.getRandomValues.bind(crypto);
    let n = 11;
    crypto.getRandomValues = (array) => {
      if (array instanceof Uint32Array && array.length === 1 && n > 1) {
        array[0] = --n;
        return array;
      }
      return original(array);
    };
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  const url = "./#/events/" + process.env.TEST_EVENT;
  const tap = (name: string, p = page) =>
    p.getByRole("button", { name, exact: true }).click();
  const game = (n: number) =>
    page.locator("article").filter({ hasText: "Game " + n + " ·" });
  const start = async () => {
    await tap("Add game");
    await page
      .locator("label")
      .filter({ hasText: "Side A" })
      .locator("select")
      .selectOption("1");
    await page
      .locator("label")
      .filter({ hasText: "Side B" })
      .locator("select")
      .selectOption("3");
  };
  await page.goto(url);
  await page.getByText("Continue with Google").click();
  await tapSection(page, "Teams");
  await tap("Generate teams");
  await expect(page.getByRole("button", { name: "Lock Ridge" })).toBeVisible();
  await tap("Save teams");
  await tap("Copy teams");
  await expect(page.getByLabel("Copy for Messenger")).toHaveValue(
    /Lake .*Court 05, Court 06, Court 07, Court 08/,
  );
  await tapSection(page, "Games");
  await start();
  await tap("Add to B");
  await expect(
    page.getByRole("button", { name: /Add Court/ }).first(),
  ).toHaveText("Add Court 05");
  await tap("Add Court 05");
  await tap("B wins");
  lose();
  await tap("Save game");
  await tap("Retry submission");
  await expect(game(1)).toContainText("Ridge won · No score");
  await start();
  await expect(
    page.getByRole("button", { name: "Remove Court 05 from B" }),
  ).toHaveCount(0);
  await tap("A wins");
  await page.getByText("Optional scores").click();
  await page.getByLabel("Score A").fill("11");
  await page.getByLabel("Score B").fill("11");
  await expect(page.getByRole("button", { name: "Save game" })).toBeDisabled();
  await page.getByLabel("Score B").fill("7");
  await other.goto(page.url());
  await other.getByText("Continue with Google").click();
  await tapSection(other, "Teams");
  await tap("Reshuffle", other);
  await tap("Save teams", other);
  await expect(other.getByText("Teams saved.")).toBeVisible();
  await tap("Refresh");
  await tap("Keep this lineup");
  await expect(
    page.getByRole("button", { name: "Remove Court 09 from B" }),
  ).toBeVisible();
  await page.context().setOffline(true);
  await expect(page.getByText(/offline/)).toBeVisible();
  await page.context().setOffline(false);
  await tap("Save game");
  await expect(game(2)).toContainText("11 – 7");
  await page.reload();
  await game(1).getByText("Actual lineups").click();
  await expect(game(1)).toContainText("Court 11, Court 05");
  await expect(game(2)).not.toContainText("Court 05");
  await game(1).getByText("Correct").click();
  await tap("Remove Court 05 from B");
  await tap("Add to B");
  await tap("Add Court 06");
  await tap("A wins");
  await page.getByText("Optional scores").click();
  await page.getByLabel("Score A").fill("11");
  await page.getByLabel("Score B").fill("9");
  page.once("dialog", (d) => d.accept());
  await tap("Save correction");
  await expect(game(1)).toContainText("11 – 9");
  page.once("dialog", (d) => d.accept());
  await game(1).getByText("Archive", { exact: true }).click();
  await expect(page.getByText("Games (1)")).toBeVisible();
  await tap("Archived games");
  await tap("Restore");
  await expect(page.getByText("Games (2)")).toBeVisible();
  await expect(game(1)).toContainText("Court 06");
  await tap("Add game");
  for (let i = 1; i <= 7; i++) {
    await tap(i <= 3 ? "Add to A" : "Add to B");
    await tap("Add Court 0" + i);
  }
  await tap("Add to A");
  await page.getByLabel("Find substitute").fill("Court 12");
  await tap("This game only");
  await tap("Remove Court 01 from A");
  await tap("B wins");
  await tap("Save game");
  await expect(game(3)).toContainText("Court 12");
  await expect(
    page.getByRole("link", { name: "Attendance (11)" }),
  ).toBeVisible();
  await tap("Add game");
  await tap("Add to A");
  await page.getByLabel("Find substitute").fill("Court 13");
  await tap("Confirm and add");
  await expect(
    page.getByRole("link", { name: "Attendance (12)" }),
  ).toBeVisible();
  await tap("Add to B");
  await tap("New guest");
  await page.getByLabel("Player name").fill("Extra guest");
  await tap("Create and confirm");
  await expect(
    page.getByRole("link", { name: "Attendance (13)" }),
  ).toBeVisible();
  await tap("Review complete");
  await tap("A wins");
  await tap("Save game");
  await expect(game(4)).toContainText("Extra guest");
  await tapSection(page, "Teams");
  await tap("Reconcile changes");
  for (const player of ["Court 13", "Extra guest"]) {
    await tap("Assign " + player);
    await tap("Move to Pine");
  }
  await tap("Save teams");
  await expect(page.getByText("Teams saved.")).toBeVisible();
  await tap("Distribution options");
  await tap("Manual");
  await page.getByLabel("Team count", { exact: true }).fill("2");
  await tap("Manual setup");
  await expect(page.getByText(/Short or oversized/)).toBeVisible();
  await tap("Save teams");
  await expect(page.getByText(/Saved revision 4/)).toBeVisible();
  await tap("Reshuffle");
  await tapSection(page, "Games");
  await tap("Add game");
  await expect(
    page.getByRole("button", { name: "Remove Court 01 from A" }),
  ).toBeVisible();
  await tap("B wins");
  await tap("Save game");
  await expect(game(5)).toContainText("As drawn");
  await tap("Add game");
  await tap("B wins");
  page.once("dialog", (d) => d.accept());
  await tap("Save game");
  await expect(game(6)).toContainText("Lake won");
  await tapSection(page, "Teams");
  await tap("Discard preview");
  // A recorder cannot overwrite a newer shared draw through a local move.
  await tap("Distribution options", other);
  await tap("Manual", other);
  await tap("Manual setup", other);
  await tap("Save teams", other);
  await expect(other.getByText(/Shared teams changed/)).toBeVisible();
  await other.getByRole("button", { name: "Court 01", exact: true }).click();
  await tap("Unassign", other);
  await tap("Assign Court 01", other);
  await tap("Move to Pine", other);
  await expect(
    other.getByRole("button", { name: "Save teams" }),
  ).toBeDisabled();
  await tap("Discard preview", other);
  await expect(other.getByText(/Saved revision 4/)).toBeVisible();
  for (const p of [page, other])
    expect(await p.evaluate(() => document.body.scrollWidth)).toBe(320);
  await other.close();
});

test("statistics range, navigation, refresh and corrections", async ({
  page,
  browser,
}) => {
  test.skip(!process.env.TEST_SOCKET, "Requires isolated PostgREST");
  test.setTimeout(65000);
  await page.emulateMedia({ colorScheme: "dark" });
  await connect(page, 0);
  const other = await browser.newPage();
  await connect(other, 1);
  const button = (name: string, p = page) =>
    p.getByRole("button", { name, exact: true });
  await page.goto("./#/stats");
  await page.getByText("Continue with Google").click();
  const board = page.getByRole("region", { name: "Player statistics" });
  await page.getByLabel("Date range").selectOption("All Time");
  await expect(board).toBeVisible();
  await page.getByLabel("Date range").selectOption("Custom Range");
  await page.getByLabel("Through").fill("2029-01-31");
  await page.getByLabel("From", { exact: true }).fill("2029-01-31");
  await expect(board.locator("tbody tr")).toHaveCount(5);
  const tab = (name: string) =>
    page.getByRole("navigation").getByRole("link", { name, exact: true });
  await tab("Players").click();
  await page.getByLabel("Search players").fill("Sample");
  await page.getByRole("link", { name: /Sample A/ }).click();
  await expect(page.getByRole("dialog")).toHaveAccessibleName(/Sample A/);
  await page.goBack();
  await expect(page.getByLabel("Search players")).toHaveValue("Sample");
  await tab("Stats").click();
  await expect(page.getByLabel("Through")).toHaveValue("2029-01-31");
  await expect(board.locator("tbody tr")).toHaveCount(5);
  await expect(board.locator("tbody tr").first()).toContainText("Sample E");
  await expect(board.locator("tbody")).toContainText("Provisional");
  await button("Qualified (10+)").click();
  await expect(board).toBeHidden();
  await button("All players").click();
  await button("Filters").click();
  await page.getByLabel("Individual games").fill("3");
  await page.getByLabel("Shared games").fill("2");
  await button("Apply").click();
  await button("Qualified (3+)").click();
  await expect(board.locator("tbody tr")).toHaveCount(3);
  await expect(board).not.toContainText("Provisional");
  await button("All players").click();
  await button("Sort by Games played").click();
  await expect(board.locator("tbody tr").first()).toContainText("Sample A");
  await button("Sort by Games played").click();
  await expect(board.locator("tbody tr").first()).toContainText("Sample D");
  await button("Sort by Games played").click();
  await page.getByLabel("Find a player").fill("Sample");
  const open = button("Profile for Sample A");
  await open.scrollIntoViewIfNeeded();
  const offset = await board.evaluate((el) => {
    el.scrollLeft = 160;
    return el.scrollLeft;
  });
  expect(offset).toBeGreaterThan(0);
  await expect(board.locator("tbody th").first()).toHaveCSS(
    "position",
    "sticky",
  );
  await open.click();
  const card = page.getByRole("dialog");
  await expect(card).toHaveAccessibleName(/Sample A/);
  await expect(card).toContainText("33.3%");
  await expect(card).not.toContainText("Provisional");
  await expect(card).toContainText("Last 3");
  await button("Performance").click();
  await button("Teammates").click();
  await expect(card).toContainText("+50.0");
  await expect(card).toContainText("Without includes games against");
  await expect(button("Previous")).toBeDisabled();
  expect(
    await card.evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBeTruthy();
  const swipe = async (x: number, y: number, selector = "h2") =>
    card
      .locator(selector)
      .first()
      .evaluate(
        (el, [x, y]) => {
          const point = (x: number, y: number) =>
            new Touch({ identifier: 1, target: el, clientX: x, clientY: y });
          el.dispatchEvent(
            new TouchEvent("touchstart", {
              touches: [point(170, 200)],
              bubbles: true,
            }),
          );
          el.dispatchEvent(
            new TouchEvent("touchend", {
              changedTouches: [point(x, y)],
              bubbles: true,
            }),
          );
        },
        [x, y],
      );
  await swipe(50, 200, ".stat-scroll");
  await swipe(160, 70);
  await expect(card).toHaveAccessibleName(/Sample A/);
  await card.evaluate((el) => (el.scrollTop = 300));
  await swipe(45, 210);
  await expect(card).toHaveAccessibleName(/Sample B/);
  expect(await card.evaluate((el) => el.scrollTop)).toBe(0);
  await swipe(280, 210);
  await expect(card).toHaveAccessibleName(/Sample A/);
  await page.keyboard.press("ArrowRight");
  await expect(card).toHaveAccessibleName(/Sample B/);
  await button("Previous").click();
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await expect(open).toBeFocused();
  expect(await board.evaluate((el) => el.scrollLeft)).toBe(offset);
  await expect(page.getByLabel("Find a player")).toHaveValue("Sample");
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
  await open.click();
  const deep = page.url();
  await page.goBack();
  await expect(card).toBeHidden();
  await other.goto("./#/events/" + process.env.STATS_EVENT);
  await other.getByText("Continue with Google").click();
  await tapSection(other, "Games");
  const game = other.locator("article").filter({ hasText: "Game 2 ·" });
  await game.getByText("Correct").click();
  await button("A wins", other).click();
  other.once("dialog", (d) => d.accept());
  await button("Save correction", other).click();
  await expect(game).toContainText("A won");
  const gameLink = game.getByRole("link", { name: "Game link" });
  await gameLink.click();
  await expect(other).toHaveURL(/#\/runs\/[^/]+\/games\/[^/]+$/);
  await other.reload();
  await expect(game.locator("details")).toHaveAttribute("open", "");
  await button("Refresh").click();
  const row = board.locator("tbody tr").filter({ hasText: "Sample A" });
  await expect(row).toContainText("66.7%");
  other.once("dialog", (d) => d.accept());
  await game.getByText("Archive", { exact: true }).click();
  await expect(other.getByText("Games (2)")).toBeVisible();
  await button("Refresh").click();
  await expect(row).toContainText("50.0%");
  await other.reload();
  await expect(game.getByText("Restore")).toBeVisible();
  await button("Restore", other).click();
  await expect(other.getByText("Games (3)")).toBeVisible();
  await button("Refresh").click();
  await expect(row).toContainText("66.7%");
  await other.close();
  await tab("Players").click();
  await expect(page.getByLabel("Search players")).toHaveValue("Sample");
  await tab("Stats").click();
  await expect(page.getByLabel("Find a player")).toHaveValue("Sample");
  await expect(button("Qualified (3+)")).toBeVisible();
  await page.getByLabel("From", { exact: true }).fill("2029-01-30");
  await page.getByLabel("Through").fill("2029-01-30");
  await expect(page.getByText("No games in this range.")).toBeVisible();
  await page.goto(deep);
  await page.reload();
  await expect(card).toHaveAccessibleName(/Sample A/);
  await page.context().setOffline(true);
  await expect(card).toBeHidden();
  await page.context().setOffline(false);
  await expect(card).toHaveAccessibleName(/Sample A/);
  await button("Close").click();
  await page.route("**/rpc/stats_snapshot", (r) => r.abort("failed"), {
    times: 1,
  });
  await button("Refresh").click();
  await expect(page.getByText(/Statistics unavailable/)).toBeVisible();
  await button("Retry").click();
  await expect(board).toBeVisible();
  await page.route("**/rpc/run_snapshot", (r) =>
    r.fulfill({ contentType: "application/json", body: "null" }),
  );
  await button("Refresh").click();
  await expect(page.getByText(/Access unavailable/)).toBeVisible();
  await expect(board).toHaveCount(0);
});

test("large mobile history opens in batches", async ({ page }) => {
  test.skip(!process.env.TEST_SOCKET, "Requires isolated PostgREST");
  await connect(page, 0);
  const players = Array.from({ length: 8 }, (_, i) => ({
    id: "P" + i,
    display_name: "Scale " + (i + 1),
    roster_type: "regular",
    archived_at: null,
  }));
  const ids = players.map((p) => p.id);
  const games = Array.from({ length: 1100 }, (_, i) => ({
    id: "G" + i,
    event_id: "run",
    sequence: i + 1,
    version: 1,
    winner_side: i % 2 ? "A" : "B",
    score_a: null,
    score_b: null,
    a: ids.slice(0, 4),
    b: ids.slice(4),
  }));
  let start = 0;
  await page.route("**/rpc/stats_snapshot", (route) => {
    start = Date.now();
    return route.fulfill({
      json: {
        group_id: "10000000-0000-4000-8000-000000000001",
        players,
        games,
        events: [
          {
            id: "run",
            starts_at: "2030-01-01T00:00:00Z",
            title: "Scale",
            status: "completed",
          },
        ],
      },
    });
  });
  await page.goto("./#/stats");
  await page.getByText("Continue with Google").click();
  const open = page.getByRole("button", { name: "Profile for Scale 1" });
  await expect(open).toBeVisible();
  const ready = Date.now();
  await open.click();
  const card = page.getByRole("dialog");
  await expect(card.getByRole("article")).toHaveCount(25);
  console.log(
    "1100 games: synthetic response to board, profile interaction (ms)",
    ready - start,
    Date.now() - ready,
  );
  await card.getByRole("button", { name: "Older games" }).click();
  await expect(card.getByRole("article")).toHaveCount(50);
  await page.setViewportSize({ width: 800, height: 900 });
  await page.emulateMedia({ colorScheme: "light" });
  await page.keyboard.press("ArrowRight");
  await expect(card).toHaveAccessibleName(/Scale 2/);
  await page.keyboard.press("Escape");
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/rpc/stats_snapshot",
    async (route) => {
      await held;
      await route.fulfill({
        json: {
          group_id: "10000000-0000-4000-8000-000000000001",
          games: [],
          events: [],
          players: [],
        },
      });
    },
    { times: 1 },
  );
  const range = page.getByLabel("Date range");
  const pending = page.waitForRequest("**/rpc/stats_snapshot");
  await range.selectOption("This Month");
  const old = await pending;
  await range.selectOption("All Time");
  await expect(open).toBeVisible();
  release();
  await (await old.response())!.finished();
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  await expect(open).toBeVisible();
});

for (const theme of ["dark", "light"])
  test(
    "Run Mode " + theme + " · 11 players, 3 games, substitution and pickup",
    async ({ page }) => {
      test.skip(!process.env.TEST_SOCKET, "Use test:integration");
      test.setTimeout(60000);
      const lose = await connect(page, 0);
      await page.addInitScript(
        (theme) =>
          localStorage.setItem(
            "dynasty.appearance.v1",
            JSON.stringify({ theme, reduced: true }),
          ),
        theme,
      );
      await page.setViewportSize({ width: 390, height: 844 });
      const snap = async (name: string) => {
        await page.mouse.move(0, 0);
        await page.evaluate(async () => {
          await document.fonts.ready;
          window.scrollTo(0, 0);
        });
        expect(await page.evaluate(() => document.body.scrollWidth)).toBe(
          page.viewportSize()!.width,
        );
        if (process.env.D6_SCREENSHOTS)
          await page.screenshot({
            path:
              process.env.D6_SCREENSHOTS + "/d6-" + name + "-" + theme + ".png",
          });
      };
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      const tap = (name: string) => button(name).click({ timeout: 4000 });
      await page.goto("./#/runs/" + process.env["COURT_" + theme] + "?court");
      await page.getByText("Continue with Google").click();
      await expect(button("Start game")).toBeVisible();
      await expect(page.getByRole("navigation")).toHaveCount(0);
      await snap("match");
      await tap("Start game");
      await snap("live");
      await tap("Substitute Jay");
      await snap("sub");
      await page.locator(".candidate").filter({ hasText: "Aman" }).click();
      await expect(page.getByText("Also played · Jay")).toBeVisible();
      await snap("credit");
      await tap("Open scoreboard");
      for (let i = 0; i < 4; i++) {
        await tap("Pine plus 2");
        await tap("Lake plus 2");
      }
      await tap("Pine plus 1");
      await tap("Lake plus 2");
      await tap("Undo");
      await page.reload();
      await expect(page.locator(".score-grid strong")).toHaveText(["09", "08"]);
      await page.getByRole("link", { name: "Run", exact: true }).click();
      await expect(page).toHaveURL(/#\/runs\/[^?]+$/);
      await page.getByRole("navigation").getByText("Players").click();
      const resume = page
        .locator(".tab-dock")
        .getByRole("link", { name: "Resume run" });
      await expect(resume).toHaveAttribute("href", /\?court$/);
      await expect(page.getByLabel("Search players")).toBeVisible();
      await snap("resume");
      await resume.click();
      await expect(page.locator(".score-grid strong")).toHaveText(["09", "08"]);
      await snap("score");
      await tap("Swap sides");
      await expect(page.locator(".score-grid strong")).toHaveText(["08", "09"]);
      await tap("Swap sides");
      await page.setViewportSize({ width: 844, height: 390 });
      await snap("landscape");
      await tap("Spectator view");
      await snap("spectator");
      await tap("Scorekeeper");
      await page.setViewportSize({ width: 390, height: 844 });
      await tap("Pine plus 2");
      await tap("Record result");
      await expect(
        page.getByText(/Pine · Aman, Sam, Leo, Ben, Jay/),
      ).toBeVisible();
      await snap("result");
      lose();
      await tap("Save result");
      await tap("Retry submission");
      await expect(page.getByText("Game 1 saved")).toBeVisible();
      await expect(button("+ Pickup Ridge")).toBeVisible();
      await expect(button("+ Pickup Pine")).toHaveCount(0);
      await snap("next");
      await tap("+ Pickup Ridge");
      await tap("Cancel");
      await expect(page.getByText("Game 1 saved")).toBeVisible();
      await tap("+ Pickup Ridge");
      await snap("pickup");
      await page.locator(".candidate").filter({ hasText: "Eva" }).click();
      for (const name of ["Jay", "Aman", "Eva"])
        await expect(button("Replace " + name)).toBeVisible();
      await tap("Start game");
      await tap("Record result");
      await tap("Ridge wins");
      await snap("winner");
      await tap("Save result");
      await expect(page.getByText("Game 2 saved")).toBeVisible();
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
      await expect(button("Save result")).toBeDisabled();
      await page.getByLabel("Pine score").fill("7");
      await tap("Lake wins");
      await tap("Save result");
      await expect(page.getByText("Game 3 saved")).toBeVisible();
    },
  );

for (const theme of ["dark", "light"])
  test(
    "D7 " +
      theme +
      " recap, exports, correction, archive, restore and missed game",
    async ({ page }) => {
      test.skip(!process.env.TEST_SOCKET, "Use test:integration");
      test.setTimeout(60000);
      await connect(page, 0);
      await page.addInitScript(
        (theme) =>
          localStorage.setItem(
            "dynasty.appearance.v1",
            JSON.stringify({ theme, reduced: true }),
          ),
        theme,
      );
      await page.setViewportSize({ width: 390, height: 844 });
      const out = process.env.D7_SCREENSHOTS;
      const snap = async (name: string, standings = false) => {
        await page.mouse.move(0, 0);
        await page.evaluate(async () => {
          await document.fonts.ready;
          window.scrollTo(0, 0);
        });
        if (standings)
          await page
            .locator(".recap table")
            .evaluate((el) =>
              el.parentElement
                ?.querySelector(".recap-actions")
                ?.scrollIntoView({ block: "start" }),
            );
        expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
        if (out)
          await page.screenshot({
            path: out + "/d7-" + name + "-" + theme + ".png",
          });
      };
      const tap = (name: string) =>
        page
          .getByRole("button", { name, exact: true })
          .click({ timeout: 4000 });
      const section = (name: string) => tapSection(page, name);
      const check = async (record: string, streak: string, rank: string) => {
        const rows = page.locator(".recap tbody tr");
        await expect(rows).toHaveCount(8);
        const jay = rows.filter({ hasText: "Jay" });
        await expect(jay).toContainText(record);
        await expect(jay.locator("td").last()).toHaveText(streak);
        await expect(
          rows.filter({ hasText: "Eva" }).locator("td").first(),
        ).toHaveText(rank);
        await expect(page.locator(".team-record").first()).toContainText(
          record,
        );
      };
      const graphic = async (name: string, height = 1350) => {
        const img = page.getByRole("dialog").locator("img");
        await expect(img).toBeVisible({ timeout: 20000 });
        await expect
          .poll(() =>
            img.evaluate((el: HTMLImageElement) => [
              el.naturalWidth,
              el.naturalHeight,
            ]),
          )
          .toEqual([1080, height]);
        await snap(name);
        const download = page.waitForEvent("download");
        await page.getByRole("link", { name: "Save image" }).click();
        const file = await download;
        if (out)
          await file.saveAs(out + "/share-" + name + "-" + theme + ".png");
      };
      await page.goto("./#/runs/" + process.env["RECAP_" + theme]);
      await page.getByText("Continue with Google").click();
      await check("3–0", "3W", "4");
      await snap("group");
      await snap("standings", true);
      await tap("Share recap");
      await graphic("summary");
      await page
        .getByLabel("Graphic", { exact: true })
        .selectOption({ label: "Top five" });
      await graphic("top");
      await tap("Close");
      await page.getByLabel("Player recap").selectOption({ label: "Jay" });
      await expect(page.getByText("Game by game")).toBeVisible();
      await snap("player");
      await tap("Share performance");
      await graphic("personal", 1920);
      await tap("Close");
      await section("Games");
      const game = page
        .locator(".history-game")
        .filter({ hasText: "Game 4 ·" });
      await expect(game).toContainText("No score");
      await snap("history");
      await tap("Newest first ↓");
      await expect(page.locator(".history-game").first()).toContainText(
        "Game 1 ·",
      );
      await tap("Oldest first ↑");
      await page
        .locator(".history-game")
        .filter({ hasText: "Game 3 ·" })
        .getByText("Correct")
        .click();
      await expect(page.getByLabel("Score A")).toHaveValue("11");
      await snap("scored");
      page.once("dialog", (d) => d.accept());
      await tap("Discard game");
      await game.locator("summary").click();
      await expect(game).toContainText("Jay, Sam, Leo");
      await snap("expanded");
      await game.getByText("Correct").click();
      await tap("B wins");
      await snap("edit");
      page.once("dialog", (d) => d.dismiss());
      await tap("Save correction");
      await expect(page.getByText("Correct Game 4")).toBeVisible();
      page.once("dialog", (d) => d.accept());
      await tap("Save correction");
      await expect(game).toContainText("Lake won");
      await section("Overview");
      await check("2–1", "1L", "1");
      await snap("corrected", true);
      await section("Games");
      page.once("dialog", (d) => d.accept());
      await game.getByText("Archive", { exact: true }).click();
      await expect(page.getByText("Games (3)")).toBeVisible();
      await section("Overview");
      await check("2–0", "2W", "4");
      await snap("after-archive", true);
      await section("Games");
      await tap("Archived games");
      await expect(game.getByText("Restore")).toBeVisible();
      await snap("archive");
      await tap("Restore");
      await expect(page.getByText("Games (4)")).toBeVisible();
      await section("Overview");
      await check("2–1", "1L", "1");
      await snap("restored", true);
      await section("Games");
      await expect(game).toContainText("No score");
      await tap("Add game");
      for (const [side, slot] of [
        ["A", "3"],
        ["B", "1"],
      ])
        await page
          .locator("label")
          .filter({ hasText: "Side " + side })
          .locator("select")
          .selectOption(slot);
      await tap("A wins");
      await snap("missed");
      await tap("Save game");
      await expect(page.getByText("Games (5)")).toBeVisible();
      await section("Overview");
      await check("2–2", "2L", "1");
      await page.goto("./#/runs/" + process.env.EMPTY_RECAP);
      await expect(page.locator(".recap h2")).toHaveText("No games recorded");
      await expect(
        page.getByRole("button", { name: "Share recap" }),
      ).toHaveCount(0);
      await snap("empty");
    },
  );

for (const theme of ["dark", "light"])
  test(
    "D8 " + theme + " directory, player performance and earned history",
    async ({ page }) => {
      test.skip(!process.env.TEST_SOCKET, "Use test:integration");
      await connect(page, 0);
      await page.addInitScript(
        (theme) =>
          localStorage.setItem(
            "dynasty.appearance.v1",
            JSON.stringify({ theme, reduced: true }),
          ),
        theme,
      );
      await page.setViewportSize({ width: 390, height: 844 });
      const dialog = page.getByRole("dialog");
      const snap = async (name: string) => {
        await page.mouse.move(0, 0);
        await page.evaluate(async () => {
          await document.fonts.ready;
          window.scrollTo(0, 0);
          const el = document.querySelector("dialog[open]");
          if (el) el.scrollTop = 0;
        });
        expect(
          await page.evaluate(() => {
            const el = document.querySelector("dialog[open]") ?? document.body;
            return el.scrollWidth <= el.clientWidth;
          }),
        ).toBeTruthy();
        if (process.env.D8_SCREENSHOTS)
          await page.screenshot({
            path:
              process.env.D8_SCREENSHOTS + "/d8-" + name + "-" + theme + ".png",
          });
      };
      const tap = (name: string) =>
        page
          .getByRole("button", { name, exact: true })
          .click({ timeout: 4000 });
      await page.goto("./#/players");
      await page.getByText("Continue with Google").click();
      await expect(
        page.locator(".directory-grid").filter({ hasText: "Alex Vale" }),
      ).toContainText("64.3%");
      await snap("directory");
      await page.getByRole("button", { name: /^Guests / }).click();
      await expect(page.getByText("Casey West · Guest")).toBeVisible();
      await snap("guests");
      await page.getByRole("button", { name: /^All / }).click();
      await page
        .getByLabel("Sort players")
        .selectOption({ label: "Games played" });
      await page.getByLabel("Search players").fill("Alex");
      await snap("search");
      await tap("Manage Alex Vale");
      await snap("manage");
      await tap("Manage Alex Vale");
      await page.getByRole("link", { name: /Alex Vale/ }).click();
      await expect(dialog).toContainText("9 W");
      await snap("overview");
      await tap("Performance");
      await snap("individual");
      await dialog.getByLabel("Trend window").selectOption("recent");
      await expect(dialog.locator(".career")).toHaveText("70.0%");
      await snap("recent");
      await tap("Teammates");
      await expect(
        dialog.getByText("Most wins with").locator(".."),
      ).toContainText("Blair Hill");
      await expect(
        dialog.getByText("Best chemistry", { exact: true }).locator(".."),
      ).toContainText("Casey West");
      await snap("teammates");
      await tap("Opponents");
      await expect(
        dialog.getByText("Most wins against").locator(".."),
      ).toContainText("Casey West");
      await expect(
        dialog.getByText("Highest win rate against").locator(".."),
      ).toContainText("Blair Hill");
      await snap("opponents");
      await dialog.getByText("About these highlights").click();
      await expect(dialog.getByText("Highest win rate against")).toBeVisible();
      await snap("info");
      await tap("Legacy");
      await expect(
        dialog.getByRole("link", { name: /First win/ }),
      ).toHaveAttribute("href", /games\//);
      await snap("legacy");
      await tap("Overview");
      await tap("Edit player");
      await expect(dialog.locator("input[type=file]")).toHaveCount(0);
      await snap("editor");
      await tap("Close editor");
      await tap("Close");
      await page.getByLabel("Search players").fill("");
      await tap("Compare ⇄");
      await page.getByRole("button", { name: /^Alex Vale/ }).click();
      await page.getByRole("button", { name: /^Blair Hill/ }).click();
      await snap("select");
      await tap("Compare players →");
      await tap("Together");
      await expect(page.locator(".pair-summary")).toContainText("5 W");
      await expect(page.locator(".pair-summary")).toContainText("4–1");
      await snap("pair");
      await tap("‹ Players");
      await tap("Cancel");
      await page.getByRole("link", { name: /Casey West/ }).click();
      await expect(dialog).toContainText("Guest");
      await snap("guest");
      await dialog.getByRole("button", { name: "Compare ⇄" }).click();
      await dialog
        .getByLabel("Compare with")
        .selectOption({ label: "Alex Vale" });
      await tap("Against");
      await expect(page.locator(".duel")).toContainText("9 meetings");
      await tap("‹ Profile");
      await tap("Close");
      await page.getByLabel("Search players").fill("Court 14");
      await page.getByRole("link", { name: /Court 14/ }).click();
      await expect(dialog).toContainText("No results");
      await snap("empty");
    },
  );

for (const theme of ["dark", "light"])
  test(
    "D9 " + theme + " Toronto seasons, comparisons, matrix and shared samples",
    async ({ page }) => {
      test.skip(!process.env.TEST_SOCKET, "Use test:integration");
      page.setDefaultTimeout(4500);
      await connect(page, 0);
      await page.addInitScript(
        (theme) =>
          localStorage.setItem(
            "dynasty.appearance.v1",
            JSON.stringify({ theme, reduced: true }),
          ),
        theme,
      );
      await page.setViewportSize({ width: 390, height: 844 });
      const snap = async (name: string) => {
        await page.mouse.move(0, 0);
        await page.evaluate(async () => {
          await document.fonts.ready;
          const modal = document.querySelector("dialog[open]");
          if (modal) modal.scrollTop = 0;
          else window.scrollTo(0, 0);
        });
        expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
        if (process.env.D9_SCREENSHOTS)
          await page.screenshot({
            path:
              process.env.D9_SCREENSHOTS + "/d9-" + name + "-" + theme + ".png",
          });
      };
      const tap = (name: string) =>
        page
          .getByRole("button", { name, exact: true })
          .click({ timeout: 4000 });
      await page.goto("./#/stats");
      await page.getByText("Continue with Google").click();
      const date = page.getByLabel("Date range");
      await expect(date).toHaveValue("This Year");
      await date.selectOption({ label: "2034 Season" });
      const board = page.getByRole("region", { name: "Player statistics" });
      const ari = board.locator("tbody tr").filter({ hasText: "Ari" });
      await expect(ari).toContainText("66.7%");
      await expect(ari.locator("td").first()).toHaveText("12");
      await expect(board).toContainText("Provisional");
      await snap("standings");
      await tap("Qualified (10+)");
      await expect(board).not.toContainText("Jules");
      await snap("qualified");
      await tap("All players");
      const filters = page.locator(".filter-open");
      await filters.click();
      await page.getByLabel("Individual games").fill("13");
      await page.keyboard.press("Escape");
      await expect(filters).toBeFocused();
      await filters.click();
      await expect(page.getByLabel("Individual games")).toHaveValue("13");
      await tap("Cancel");
      await filters.click();
      await expect(page.getByLabel("Individual games")).toHaveValue("10");
      await page.getByLabel("Individual games").fill("13");
      await tap("Apply");
      await expect(ari).toContainText("Provisional");
      await filters.click();
      await page
        .getByLabel("Location", { exact: true })
        .selectOption("West Court");
      await page.getByLabel("Recorded lineup size").selectOption("4 v 5");
      await snap("filters");
      await tap("Apply");
      await expect(ari.locator("td").first()).toHaveText("3");
      await expect(filters).toContainText("3");
      await snap("active");
      await filters.click();
      await tap("Reset");
      await tap("Apply");
      await expect(ari.locator("td").first()).toHaveText("12");
      await tap("Chemistry");
      await snap("chemistry");
      await tap("Trios");
      await snap("trios");
      await tap("4s");
      await tap("5s");
      await snap("fives");
      await tap("Duos");
      await tap("View matrix →");
      await snap("matrix");
      const scroll = await page.evaluate(() => {
        window.scrollTo(0, 110);
        return window.scrollY;
      });
      expect(scroll).toBeGreaterThan(0);
      await page.getByRole("button", { name: /Ari with Bo / }).click();
      const comparison = page.locator(".pair-summary");
      await expect(page.locator(".duel")).toBeVisible();
      await expect(comparison).toContainText("7 games · 71.4%");
      await expect(comparison).toContainText("+11.4 pp");
      await snap("together");
      await page.getByText("Shared games (7)").click();
      await expect(comparison).toContainText("No score");
      await page.locator(".meeting-log").scrollIntoViewIfNeeded();
      if (process.env.D9_SCREENSHOTS)
        await page.screenshot({
          path: process.env.D9_SCREENSHOTS + "/d9-history-" + theme + ".png",
        });
      const clem = comparison.locator(".mate-row").filter({ hasText: "Clem" });
      await expect(clem.locator("b")).toHaveText(["12", "7"]);
      await clem.scrollIntoViewIfNeeded();
      if (process.env.D9_SCREENSHOTS)
        await page.screenshot({
          path: process.env.D9_SCREENSHOTS + "/d9-common-" + theme + ".png",
        });
      await tap("Individual");
      await snap("individual");
      await tap("Against");
      await expect(comparison).toContainText("5 meetings");
      await snap("against");
      await tap("Change players ⇄");
      await snap("change");
      await page.getByLabel("Player 2").selectOption({ label: "Clem" });
      await tap("Compare");
      await expect(comparison.locator("h2")).toContainText("Clem");
      await page
        .getByLabel("Comparison period")
        .selectOption({ label: "2033 Season" });
      await expect(comparison).toContainText("No opposing games");
      await tap("‹ Chemistry");
      await expect(
        page.getByRole("region", { name: "Duo matrix" }),
      ).toBeVisible();
      await expect(date).toHaveValue("2034");
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scroll);
      await page.goForward();
      await expect(comparison.locator("h2")).toContainText("Clem");
      await expect(page.getByLabel("Comparison period")).toHaveValue(
        "2033 Season",
      );
      await expect(comparison).toContainText("No opposing games");
      await page.goBack();
      await page.getByRole("button", { name: /Ari with Bo / }).click();
      await page.getByText("Shared games (7)").click();
      const link = comparison.locator(".meeting-log a").last();
      await link.scrollIntoViewIfNeeded();
      const offset = await page.locator(".duel").evaluate((el) => el.scrollTop);
      expect(offset).toBeGreaterThan(0);
      await link.click();
      await expect(page).toHaveURL(/runs\/.*games\//);
      await page.goBack();
      await expect(link).toBeVisible();
      await expect
        .poll(() => page.locator(".duel").evaluate((el) => el.scrollTop))
        .toBe(offset);
      await page.goBack();
      await expect(page.locator(".duel")).toHaveCount(0);
      await expect(
        page.getByRole("region", { name: "Duo matrix" }),
      ).toBeVisible();
      await tap("Rivalries");
      await snap("rivalries");
      await tap("Records");
      await snap("records");
      await tap("Trends");
      await snap("trends");
      await tap("Standings");
      await date.selectOption({ label: "2033 Season" });
      await expect(ari.locator("td").first()).toHaveText("1");
      await date.selectOption({ label: "2034 Season" });
      await expect(ari.locator("td").first()).toHaveText("12");
      await page.setViewportSize({ width: 320, height: 640 });
      expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
    },
  );

for (const theme of ["dark", "light"])
  test(
    "D10 " + theme + " personal preferences, saved run and reset",
    async ({ page }) => {
      test.skip(!process.env.TEST_SOCKET, "Use test:integration");
      page.setDefaultTimeout(4500);
      await page.setViewportSize({ width: 390, height: 844 });
      await connect(page, 0, true);
      await page.addInitScript(
        (theme) =>
          localStorage.setItem(
            "dynasty.appearance.v1",
            JSON.stringify({ theme, reduced: true }),
          ),
        theme,
      );
      const tap = (name: string) =>
        page.getByRole("button", { name, exact: true }).click();
      const snap = async (name: string) => {
        await page.mouse.move(0, 0);
        await page.evaluate(async () => {
          await document.fonts.ready;
        });
        expect(
          await page.evaluate(() => {
            const el = document.querySelector("dialog[open]") ?? document.body;
            return el.scrollWidth <= el.clientWidth;
          }),
        ).toBeTruthy();
        if (process.env.D10_SCREENSHOTS)
          await page.screenshot({
            path:
              process.env.D10_SCREENSHOTS +
              "/d10-" +
              name +
              "-" +
              theme +
              ".png",
          });
      };
      const field = (name: string) =>
        page.getByRole("dialog").getByLabel(name, { exact: true });
      await page.goto("./#/runs");
      await page.getByText("Continue with Google").click();
      await expect(page.getByRole("navigation")).toBeVisible();
      await tap("Account settings");
      await expect(
        page.getByRole("button", { name: /Group Administration/ }),
      ).toBeDisabled();
      await expect(page.getByText("Avery Lane")).toBeVisible();
      await snap("settings");
      await page.getByText("View account ›").click();
      await expect(page.getByText("No linked player")).toBeVisible();
      await expect(page.getByText("avery@example.test")).toBeVisible();
      await snap("account");
      await tap("Back to settings");
      await tap("Appearance");
      await expect(field("Reduce motion")).toBeChecked();
      await snap("appearance");
      await tap("Back to settings");
      await tap("Basketball preferences");
      await snap("basketball");
      await field("Team size").selectOption("3");
      await field("Run duration").selectOption("90");
      await field("Team generation").selectOption("manual");
      await field("Scoring").selectOption("twos");
      await field("Rotation").selectOption("waiting");
      await snap("custom");
      await page.setViewportSize({ width: 320, height: 640 });
      await snap("narrow");
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(
        "./#/runs/new?day=" + (theme === "dark" ? "2040-01-01" : "2040-01-02"),
      );
      await page.reload();
      await page.getByText("Choose time").click();
      await page.getByLabel("Start time").fill("18:00");
      await expect(page.getByLabel("End time")).toHaveValue("19:30");
      await tap("Set time");
      await page.getByText("3v3").filter({ visible: true }).click();
      await expect(page.getByLabel("Target team size")).toHaveValue("3");
      await expect(
        page.getByLabel("Team generation", { exact: true }),
      ).toHaveValue("manual");
      await expect(page.getByLabel("Scoring", { exact: true })).toHaveValue(
        "twos",
      );
      await tap("Done");
      await tap("Create run");
      await expect(page.getByLabel("Manage run")).toBeVisible();
      await tap("Account settings");
      await tap("Basketball preferences");
      await tap("Reset defaults");
      await expect(field("Team size")).toHaveValue("4");
      await tap("Back to settings");
      await tap("Close settings");
      await page.reload();
      await page.getByLabel("Manage run").click();
      await page.getByText("Edit run").click();
      await page.getByText("3v3").filter({ visible: true }).click();
      await expect(page.getByLabel("Target team size")).toHaveValue("3");
      await tap("Done");
      await page.getByLabel("Close booking").click();
      await tapSection(page, "Teams");
      await expect(
        page.getByRole("button", { name: /^Manual$/, pressed: true }),
      ).toBeVisible();
    },
  );
