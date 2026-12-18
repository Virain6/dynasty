import { request } from "node:http";
import { test, expect, type Page } from "@playwright/test";

// Only Google is simulated. Forward the browser's actual REST calls to the
// test server on its private Unix socket, never a configured project.
async function connect(page: Page, index: number) {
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
          user: { id },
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
  const lose = await connect(page, 0);
  await connect(other, 1);
  await page.goto("./");
  await page.getByText("Continue with Google").click();
  await page.getByRole("link", { name: "Events", exact: true }).click();
  await page.getByLabel("Next month").click();
  await page.getByLabel("Previous month").click();
  await page.getByText("Create event").click();
  await page.getByLabel("Start date").fill("2030-01-15");
  await page.getByLabel("Start time").fill("20:00");
  await page.getByLabel("Location").fill("Court A");
  await page.context().setOffline(true);
  await expect(page.getByText(/offline/)).toBeVisible();
  await expect(page.getByText("Save event")).toBeHidden();
  await page.context().setOffline(false);
  await expect(page.getByLabel("Location")).toHaveValue("Court A");
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
  await page.getByText("Save event").click();
  await expect(page.getByText("Attendance (0)")).toBeVisible();
  await page.getByText("Add players").click();
  await page.getByLabel("Find player").fill("P1");
  await page.getByText("Create player", { exact: false }).click();
  lose();
  await page.getByText("Create and confirm").click();
  await expect(page.getByText(/Save unconfirmed/)).toBeVisible();
  await page.getByText("Create and confirm").click();
  await expect(page.getByText("Attendance (1)")).toBeVisible();
  await other.goto(page.url());
  await other.getByText("Continue with Google").click();
  await expect(other.getByText("Attendance (1)")).toBeVisible();
  await expect(other.getByText(/8:00/)).toBeVisible();
  await other.getByText("Manage attendance").click();
  await page.getByRole("button", { name: /P1.*Remove/ }).click();
  await expect(page.getByText("Attendance (0)")).toBeVisible();
  await other.getByLabel("Response for P1").selectOption("no");
  await expect(other.getByText(/Someone changed/)).toBeVisible();
  await expect(other.getByLabel("Response for P1")).toHaveValue("pending");
  await other.getByLabel("Response for P1").selectOption("maybe");
  await expect(other.getByLabel("Response for P1")).toHaveValue("maybe");
  await other.getByLabel("Response for P1").selectOption("yes");
  await expect(other.getByText("Attendance (1)")).toBeVisible();
  await page.getByText("Refresh").click();
  await expect(page.getByText("Attendance (1)")).toBeVisible();
  await page.getByText("Stats", { exact: true }).click();
  await page.getByLabel("Search players").fill("P1");
  await page.getByText("Edit", { exact: true }).click();
  await page.getByLabel("Player name").fill("P2");
  await page.getByText("Save player").click();
  await expect(page.getByText("P2 · Guest")).toBeVisible();
  await other.reload();
  await expect(other.getByText(/P2 · Guest/)).toBeVisible();
  await other.getByText("Edit event").click();
  await other.getByLabel("Status").selectOption("cancelled");
  other.once("dialog", (d) => d.accept());
  await other.getByText("Save event").click();
  await expect(other.getByText(/Cancelled · Target/)).toBeVisible();
  await expect(other.getByText("Attendance (1)")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByLabel("Search players").fill("P2");
  await page.getByText("Archive", { exact: true }).click();
  await expect(page.getByText("No players found.")).toBeVisible();
  await page.getByLabel("Include archived").check();
  await page.getByText("Restore").click();
  await expect(page.getByText("Archive", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Home" }).click();
  await page.getByRole("link", { name: /Court A/ }).click();
  await expect(page.getByText("Attendance (1)")).toBeVisible();
  await page.route("**/rpc/run_snapshot", (route) =>
    route.fulfill({ contentType: "application/json", body: "null" }),
  );
  await page.getByText("Refresh").click();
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
  await page.getByText(/Team builder · 11/).press("Enter");
  await tap("Generate teams");
  await expect(page.getByText("Team 3 (3)")).toBeVisible();
  await tap("Save teams");
  await tap("Copy teams");
  await expect(page.getByLabel("Copy for Messenger")).toHaveValue(
    /Team 2 .*Court 05, Court 06, Court 07, Court 08/,
  );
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
  await expect(game(1)).toContainText("B won · —");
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
  await other.getByText(/Team builder · 11/).click();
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
  await expect(page.getByText("Attendance (11)")).toBeVisible();
  await tap("Add game");
  await tap("Add to A");
  await page.getByLabel("Find substitute").fill("Court 13");
  await tap("Confirm and add");
  await expect(page.getByText("Attendance (12)")).toBeVisible();
  await tap("Add to B");
  await tap("New guest");
  await page.getByLabel("Player name").fill("Extra guest");
  await tap("Create and confirm");
  await expect(page.getByText("Attendance (13)")).toBeVisible();
  await tap("Review complete");
  await tap("A wins");
  await tap("Save game");
  await expect(game(4)).toContainText("Extra guest");
  await page.getByText(/Team builder · 13/).click();
  await tap("Reconcile changes");
  for (const player of ["Court 13", "Extra guest"]) {
    await tap("Assign " + player);
    await tap("Move to 1");
  }
  await tap("Save teams");
  await expect(page.getByText("Teams saved.")).toBeVisible();
  await page.getByText("Distribution options").click();
  await page.getByLabel("Team count").fill("2");
  await tap("Manual setup");
  await expect(page.getByText(/Short or oversized/)).toBeVisible();
  await tap("Save teams");
  await expect(page.getByText(/Saved revision 4/)).toBeVisible();
  await tap("Reshuffle");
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
  await expect(game(6)).toContainText("B won");
  await tap("Discard preview");
  // A recorder cannot overwrite a newer shared draw through a local move.
  await tap("Manual setup", other);
  await tap("Save teams", other);
  await expect(other.getByText(/Shared teams changed/)).toBeVisible();
  await other.getByRole("button", { name: "Court 01", exact: true }).click();
  await tap("Unassign", other);
  await tap("Assign Court 01", other);
  await tap("Move to 1", other);
  await expect(
    other.getByRole("button", { name: "Save teams" }),
  ).toBeDisabled();
  await tap("Discard preview", other);
  await expect(other.getByText(/Saved revision 4/)).toBeVisible();
  for (const p of [page, other])
    expect(await p.evaluate(() => document.body.scrollWidth)).toBe(320);
  await other.close();
});
