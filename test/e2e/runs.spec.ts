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
      url.pathname.endsWith("save_run_change") &&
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
