# D3 · Home and Runs

D2 was approved at c0d8d6a. D3 and the generated photograph are approved locally. No hosted changes or D4 work.

## Experience and reference comparison

- Home, game day, navigation and post-run references informed the full-width mountain and hoop crop, condensed headline, single action, three metrics and open lists. Snowfall uses the same scene without the dark fade. The generated 1440 px JPEG was approved by the owner. Keep the D2 text header, refresh control and generic account icon pending artwork review. Preserve M5-C, upright 03 Summit and C2.
- Re-evaluate local time every 15 seconds. A live run uses the existing single Resume link and recorded games. No speculative matchup, player association or live queue. Recap opens existing run history. The completion clock is approximate because no completed-at field exists.
- Group sample defaults to current run while live, last ten games on game day, last completed run during recap and all time otherwise. Manual selections persist in tab memory outside live mode. Show unique actual participants, valid games and either represented runs or games with scores. No inferred team count. The leaderboard includes tied qualified places through third. A current winning streak appears when longer than one game.
- Runs follows the C+ week/month, selection, booking and history reference. Extra arrows provide alternatives to swipe. Long press or ellipsis opens a dialog with existing member actions. Manage attendance opens the run at attendance. Cancellation requires confirmation and uses the existing versioned save for scheduled bookings. Duplicate opens an unsaved fresh booking without participants, games, dates or status.
- Home and Runs request all-time statistics on mount and snapshot replacement. Monitor large histories before introducing caching. No private API response is added to the offline cache.

## Review checklist

Use isolated fixtures with D3_SCREENSHOTS set to an output directory when running the integration suite. Review both themes at 390 × 844 for upcoming, game day, live, completed, no upcoming, week, month and quick actions. Check iPhone safe areas, swipe, native sharing, long press, VoiceOver and the installed PWA on device before release. Test hosted second-account access and revocation at the first invitation.

## Local results

Lint, TypeScript, 21 unit tests and eight Playwright scenarios passed. The isolated integration suite passed PostgreSQL, PostgREST, group authorization, same-token revocation, concurrent writes, retries and gameplay regression checks. Browser checks cover attention to Toronto dates, both appearances, period retention, actions, duplicate prefill, calendar selection, tab restoration, zoom and the offline shell. Unit fixtures cover midnight and the exact 48-hour boundary. No linked identity fixture can exercise a verified association yet.

Pages-base production build passed with 19 precached assets (1050.61 KiB). Verified the Summit JPEG in the worker, unchanged icons, font files and licenses, and exclusion of 87 reference and draft assets from 21 output files. Physical device checks remain open.
