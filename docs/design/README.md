# Dynasty • design handoff 01

Start here. These files describe the target experience. They do not change the running app. Read the repository AGENTS.md and the existing product, design, analytics, architecture, database, decisions and release docs before coding. The owner approved the design language and phased delivery. The [roadmap](../ROADMAP.md) separates current work from future workflows.

## Approved boundaries

- Dynasty is the public name. Preserve deployment paths, redirects, manifest identity, storage and existing links.
- D1 includes appearance and device motion preferences. D2 moves appearance and sign-out into Account settings and introduces Home, Runs, Players and Stats. Keep legacy Events links working as Runs.
- M3 statistics retain All Time. D9 standings open on the current calendar year and independent profiles on All Time. Preserve explicit selections and adjustable minimums of ten individual games and five shared games.
- The owner approved public GitHub visibility of the supplied illustrative names and statistics in references/. Keep these images in docs/design/references/ only. Never include them in the deployed PWA, seed records from them or publish production data, private account details, credentials, backups or exports. Written specifications override incidental mockup details.
- Review artwork remains unapproved for deployment. Use the existing production icons until device verification.

## Contents

- system.md and tokens.css define appearance, interaction and asset usage.
- experience.md describes product flows and decision boundaries.
- delivery.md maps incremental implementation and verification.
- references/index.md links 32 mockups. Some include rejected alternatives. Follow captions in the specs.
- brand/ holds review artwork. Do not publish it automatically.

## Approved directions after D10

The [asset inventory](../DESIGN-ASSETS.md) covers the five local packages, including Signature login, permanent photography pairings, Share v1, Concept D and the expanded catalogue. These directions supersede earlier draft planning. Preserve source files separately from runtime derivatives. P7 requires its own functional checkpoint. Official championships alone contribute to the full gold C2 title indicator.

## P2 global foundation

[P2 Global Design](P2-GLOBAL-DESIGN.md) supersedes earlier visual alternatives in system.md, tokens.css and the handoff. Runtime tokens live in src/tokens.css. See the [review record](../P2-VERIFICATION.md) for the three approved vector derivatives and the installed-icon gate. Keep all design originals and boards outside the deployed application.

## P3 · Login, Home and Runs

Use [the P3 specification](P3-LOGIN-HOME-RUNS.md) with the [interactive gallery](Dynasty-P3.8-Gallery.html) and P2 global tokens. Keep the study, sample content and masters outside the PWA. See the [local verification record](../P3-VERIFICATION.md).

## P4 · Booking and Attendance

Use the [interaction specification](P4-BOOKING-ATTENDANCE.md) and [visual gallery](Dynasty-P4.8-Gallery.html) with P2 tokens and P3 photography. [Verification](../P4-VERIFICATION.md) separates cancellation from the historical recovery assessment. Keep the study out of production.

## P5 · Team Generator, Run Mode and identity

[Implementation authority](P5-TEAM-GENERATOR-RUN-MODE-IDENTITY.md) · [courtside gallery](photography-assets/references/P5/Dynasty-P5.9-Gallery.html) · [point history](photography-assets/references/P5/Dynasty-Point-History-V4.html) · [identity gallery](photography-assets/references/P5/Dynasty-P5.10-Gallery.html). Preserve all eight references where supplied. Galleries and simulated accounts stay outside the build. See [local verification](../P5-VERIFICATION.md).
