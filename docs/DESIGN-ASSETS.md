# Design asset inventory · P1

Reviewed against local checkpoint `57e185d`. The product directions are approved. This inventory recommends how to keep the sources reproducible without publishing reference artwork as application files. Preserve original files and paths in a separate artwork checkpoint.

## Version control

There are 116 files under docs/design. The original handoff and 32 reference boards account for 38 tracked files. At D10 the five packages below were untracked. They add 78 files totalling 40,837,288 bytes (38.9 MiB).

| Local directory under docs/design | Files | Recommended treatment |
| --- | ---: | --- |
| brand | 55 | Preserve all 24 SVG masters (M5-C, upright Summit 03 and C2 in eight colours) and the seven supplied standard and maskable icons. Retain the 24 matching colour PNGs as original handoff files until reproducible regeneration is verified. |
| branding-assets | 4 | Preserve README.md, achievements.md, backgrounds/signature.png and the login composition guide. Use only an optimized text-free background in the app, with the actual vectors and live Google control. |
| championship-assets | 5 | Preserve README.md, backgrounds/forest-banner.png and poster, standings and Legacy guides. The illustrative example in the README is not an official title. P7 has a separate approval gate. |
| photography-assets | 7 | Preserve README.md, clean Home, Profile and Compare originals and their three guides. Keep The Summit, The Ascent and The Arena distinct from the export assets. |
| share-assets | 7 | Preserve README.md, the three clean masters and matching guides. Summit is for Session Recap, Valley for Top Five and Ascent for Personal Performance. |

**Approved treatment** · The owner approved preserving all five supplied packages in public Git for artwork they are authorized to redistribute. This includes illustrative names and statistics in the ten newer reference images and the championship README example. The approval excludes real private records, credentials, local captures and database material. Keep design masters and mockups out of production builds.

## Privacy and suitability

- Read all five new Markdown files and reviewed the supplied artwork. The brand folder has no README. The adjacent Signature specification and the design system identify the source vectors. Some guides contain names, dates, title counts and results. These are illustrative and unsuitable for fixtures, live records or baked-in production UI.
- Checked text and SVG sources for common privileged credential forms, private paths, active scripts and external links in SVG markup. No such sensitive content was identified. The icon PNGs and 32 original JPEGs carry EXIF colour-space and dimension tags, with no GPS or owner fields found. No text or EXIF chunks were found in the new photographic PNGs. These checks do not certify redistribution rights.
- Only verified derivatives should enter source imports or public assets. Keep full-size originals, poster examples and generated UI mockups outside the build. Do not substitute generated lettering for the vectors. Preserve the current installation icons until the approved brand phase and device checks.

## Production boundary

P1 built with the existing Pages base. The local audit compared all 116 design files against each of 20 production files, including the service worker, for exact contents and base64 embedding. No matches or docs/design references appeared. Source inspection found no runtime imports of the five packages. CSS explicitly excludes the design tree. Production icons still match public assets and local fonts are precached. The byte check alone would not detect transformed derivatives. Repeat source/import review and bundle inspection when P2 onward deliberately introduce optimized artwork.
