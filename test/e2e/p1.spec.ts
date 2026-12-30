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
  const players = "Alex Blair Casey Devon Ellis Finn Gray Harper"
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
  const base = {
    event_id: "2",
    group_id: "test",
    version: 1,
    winner_side: "A",
    score_a: null,
    score_b: null,
    source_team_a: 1,
    source_team_b: 2,
    source_soft_revision: 1,
    archived_at: null as string | null,
    b: ["7"],
  };
  const games = [
    { ...base, id: "first", sequence: 1, a: ["0", "1", "2", "3"] },
    { ...base, id: "second", sequence: 2, a: ["4", "5", "6"] },
  ];
  const submissions: unknown[] = [];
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
          teams: [
            ["0", "1", "2", "3"],
            ["4", "5", "6", "7"],
          ],
          revision: 1,
          games: booking === "2" ? games : [],
        });
      }
      case "save_play_change":
        submissions.push(r.request().postDataJSON().command);
        return json("saved");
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
    if (process.env.P1_SCREENSHOTS)
      await page.screenshot({
        path: process.env.P1_SCREENSHOTS + "/p1-" + name + "-" + theme + ".png",
      });
  }
  return { games, events, tap, submissions, snap };
}
for (const theme of ["dark", "light"]) {
  test("P1 " + theme + " recovery while scoring", async ({ page }) => {
    const { tap, snap, submissions } = await fixture(
      page,
      theme,
      "runs/1?court",
    );
    await tap("Start game");
    await tap("Open scoreboard");
    await page.evaluate(() => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k.startsWith("dynasty.court."))
          throw new DOMException("Full", "QuotaExceededError");
        set.call(this, k, v);
      };
    });
    await tap("Pine plus 2");
    const warning = page.locator(".scoreboard").getByRole("alert");
    await expect(warning).toBeInViewport();
    await tap("Lake plus 1");
    await snap("score");
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(warning).toBeInViewport();
    await expect(
      page.getByRole("button", { name: "Record result" }),
    ).toBeInViewport();
    await snap("landscape");
    await tap("Spectator view");
    await expect(warning).toBeInViewport();
    await snap("watch");
    await tap("Scorekeeper");
    await tap("Record result");
    await tap("Save result");
    await expect(page.getByText("Game 1 saved")).toBeVisible();
    expect(submissions).toMatchObject([
      { score_a: 2, score_b: 1, winner_side: "A" },
    ]);
  });
  test("P1 " + theme + " destinations", async ({ page }) => {
    const { tap, snap, events } = await fixture(page, theme, "runs/1?court");
    await tap("Start game");
    await tap("Open scoreboard");
    await tap("Pine plus 2");
    await page.getByRole("link", { name: "Run", exact: true }).click();
    await page.getByRole("navigation").getByText("Home").click();
    await expect(page.locator(".feature h2")).toHaveText("Evening run");
    await snap("home");
    await tap("Resume run");
    const sheet = page.getByRole("dialog", { name: "Resume run" });
    await expect(sheet.getByRole("link")).toHaveCount(2);
    await snap("choose");
    await page.keyboard.press("Escape");
    await tap("Resume run");
    await sheet.getByRole("link", { name: /Lunch run/ }).click();
    await expect(page).toHaveURL(/runs\/0$/);
    events[0].status = "completed";
    await page.getByRole("button", { name: "Refresh" }).click();
    await page.getByRole("navigation").getByText("Home").click();
    const link = page.getByRole("link", { name: "Resume run" });
    await expect(link).toHaveAttribute("href", "#/runs/1?court");
    await link.click();
    await expect(page.locator(".score-grid strong")).toHaveText(["02", "00"]);
  });
  for (const format of ["Run summary", "Top five"])
    test(
      "P1 " + theme + " " + format + " continuation and revalidation",
      async ({ page }) => {
        const { games, tap, snap } = await fixture(page, theme, "runs/2");
        await tap("Share recap");
        const dialog = page.getByRole("dialog");
        await dialog
          .getByLabel("Graphic", { exact: true })
          .selectOption({ label: format });
        const img = dialog.locator("img");
        const next = dialog.getByRole("button", { name: "Next", exact: true });
        const save = dialog.getByRole("link", { name: "Save image" });
        const top = format === "Top five";
        const kind = top ? "top" : "leaders";
        async function capture(n: number) {
          test.setTimeout(90000);
          await expect(img).toBeVisible({ timeout: 20000 });
          await expect
            .poll(() =>
              img.evaluate((e: HTMLImageElement) => [
                e.naturalWidth,
                e.naturalHeight,
              ]),
            )
            .toEqual([1080, 1350]);
          await snap(kind + n);
          if (process.env.P1_SCREENSHOTS) {
            const download = page.waitForEvent("download");
            await save.click();
            await (
              await download
            ).saveAs(
              process.env.P1_SCREENSHOTS +
                "/p1-export-" +
                kind +
                n +
                "-" +
                theme +
                ".png",
            );
          }
        }
        await expect(next).toBeVisible();
        await capture(1);
        await next.click();
        await capture(2);
        if (!top) {
          await next.click();
          await capture(3);
          return;
        }
        async function refresh() {
          const old = await img.getAttribute("src");
          games[1].version++;
          await page.evaluate(() =>
            document.dispatchEvent(new Event("visibilitychange")),
          );
          await expect(img).toBeVisible();
          await expect(img).not.toHaveAttribute("src", old!);
          await expect(save).toBeVisible();
        }
        games[1].winner_side = "B";
        await refresh();
        await expect(save).toHaveAttribute("download", /-1.png$/);
        await expect(next).toHaveCount(0);
        await snap("corrected");
        games[1].winner_side = "A";
        await refresh();
        await next.click();
        games[1].archived_at = "2030-01-07";
        await refresh();
        await expect(save).toHaveAttribute("download", /-1.png$/);
        games[1].archived_at = null;
        await refresh();
        await expect(next).toBeEnabled();
        await expect(save).toHaveAttribute("download", /-1.png$/);
      },
    );
}
