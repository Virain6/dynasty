import { test, expect } from "@playwright/test";
for (const theme of ["dark", "light"])
  test(
    "D4 " + theme + " booking, group attendance and actual participation",
    async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.clock.setFixedTime(new Date("2027-01-04T17:00Z"));
      await page.addInitScript(
        (theme) =>
          localStorage.setItem(
            "dynasty.appearance.v1",
            JSON.stringify({ theme, reduced: true }),
          ),
        theme,
      );
      const players = [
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
      ].map((display_name, i) => ({
        display_name,
        id: String(i),
        roster_type: "regular",
        archived_at: null,
      }));
      const events = ["2026-12-23", "2026-12-30", "2027-01-06"].map((d, i) => ({
        id: String(i),
        title: "Tuesday Basketball",
        starts_at: d + "T00:30:00Z",
        ends_at: d + "T02:30:00Z",
        location: "North Gym",
        status: i === 2 ? "scheduled" : "completed",
        game_count: i === 2 ? 0 : 2,
        notes: "Use the east entrance.",
        target_team_size: 4,
      }));
      const attendance = players.slice(0, 9).map((p, i) => ({
        event_id: "2",
        player_id: p.id,
        status: i < 6 ? "yes" : i < 8 ? "maybe" : "no",
        version: 1,
      }));
      const games = [1, 2].map((sequence) => ({
        sequence,
        id: "g" + sequence,
        event_id: "2",
        version: 1,
        group_id: "test",
        a: ["0", "1"],
        b: ["2", "6"],
        winner_side: "A",
        score_a: null,
        score_b: null,
        archived_at: null,
      }));
      const writes: string[] = [];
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
            return json({ group_id: "test", players, events, attendance });
          case "event_play_snapshot":
            return json({
              revision: 0,
              teams: [],
              players,
              attendance,
              games: events[2].game_count ? games : [],
            });
          case "save_run_change": {
            const { id } = r.request().postDataJSON().command;
            writes.push(id);
            if (writes.length === 2)
              return r.fulfill({ status: 409, json: { code: "PT409" } });
            attendance.push({
              event_id: "2",
              player_id: id,
              status: "yes",
              version: 1,
            });
            return json(id);
          }
          default:
            return r.fulfill({ status: 204 });
        }
      });
      const snap = async (name: string) => {
        await page.mouse.move(0, 0);
        await page.evaluate(async () => {
          await document.fonts.ready;
          window.scrollTo(0, 0);
        });
        expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
        if (process.env.D4_SCREENSHOTS)
          await page.screenshot({
            path:
              process.env.D4_SCREENSHOTS + "/d4-" + name + "-" + theme + ".png",
          });
      };
      await page.goto("./#/runs/new?day=2027-01-12");
      await page.getByText("Continue with Google").click();
      await expect(page.getByText("Based on recent Tuesdays")).toBeVisible();
      await snap("new");
      await page.getByText("7:30 PM").click();
      await page.getByLabel("Start time").fill("20:00");
      await expect(page.getByLabel("End time")).toHaveValue("22:00");
      await snap("time");
      await page.getByLabel("Start date").fill("2027-01-05");
      await expect(page.getByText(/Overlapping run/)).toBeVisible();
      await page.getByRole("button", { name: "Done" }).click();
      await page
        .getByRole("button", { name: "North Gym", exact: true })
        .click();
      await snap("venue");
      await page.getByRole("button", { name: "North Gym" }).click();
      await page.getByText("More options").click();
      await snap("options");
      await page.goto("./#/runs/2");
      await expect(page.getByText("Tuesday Basketball")).toBeVisible();
      await snap("overview");
      const attendanceTab = page.getByRole("link", { name: /Attendance/ });
      await attendanceTab.click();
      await expect(page.getByText("Going · 6")).toBeVisible();
      await snap("attendance");
      await page.getByLabel("Search attendance").click();
      await page.getByLabel("Filter responses").fill("Harper");
      await expect(page.getByLabel("Response for Harper")).toHaveValue("maybe");
      await page.getByLabel("Search attendance").click();
      await page.getByText("+ Add players").click();
      await page.getByLabel("Find player").fill("Alex");
      await page.getByText(/Create player or guest/).click();
      await expect(
        page.getByText("This name is already on the roster."),
      ).toBeVisible();
      await snap("guest");
      await page.getByRole("button", { name: "Cancel", exact: true }).click();
      await expect(page.getByLabel("Find player")).toHaveValue("");
      await page.getByLabel("Parker").check();
      await page.getByLabel("Parker").uncheck();
      await page.getByLabel("Parker").check();
      await page.getByLabel("Quinn").check();
      await snap("add");
      await page.getByText("Add 2 players").click();
      await expect(page.getByText(/1 of 2 confirmed/)).toBeVisible();
      await snap("partial");
      await page.getByText("Add 1 player").click();
      await expect(page.getByText("Going · 8")).toBeVisible();
      expect(writes).toEqual(["9", "10", "10"]);
      await expect(page.getByText("Saved.", { exact: true })).toBeHidden();
      for (const status of ["in_progress", "completed"]) {
        events[2].status = status;
        events[2].game_count = 2;
        await page.getByRole("link", { name: "Overview" }).click();
        await page.getByRole("button", { name: "Refresh" }).click();
        await expect(page.getByText("2 games · 4 players")).toBeVisible();
        await expect(
          page.getByText(
            status === "completed" ? "Review games →" : "Resume run →",
          ),
        ).toBeVisible();
        await snap(status);
      }
      await attendanceTab.click();
      await expect(page.getByText("Played · 4")).toBeVisible();
      await expect(
        page.getByText("No games recorded", { exact: true }),
      ).toBeVisible();
      await snap("participation");
    },
  );
