# Dynasty championship artwork v1

Place this complete folder at docs/design/championship-assets/ beside share-assets/. Concept D is approved. These mockups are for design review. All sample years, names, counts and results are illustrative.

## Files and usage

- references/poster.png guides the portrait share export. Target 1080 × 1920. Render a new PNG locally from current results after fonts load. Preserve the court, hoop and banner. Allow space for long names, joint champions and the deciding reason.
- references/standings.png shows a completed season in Stats. Keep rules and qualification progress accessible. Preserve full standings and shared ranks.
- references/legacy.png shows a player's championship history. Each earned banner opens the season record, decision and relevant standings. Show a revision date and explanation after corrections.
- backgrounds/forest-banner.png is a clean artwork candidate for compositing. Test responsive crops and text contrast in Summit Dark and Snowfall Light. Use separate banner layers for multiple years. Keep reference images and full-size masters out of the production bundle.

## Implementation notes

Use the original C2 vector in ../brand/ and approved upright 03 wordmark. Set headlines in Barlow Condensed, figures in Oswald and supporting text in Inter. Render every player name, year, record, percentage, crown and reason dynamically. Sample typography and data in the images are illustrative. Use one gold C2 beside every title holder's name everywhere including gameplay. Append ×N for multiple titles. Provide an accessible title count.

Example for all three views — Virain Bawa, 2029, 156–72, 68.4%, three career titles, highest eligible win rate. No inaugural year is implied.

Championship eligibility requires a regular player, at least 50 games and participation in at least 40% of completed runs rounded up. Use actual game participation. Personal Stats filters cannot affect awards. Rank by unrounded win rate, then wins, then head-to-head with five or more opposing meetings. Share unresolved titles. Confirm multi-way head-to-head handling before implementation.

Use Toronto calendar years. Display a provisional result January 1–7 and award January 8. Keep previous earned crowns during review. Explain the deciding rule on every result. Recalculate corrected results and retain revision history. No championship logic or storage changes are included in this package.
