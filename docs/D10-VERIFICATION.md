# D10 · Preferences

Approved locally after D9 checkpoint `6f82f31`. No migration or deployment.

## Reference and behavior

The four screens follow the supplied settings board. Open the account icon for Settings, then choose My account, Basketball preferences or Appearance. Account details come only from the existing session. The unlinked state has no photo, link, unlink or player management actions. Sign out uses the existing authentication flow. Group Administration is a disabled Coming soon row.

| Preference | Initial value | Scope |
| --- | --- | --- |
| Team size | 4v4 | Prefill the editable target for a new run. Presets span 2v2 to 6v6. Manual target input remains available. |
| Team generation | Random | Start the generator in Random or Manual on this device. |
| Rotation | Winner stays | Alternatively suggest longest waiting first. Either suggestion can be overridden. |
| Scoring | +1 / +2 | Alternatively use +2 / +3 on the scoreboard. Preserve adjustment, undo and optional scores. |
| Duration | 2 hours | Offer 60, 90, 120, 150 or 180 minutes and no end. The time editor remains flexible. |
| Appearance | Existing device setting | Summit Dark, Snowfall Light, Follow System and reduced motion retain their storage and OS behavior. |

## Review steps

1. Change personal defaults, reload and start a fresh booking. Confirm the size, end time and More options controls. No preference change should save a booking by itself.
2. Override any choice before saving. Reset defaults after creation and reload. Reopen the booking and Teams. Check the original size, times and generation mode remain in place. Make another booking to see the reset values.
3. Check browser Back, Escape, narrow layout, denied storage and sign-out. Test both themes with synthetic identity data. Run `npm run test:integration` with D10_SCREENSHOTS set to an existing absolute output directory for local screenshots.

## Limits and decisions

- These defaults apply to new runs created from this browser by the signed-in account. Other accounts and devices retain standard personal controls. Only the usual saved booking fields are shared. No settings service or additional API permission is needed.
- Native selects and native appearance controls preserve platform input behavior. Settings closes to its originating screen. The text wordmark and initials remain in place pending final artwork. There is no profile association or photography workflow.
- The preset ranges, longest-waiting alternative and scoring increments are approved. Cross-device preference synchronization would require separate authorization. Annual championship rules remain undecided.
- Physical iPhone and VoiceOver verification, native sharing and hosted second-account authorization remain outstanding release checks.

## Local results

Lint, TypeScript, 43 unit tests, production Pages build and all 22 browser scenarios passed. The first two-theme fixture shared a date and triggered the duplicate warning. Independent dates resolved the test collision without changing booking validation. In each final scenario a 3v3 manual run starting at 18:00 prefilled 19:30. After resetting and reloading, its target remained three and Teams opened in Manual. Isolation checks covered account separation, malformed and denied storage, role restrictions, revocation, concurrent saves, game credit and historical corrections. The production audit checked 20 files, 93 excluded assets, PWA scope, icons and fonts.
