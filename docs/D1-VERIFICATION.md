# Dynasty · D1 local design review

M3 shipped at 458c592 and the owner confirmed physical iPhone verification. Owner approved D1 as the design foundation. This record describes the local checkpoint before D2.

## What to review

Open Home and use the sun/moon button beside Refresh. Compare Summit Dark, Snowfall Light and Follow System. Reload after each selection. With Follow System selected, change the device theme while the page is open. Check motion reduction on the device and within Appearance. Close with Escape or the close button. Return to an existing run and check its title, time, location and count.

Home is the representative existing screen. Its illustrative ridge is an original decorative SVG. The handoff contains no standalone hero photograph. The header uses text and the installed ball icons are unchanged. Other screens inherit compatible theme and control styling. The three current tabs and all URLs remain until D2.

## Fonts and assets

Unmodified Latin WOFF2 files and their matching SIL Open Font License 1.1 texts were extracted from the following npm packages at version 6.0.1 with package scripts disabled. They are served under public/fonts. Other scripts use system fallbacks.

| Source | Faces | License |
| --- | --- | --- |
| @fontsource/barlow-condensed | 700 and 800 | [Barlow](../public/fonts/barlow-condensed-LICENSE.txt) |
| @fontsource-variable/oswald | 200–700 | [Oswald](../public/fonts/oswald-LICENSE.txt) |
| @fontsource-variable/inter | 100–900 | [Inter](../public/fonts/inter-LICENSE.txt) |

## Verification · 2026-12-28 UTC

- npm run lint, npm run typecheck, npm test (19/19), npm run test:integration (isolated PostgreSQL, signed PostgREST, concurrency, retries and 8/8 Playwright), Pages build with PAGES_BASE=/dynasty/ and git diff --check passed.
- Synthetic Home captures at 390×844. Browser assertions include default dark on a light device, local fonts, persisted light and motion choices, system changes, OS reduction, Escape and focus restoration, unavailable storage and 320px at 200% root font size.
- Solid palette calculations across background, surface and raised colours gave minimum muted text contrast 5.43:1, control borders 3.83:1 and primary action labels 7.95:1. These checks do not cover every composited state or replace device testing.
- The production build contains the four local fonts and three licenses. Verified font precaching, /dynasty/ start URL and scope, unchanged icon bytes and exclusion of 32 reference images and 55 draft assets. No operator password or privileged key detected. The Supabase client contains a literal key-type prefix for classification.
- Before promoting D1, verify installed iPhone appearance, large text, keyboard and safe areas, VoiceOver labels and motion settings. Keep first-invitation hosted authorization testing open. No hosted changes, production fixtures or artwork promotion.
