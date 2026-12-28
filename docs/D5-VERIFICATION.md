# D5 · Team generator

D4 checkpoint fad5a64 includes the approved polish notes and future linked-creator attendance requirement. D5 was approved locally. D6 requires approval.

## Reference comparison and usage

- Reviewed teams.jpg, controls.jpg and match.jpg with the system, experience and delivery specifications. The generator keeps the D2 shell and D4 run sections. The initial panel previews distribution, adjustable target size, count and random/manual controls. Eleven players at the default target produce 4/4/3. An explicit count splits evenly. Partial teams and oversize teams remain editable.
- The A layout measures names and headings at rendered font size. The C grid is used when they do not fit or there are more than three teams. Names wrap. The final odd team can span the board. Team headings toggle locks. A player tap reveals move, lock, exclusion, new-team and unassign actions. Tap two unlocked names and confirm to swap. Undo covers local composition, locks and exclusions. Save teams publishes a shared default only after revision and roster checks.
- Exclusions are preview-only because the existing server requires all confirmed participants. Return them and assign or reshuffle before saving. Use Attendance for actual departures. Reconcile removes unavailable IDs, releases affected locks and offers explicit assignment for arrivals. A remote revision requires review, discard or explicit reapplication.
- Saved short teams offer Pickup in the ordinary Games editor. Choose the opposing team freely. Resting players appear before other eligible players. A player borrowed from another team receives only the actual game's result. A preview shows the pickup opportunity before save. No live substitution tracking or rotation is introduced.
- Deviations include the retained shell, Save teams wording, inline move and swap actions, a numbered fallback after the six supplied names and the existing game editor. No additional artwork is required. Brand verification remains in final polish.

## Verification

Local lint, strict type checking, 27 unit tests, 12 browser scenarios, isolated database and API checks and Pages-base production build passed. Coverage includes uneven counts, constrained shuffles, stale attendance, duplicate prevention, draft preservation, pickup, undo, competing edits, idempotent retries, game history, statistics, permissions, revocation and offline shell behavior. The screenshot fixtures use deterministic initial draws and synthetic identities. Production randomness is unchanged.

Set D5_SCREENSHOTS to a local directory when running the integration suite for the 390 × 844 captures in both themes. A 320 px width assertion checks the four-team view. Verify physical iPhone touch reach, safe areas, VoiceOver and native sharing before release. Hosted second-account testing remains deferred to the first invitation.
