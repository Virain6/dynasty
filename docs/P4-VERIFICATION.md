# P4 · Booking and Attendance

Local review after approved P3 checkpoint 87a03cb. [Interaction authority](design/P4-BOOKING-ATTENDANCE.md) · [visual study](design/Dynasty-P4.8-Gallery.html) · [Option D assessment](P4-HISTORICAL-RECOVERY.md).

## What changed

- Home, calendar, recurring patterns and explicit duplicates feed the booking editor. Two past matching weekday, start and location observations support a suggestion. Review likely duplicates and overlaps before overriding. Time sheets preserve elapsed duration across Toronto DST. Native inputs, optional ends, venue search, more options and discard confirmation retain the draft while editing.
- Overview adapts to upcoming, game day, ready, live, completed and cancelled runs. Photographic counts open filtered attendance. Pinned navigation keeps run context. Completed recaps use actual participation. Directions are omitted without verified addresses.
- Added players have four responses. Search, filters, multi-selection, guest warnings, batch responses and temporary Undo preserve individual write outcomes. Suggestions use actual last-run participation and two or more distinct completed runs for frequent players. Promote via player editing.
- Scheduled cancellation preserves notes, attendance and history. Review conflicts before future restoration. Active format changes are rejected. Fixed offset timestamps in status commands. The local [booking migration](../supabase/migrations/20261230223000_booking_attendance.sql) is required before releasing these clients. Rehearse backups and older-client compatibility first. No history deletion or championship changes.

## Local evidence

- npm run lint, npm run typecheck, npm test (54 tests across 15 files), node syntax check of the backup utility and Git whitespace check passed.
- npm run test:integration passed with isolated PostgreSQL, PostgREST and 40 browser tests. Legacy SQL fixtures run at their historical schema before the P4 upgrade. P4 SQL, API and browser checks cover versioned removal, retry, re-add, state restrictions, group isolation, revocation, conflicts, offline behavior, booking and gameplay regressions. A subsequent guest-to-regular ID and response assertion in test/p4.sql passed during the [P5 embedded PostgreSQL run](P5-VERIFICATION.md). Native cluster initialization remained blocked by shared memory. Rerun on native PostgreSQL before release.
- PAGES_BASE=/dynasty/ npm run build passed. 22 output files, 1,494,334 bytes, 20 precached entries (1430.18 KiB). Checked 121 design files against raw and base64 output and scanned for secret markers. No matches. No production records or hosted changes.
- Offline review gallery includes 132 reference images and 120 local captures. All 252 decoded. Compared 28 implemented scenarios across both themes and widths, plus short screen, reduced viewport, landscape and enlarged text cases. Exercised the five deletion and recovery interactions only in the supplied study. The role matrix is a proposed verification plan. The unit simulation verifies exclusion and recovery with synthetic data only.
- Sampled photographic text contrast in Chromium. Snowfall upcoming count labels measured 5.83:1 and the lowest large numeral 4.16:1 at 390 px after increasing the fade. Automated familiar submit to overview took 66 and 78 ms on fixtures. Human completion under ten seconds remains unverified.

## Review boundaries

The implementation retains account and refresh access, native time controls and inline recap details. Synthetic content, wrapping and image cropping vary from the gallery. Discard protection covers editor dismissal and document unload. Same-document browser history can bypass it. Reduced viewport testing approximates keyboard occlusion. Verify physical iPhone safe areas, touch targets, keyboard, VoiceOver, installed PWA, native sharing, real timing and hosted second-account access separately. No encrypted backup or hosted rehearsal in this phase. Local P4 checkpoint authorized separately from P5.
