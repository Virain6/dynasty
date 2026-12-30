# Incremental delivery plan

Design phases D1–D11 are independent of the existing M-series release process. Review diffs against the installed app after each slice. No prototype or separate original-list review.

| Slice | Work | Acceptance example |
|---|---|---|
| D1 | Scoped theme tokens, typography, approved assets | Existing page switches themes without changing game behaviour. Check focus, contrast and text zoom. |
| D2 | Four-tab shell and profile entry | Old event links survive refresh and Back restores position. |
| D3 | Home and C+ timeline | Verify linked and unlinked data, midnight, day-of and 48-hour boundary. |
| D4 | Booking and attendance | Duplicate selection and repeat submissions never duplicate people. Failed RSVP rolls back. |
| D5 | Generator | 11 unique eligible players split 4/4/3. Locked players survive shuffle. Undo restores. |
| D6 | Run Mode | Pine beats Lake 11–8. Jay and Aman both played for Pine and both win. Aman returns to Ridge for Game 2. Allow override. Reject duplicate saves. |
| D7 | History and recap | Correct winner, archive, restore and check counts after each. Confirm no scores become zero. |
| D8 | Directory and profiles | Unlinked member retains group access. Another member cannot claim a linked identity. |
| D9 | Compare and Stats | Check season boundary, selected qualification, pair denominators, shared participants and unavailable scores. |
| D10 | Preferences | Personal settings do not change existing sessions. Placeholder has no admin actions. |
| D11 | Release rehearsal | Check iPhone PWA, refresh, safe areas, offline errors, old clients, multiplayer races and rollback. |

## Coordinate before implementation

Dynasty is approved. Individual and shared defaults are 10 and 5. D7 run recaps include guests and paginate tied Top Five qualifiers using shared ranks by wins. Confirm official season ties, championship eligibility and rating of larger lineups. Proposed season ties use more wins then shared rank. Confirm partial-season and corrected championship handling. Confirm owner claim review, status mapping, concurrent scorekeeper rules and recurring-series edits before schema changes. Preserve existing operations while new permissions are pending. New workflows needing data support must not masquerade as functioning controls.

Use the repo's scripts and release checklist. Inspect existing tests, baseline and migration history. Add synthetic domain, authorization, concurrency and mobile flow coverage. Verify server membership, revision and idempotency protections and independent historical lineups. Never use production fixtures or cache private API data. For database changes coordinate backup, isolated restore, compatibility, dry run and separate release authorization. Report what ran, failures and unverified items.

## Post-audit programme

The [current roadmap](../ROADMAP.md#final-polish-programme) places P1–P12 between D10 and D11. It supersedes older sequencing and the proposed seasonal tie rule above. P7 has a separate functional checkpoint. Use the approved branding-assets, championship-assets, photography-assets and share-assets packages alongside brand. Direction approval does not authorize deployment or schema changes.
