# Dynasty

> A private, mobile-first basketball runs manager with fantasy-style player analytics.

Dynasty helps a group of friends organize basketball runs, confirm attendance, generate teams, record results, and discover how they perform with and against each other. It is inspired by the information density and player-card experience of Yahoo Fantasy, without requiring anyone to track individual box-score statistics.

**Released** · [M3 Statistics and Analytics](docs/M3-VERIFICATION.md) at `458c592`. The owner confirmed physical iPhone verification. [D1](docs/D1-VERIFICATION.md) is checkpointed locally at e7a51b0. [D2](docs/D2-VERIFICATION.md) was approved at c0d8d6a. [D3](docs/D3-VERIFICATION.md) was approved at 99a4533. [D4 booking and attendance](docs/D4-VERIFICATION.md) was approved at fad5a64. [D5 team generator](docs/D5-VERIFICATION.md) was approved at cf4cabb. [D6 Run Mode](docs/D6-VERIFICATION.md) was approved at 1d50df5. [D7 History and Recap](docs/D7-VERIFICATION.md) was approved at fcf8d5e. [D8 Player Directory and Profiles](docs/D8-VERIFICATION.md) was approved at caab686. [D9 Compare and Stats](docs/D9-VERIFICATION.md) was approved at 6f82f31. [D10 Preferences](docs/D10-VERIFICATION.md) was approved at 57e185d. [P1 safeguards](docs/P1-VERIFICATION.md) were approved at 659ddf8. [P2 design system](docs/P2-VERIFICATION.md) was checkpointed at 5b1e0a7. [P3 Login, Home and Runs](docs/P3-VERIFICATION.md) was approved at 87a03cb. [P4 Booking and Attendance](docs/P4-VERIFICATION.md) was checkpointed locally at e43ba83. [P5 courtside](docs/P5-VERIFICATION.md) was checkpointed at 5eb9f66. [P5A database foundation](docs/P5A-VERIFICATION.md) includes audited abandonment and remains disabled by default. P6–P12 precede D11. Open Account settings → Appearance to choose Summit Dark (default), Snowfall Light or Follow System, and reduce motion on this device.

## Product principles

- **Fast on the court:** select attendance, shuffle, adjust lineups, pick the winner, save.
- **Flexible:** suggested teams never dictate who actually plays. Uneven teams, guests and substitutes are normal.
- **Collaborative:** every authorized member can create players, events and games and edit ordinary records.
- **Accurate:** historical games store their own player lineups. Changing a name, attendance or soft teams does not rewrite past results.
- **Fun off the court:** sortable rankings, player cards, trends, teammate chemistry, rivalries and eventually balanced-team predictions.

## Product workflow (includes planned features)

1. Any member creates an event for a court booking or weekly run.
2. Members add confirmed players to attendance; create new players inline if needed.
3. Generate editable **soft teams** using Fisher–Yates in M2. Predictive balance is deferred to M5.
4. Add a game and select two soft teams. Copy their lineups into the game draft, then add/remove players freely.
5. Select the winner, optionally enter both final scores, and save.
6. The next game starts from the current event's default soft teams, not the previous game's substitutions. A separate rematch shortcut is deferred.
7. Open Stats for league records, a sortable leaderboard and player comparisons. Manage players remains available without games.

## Navigation

| Tab | Purpose |
| --- | --- |
| Home | Adaptive run preview, group performance and standings |
| Runs | Calendar, run creation/editing and game history |
| Players | Search, add, edit, archive, restore and open player profiles |
| Stats | League overview, leaderboard, swipeable profiles and a link to Players |

These are the local destinations. Legacy Events URLs redirect to Runs, retaining selected dates and detail links. Attendance, team building and games stay on run details.

## Technology choices

| Layer | Choice |
| --- | --- |
| Client | React, TypeScript, Vite |
| UI | Tailwind CSS, shadcn/ui; mobile-first, accessible components |
| App delivery | Installable PWA, GitHub Pages |
| Shared data | Supabase PostgreSQL, SQL migrations |
| Authentication | Supabase Auth, approved members, persistent sessions |
| Data access | Supabase client + transactional database RPCs where needed |
| Charts | Recharts |
| Tests | Vitest; Playwright for critical flows |
| Source control | Git + GitHub |

GitHub Pages hosts the static frontend, not a writable SQLite database or application server. Supabase provides the shared data and authorization layer. No separate Express server is planned for the MVP.

## Local development

Use Node 22.17+ and npm. Run `npm ci` and `npm run dev` at http://127.0.0.1:5173/. Missing configuration shows setup guidance. For a credential-free walkthrough of the automated flows use `npm run test:e2e` with Chrome installed. CI uses Playwright Chromium.

The hosted project has the Foundation, M1 and M2 migrations and an owner. Never bootstrap it again. Use an isolated database for test data. For local UI against an approved environment supply only the two public settings from `.env.example`. Keep database passwords in separate operator tooling.

