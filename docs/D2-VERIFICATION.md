# Dynasty · D2 application shell

D1 checkpoint `e7a51b06ba6d39a012d2ce98b57f8b62802c47fe` includes the approved handoff and 32 references. The review artwork directory remains untracked. D2 is a local change for approval. D3 has not started.

## Route checks

| Destination | Expected behavior |
| --- | --- |
| Home | Upcoming and previous runs remain accessible. The active run uses one Resume run action above the tabs. |
| Runs | Open the calendar, select a month, switch tabs and return. Re-tap Runs for the root. Old #/events, new, edit, date and detail links resolve under #/runs. |
| #/runs/:id/games/:game | Focus the matching saved game and open its lineup. An archived game opens archived history. Unavailable IDs disclose no extra records. |
| Players | Search, include archived, add, edit, archive and restore. Open #/players/:player for the existing All Time profile. |
| Stats | Retain search, ranking order, minimums, range and table offsets across tab changes. Legacy #/stats?player=… links remain valid. |
| Account settings | Open the top-right control, choose Appearance or Sign out. Browser Back and Escape step out of the settings overlay. Confirm unsubmitted input survives appearance changes. |

Tab memory is ephemeral and cleared on reload, group change or loss of access. URL selections survive reload. There is no new storage for unsaved drafts. Where multiple runs are in progress, the first in the existing schedule order supplies the shortcut. On that run's detail page the shortcut is hidden.

## Local evidence

- Lint, TypeScript, 19 unit tests, isolated SQL and signed REST regressions, concurrency and retry checks, eight Playwright browser tests and the /dynasty/ production build passed. Google sign-in was simulated. No live data or hosted migration was used.
- Captured 390×844 browser screens in Summit Dark and Snowfall Light with synthetic runs, players and game results. Tested 320px at 200% root text size, dark/light persistence, reduced motion, invalid preferences, storage failure and offline shell loading.
- Confirmed the manifest start URL and scope remain /dynasty/. Installation icons match the existing bytes. Fonts and licenses are present and fonts are precached. All 32 reference images and 55 draft assets are excluded. No operator password or privileged credential pattern detected in the production output.

## Review limits

Installed iPhone update, safe-area layout, native browser gestures, VoiceOver and real Google redirects require device verification. Test hosted second-account revocation at the first invitation. D2 uses a generic account icon, a settings dialog and the existing calendar and analytics content. The temporary illustration remains until D3. Preserve the photographic Summit target and M5-C, C2 and 03 wordmark direction. Dedicated Run Mode, scoring, identity linking and advanced preferences remain deferred.
