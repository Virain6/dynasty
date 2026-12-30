# Dynasty photography v1 · Approved 29 December 2026

Place photography-assets under docs/design/ beside branding-assets and share-assets. The three permanent pairings below are approved for Summit Dark and Snowfall Light. The supplied UI references show Summit Dark.

| Screen | Background master | Visual reference |
| --- | --- | --- |
| Home · The Summit | backgrounds/home.png | references/home.png |
| Player Profile · The Ascent | backgrounds/profile.png | references/profile.png |
| Compare · The Arena | backgrounds/compare.png | references/compare.png |

## Integration

Keep masters and mockups out of the deployed bundle. Generate optimized local derivatives from backgrounds/ only. Keep the existing share export, championship and login imagery separate. Render controls, navigation, branding, names, dates, scores and records with the app. The generated mockups illustrate composition and contain sample data and icon variations. Preserve existing behavior, routes, statistics, accessibility and approved tokens.

- Home. Anchor the hoop on the right and retain the rain reflections. Keep the run heading on the shaded left. Fade toward the theme surface below. Use the upright 03 wordmark and existing primary button colour. Check all adaptive Home states.
- Profile. Keep the rim on the right and the name on the darker left. Allow long names to wrap. Retain the original navigation icons. Use the actual C2 vector for earned championships, followed by a matching gold ×N only for multiple titles. Never hardcode sample awards.
- Compare. Keep the hoop and versus label on the centre axis. Give both players equal space and allow names to wrap independently. Include the crown within its player's space. Keep the green and blue reflections, contextual back action, season selector, Change players and dedicated full-screen layout.

Use cover cropping without stretching. Adjust the fade and top scrim for contrast in each theme. Check 320 px and 390 px widths, landscape, large text, long names and zero, one or multiple titles. Verify legibility and focus states, layout stability, offline fallbacks and production asset exclusions. Return screenshots in both themes for screen-by-screen review. This approval covers visual direction only.