1. For a completely separate local stack, use Docker and Supabase CLI. In ignored root `.env` set `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` for a development web client. Register Google's callback as `http://127.0.0.1:54321/auth/v1/callback`. Keep provider secrets out of VITE variables.
2. Run `supabase start` on a fresh local stack. Copy `.env.example` to `.env.local`, set the CLI's publishable key and restart Vite. Sign in with Google. An account alone grants no access.
3. A trusted operator verifies the Auth UUID and owner approval. In local SQL, run the following once for the first owner, replacing the placeholder. For subsequent approvals insert only a membership using the existing group UUID and role member. Set active to false to revoke.

```sql
with initial as (
  insert into public.groups(name) values ('Development') returning id
)
insert into public.memberships(group_id,user_id,role,active)
select id, '<verified-auth-uuid>'::uuid, 'owner', true from initial;
```

Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:db` (PostgreSQL 15+ tools on PATH, tested with 18), `npm run build` and `npm run test:e2e`. The database harness starts a disposable socket-only cluster with Auth stubs. To exercise Supabase itself run `psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p 54322 -U postgres -d postgres -f test/roles.sql` on a fresh local migrated instance.

For direct authenticated HTTP checks run `npm run test:api` with PostgreSQL tools, Python 3 and PostgREST (tested with 16.8) on PATH. This includes the SQL suite and uses only a private temporary socket and generated local JWTs. No hosted login or project key is required. Run `npm run test:integration` for the full SQL, HTTP and Playwright suite with two browser sessions. CI is configured for this path. Standalone `test:e2e` skips the database-backed cases. Regenerate the selected read-model row types with `npm run types:db`. Use only synthetic local data.

## Milestone 1 walkthrough

Create a run from Home or select a date under Runs. Start time is Toronto local time. Open Add players, search the roster, or create and confirm a guest. Attendance groups responses as Going, Maybe, Out and No response. Use the removal button to clear a response. Use Players for player edits, archive and restore. Share the event link with an approved member and use Refresh after changes on a second device. Visual styling is provisional until M4.

## Milestone 2 walkthrough

Open a booking and expand Team builder. Generate a preview and save the shared teams. Add a game, choose sides, adjust the actual participants, pick the winner and save. Scores are optional. The next game starts from saved teams. Use Correct to fix a result or Archive to exclude it. Archived games offers Restore, which makes that game count again.

## Pages and installation

The workflow checks PRs and supports manual dispatch. Publishing requires explicit authorization, default branch, Pages Actions setup and repository variables matching the two public client settings. The project base is `/dynasty/` and the app callback is `https://virain6.github.io/dynasty/`. Allow exactly the full app URL including trailing slash in Supabase Auth. Google redirects to the provider's Auth callback. Apply migrations separately. On iOS open in Safari, choose Share → Add to Home Screen. Close all app windows and reopen to pick up a waiting worker.

## Documentation

| File | Read for |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Mandatory repository guidance for Codex and contributors |
| [Product requirements](docs/PRODUCT.md) | Scope, workflows, behavior, edge cases and acceptance criteria |
| [UI/UX design](docs/DESIGN.md) | Mobile layouts, fantasy-style stats, interactions |
| [Architecture](docs/ARCHITECTURE.md) | Frontend/backend structure, security, deployment and data flow |
| [Database](docs/DATABASE.md) | Proposed relational model, constraints, mutation semantics |
| [Analytics](docs/ANALYTICS.md) | Metric definitions, model design, balanced team generation |
| [M1 release review](docs/M1-RELEASE.md) | Dry run, security, compatibility and rollback |
| [Backup and recovery](docs/BACKUPS.md) | Free-plan coverage, manual export, key custody and local restore drill |
| [Foundation review](docs/FOUNDATION.md) | Authorization evidence, operational risks and outstanding checks |
| [Implementation plan](docs/PLAN.md) | Milestones and M1 implementation |
| [UI feedback](docs/UI-FEEDBACK.md) | Observations for the M4 redesign |
| [Teams and Games](docs/M2-PLAN.md) | Approved M2 workflow, decisions and acceptance tests |
| [Roadmap](docs/ROADMAP.md) | Implementation milestones, tests and definition of done |
| [Decisions](docs/DECISIONS.md) | Agreed direction, proposed defaults and open decisions |

## Non-goals for the first release

No automatic Messenger bot, shot-by-shot statistics, individual points/rebounds/assists, payments, public league discovery, live scoreboard, or complex court-rotation engine. Share formatted teams, event links and eventually recaps instead.

## Project handoff

Open this folder as a local Codex project. Ask Codex to read `AGENTS.md`, then the documentation, inspect the existing repository, and implement one roadmap milestone at a time. Keep these documents updated as product decisions change.
