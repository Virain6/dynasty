# D4 · Booking and attendance

D3 was approved at 99a4533, including the generated mountain-court photograph. D4 is approved locally. No database changes, hosted writes, deployment or D5 work.

## Reference comparison

- **creation.jpg** — Editable sentence, weekday suggestion, reusable venue, time review, optional end, overlap and duplicate warnings, and More options. A routed panel retains the shell and deep links. Native date and time fields replace the illustrated picker wheels. The selected date takes priority. Suggestions use two matching past non-cancelled bookings and preserve elapsed duration across midnight and DST. Times are Toronto local. Missing ends represent point bookings for overlap checks. After save, the run opens with a share action.
- **details.jpg** — Pinned Overview, Attendance, Teams and Games links. Response counts open the relevant group. Active and completed summaries use recorded games, distinct participants and last result. Existing previews and game drafts remain mounted across section changes. No inferred personal record, queue or awards.
- **attendance.jpg** — One manager for grouped responses, search, multi-select, quick removal and guest creation. Recent candidates come from Going responses in the last three completed runs. Completed participation uses actual non-archived lineups. No games recorded describes a lack of recorded participation and makes no attendance claim.
- RSVP saves use existing permissions, revision checks and retry IDs. A batch writes sequentially and stops on failure. Earlier successes persist. An unresolved selection stays available for review. A failed individual edit reveals the current response. Creating a guest and confirming attendance stays atomic.

## Local verification

Lint, type checking, 24 unit tests, 10 Playwright scenarios and the Pages-base production build passed. Isolated PostgreSQL and PostgREST checks covered authorization, membership revocation and restoration, group isolation, retries and concurrent writes. Browser coverage includes guest recovery, response conflicts, duplicate selections, partial batch retry, date and time editing, offline state, gameplay and statistics. The new D4 screenshot scenarios use synthetic intercepted API fixtures. Existing multi-member scenarios run against isolated PostgREST. Set D4_SCREENSHOTS to a local output directory when running the integration suite to capture 12 states per theme at 390 × 844.

## Release gates and unresolved scope

No additional D4 artwork is required. Preserve [final polish notes](UI-FEEDBACK.md) including brand verification. Check physical iPhone PWA, safe areas, keyboard, native date/time controls, VoiceOver and sharing. Verify hosted second-account access and revocation at first invitation. Association and creator RSVP require verified player linking. Active/inactive availability needs a separate model. No hard limit or waitlist. Recurrence and series editing remain M6. D5 requires approval.
