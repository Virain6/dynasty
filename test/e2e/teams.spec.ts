import { test, expect } from "@playwright/test";
for (const theme of ["dark", "light"])
  test(
    "D5 " + theme + " draw, locks, temporary exclusions and changes",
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
      const attendance = players.slice(0, 11).map((p) => ({
        event_id: "2",
        player_id: p.id,
        status: "yes",
        version: 1,
      }));
      let revision = 0,
        teams: string[][] = [];
      await page.addInitScript(() => {
        const original = crypto.getRandomValues.bind(crypto);
        let left = 11;
        crypto.getRandomValues = (a) => {
          if (a instanceof Uint32Array && a.length === 1 && left > 1) {
            a[0] = --left;
            return a;
          }
          return original(a);
        };
      });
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
              revision,
              teams,
              players,
              attendance,
              games: [],
            });
          case "save_play_change": {
            teams = r.request().postDataJSON().command.teams;
            revision++;
            return json("2");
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
        if (name === "pickup")
          await page
            .getByLabel("Find substitute")
            .evaluate((el) => el.scrollIntoView({ block: "center" }));
        if (process.env.D5_SCREENSHOTS)
          await page.screenshot({
            path:
              process.env.D5_SCREENSHOTS + "/d5-" + name + "-" + theme + ".png",
          });
      };
      const tap = (name: string) =>
        page.getByRole("button", { name, exact: true }).click();
      const board = page.locator(".team-grid");
      const team = (i: number) =>
        board.locator(".squad").nth(i).locator(".team-player");
      await page.goto("./#/runs/2?tab=Teams");
      await page.getByText("Continue with Google").click();
      await expect(page.locator(".sizes b")).toHaveText(["4", "4", "3"]);
      await snap("setup");
      await tap("Generate teams");
      await expect(team(2)).toHaveCount(3);
      await expect(board).toHaveClass(/compact/);
      await snap("draw");
      expect(revision).toBe(0);
      await tap("Alex");
      await snap("move");
      await tap("Elliot");
      await snap("swap");
      await expect(
        page.getByRole("button", { name: "Swap", exact: true }),
      ).toHaveCount(0);
      await expect(team(1).first()).toHaveText("Alex");
      await tap("Undo");
      await expect(team(0).first()).toHaveText("Alex");
      await tap("Redo");
      await expect(team(1).first()).toHaveText("Alex");
      await tap("Save teams");
      await expect(page.getByText("Teams saved.")).toBeVisible();
      expect(teams[1][0]).toBe("0");
      await tap("Alex");
      await tap("Elliot");
      await team(0).first().dragTo(team(2).first());
      await expect(team(2)).toHaveCount(4);
      await expect(page.getByRole("button", { name: "Redo" })).toBeDisabled();
      await tap("Undo");
      await tap("Lock Pine");
      await tap("Elliot");
      await tap("Lock player");
      await tap("Reshuffle");
      await expect(team(0)).toHaveText(["Alex", "Blair", "Cameron", "Devon"]);
      await expect(team(1)).toContainText(["Elliot"]);
      await snap("locks");
      await tap("Undo");
      await tap("Unlock Pine");
      await tap("Alex");
      await tap("Exclude temporarily");
      await expect(
        page.getByRole("button", { name: "Save teams" }),
      ).toBeDisabled();
      await snap("excluded");
      await tap("Undo");
      await tap("Save teams");
      await expect(page.getByText("Teams saved.")).toBeVisible();
      await snap("saved");
      expect(teams.flat()).toHaveLength(11);
      await tap("Pickup for Ridge");
      await expect(
        page.getByRole("button", { name: "Remove Morgan from A" }),
      ).toBeVisible();
      await expect(page.getByLabel("Find substitute")).toBeVisible();
      await snap("pickup");
      await tap("Add Alex");
      await page.getByRole("link", { name: "Teams", exact: true }).click();
      await expect(team(0).first()).toHaveText("Alex");
      await expect(team(2)).toHaveCount(3);
      await tap("Reshuffle");
      await page.getByRole("link", { name: "Games", exact: true }).click();
      await expect(
        page.getByRole("button", { name: "Remove Alex from A" }),
      ).toBeVisible();
      page.once("dialog", (d) => d.accept());
      await tap("Discard game");
      await page.getByRole("link", { name: "Teams", exact: true }).click();
      await tap("Discard preview");
      expect(teams[2]).toEqual(["8", "9", "10"]);

      players[1].display_name = "Blair Henderson";
      attendance.pop();
      attendance.push({
        event_id: "2",
        player_id: "11",
        status: "yes",
        version: 1,
      });
      await tap("Refresh");
      await expect(page.getByText(/Unavailable · Quinn/)).toBeVisible();
      await expect(board).not.toHaveClass(/compact/);
      await snap("changed");
      await tap("Reconcile changes");
      await tap("Assign Riley");
      await tap("Move to Ridge");
      await expect(team(2)).toContainText(["Riley"]);
      await snap("grid");
      await tap("Distribution options");
      await tap("Manual");
      await page.getByLabel("Team count", { exact: true }).fill("4");
      await expect(page.locator(".sizes b")).toHaveText(["3", "3", "3", "2"]);
      await snap("manual");
      await tap("Manual setup");
      await expect(team(3)).toHaveCount(2);
      await page.setViewportSize({ width: 320, height: 680 });
      expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
      await tap("Discard preview");
      expect(revision).toBe(2);
    },
  );
