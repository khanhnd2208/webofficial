# 02 — Architecture

> Current architecture of the active application. Historical designs and retired
> routes live under `docs/archive/` (retired source: `docs/archive/src-archived.md`).

## 1. High-level architecture

```text
Next.js App Router (`src/app`)
├── Server Components ───────────────┐
├── Client Components ── fetch ──────┼──> `src/app/api/**`
└── Layouts / route-local UI          │       └── auth + validation
                                     │
                                     └──> services / feature services
                                              ├── MongoDB access
                                              └── Prisma/PostgreSQL access
```

The application uses a hybrid data strategy:

| Domain                                                                                        | Storage    | Main access layer                                                   |
| --------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------- |
| Auth.js users/accounts, profiles, inquiries, streaks                                          | MongoDB    | Native MongoClient, Mongoose models and `src/services`              |
| Self-paced courses, lessons, sections, progress, study sessions                               | PostgreSQL | `src/features/learn`                                                |
| Bookings: the schedule, free and busy time, appointments, history and web notices (`Booking*`)    | PostgreSQL | `src/features/booking`                                              |
| Removed modules (My Class, My Space tests, vocabulary)                                         | PostgreSQL | None; tables stay in `prisma/schema.prisma`, no code reads them     |
| Teaching courses and classes, Active Recall decks, Case Study, lecturer letters (`RecallLetter`, first opens per anonymous browser in `RecallLetterOpen`), scheduled closing of a course's Active Recall (`TeachingCourse.recallClosedFrom`/`recallClosedUntil`, applied as a filter in every learner read; a course the admin ended, `TeachingCourse.endedAt`, is filtered the same way for good, except its letters) | PostgreSQL | Prisma-backed services in `src/features/teaching` and `src/features/active-recall` |

User IDs in PostgreSQL are strings that reference the MongoDB Auth.js user ID;
there is no cross-database foreign key.

## 2. Active directory structure

```text
src/
├── app/                 Next.js pages, layouts and API route handlers
│   ├── admin/           server-guarded Admin Studio
│   ├── api/             HTTP boundary; auth and response wrappers
│   ├── page.tsx, ve-toi/, dat-lich/, chinh-sach/  public pages
│   ├── khoa-hoc/        course catalog (readers are served by my-space/courses)
│   ├── lop/, active-recall/  student class pages and revision
│   ├── my-space/        teaching workspace and course readers
│   └── fmt2026/, unreleased*/  finished events (closing notes)
├── components/          UI by area (teaching, active-recall, learn, marketing…) and
│                        shared UI: ui/, workspace/, forms/, site/, admin/, motion/
├── config/              routes, navigation, site metadata and shared constants
├── content/             editorial and marketing content kept separate from UI
├── features/            vertical slices: teaching, active-recall, learn, inquiries, booking;
│                        finished events: fmt2026, unreleased-*
├── lib/                 auth, database clients, API wrappers, validation and utilities
├── models/              Mongoose schemas for MongoDB-backed domains
├── services/            established business services shared by routes/components
├── types/               DTOs and shared TypeScript declarations
├── utils/               side-effect-free formatting and URL helpers

prisma/
├── schema.prisma        PostgreSQL models and enums
└── migrations/          committed Prisma migration history

src/test/                Vitest setup, database helpers, mocks and fixtures
e2e/                     Playwright tests
scripts/areas/           area map (areas.mjs) and its CI filter generator
```

## 3. Request and data flow

### Server-rendered page

```text
`src/app/**/page.tsx`
  → feature/service function
  → MongoDB or Prisma
  → serializable DTO
  → rendered HTML/RSC payload
```

Server Components should call services directly when no browser interaction is
needed. This avoids an unnecessary internal HTTP request.

### Client interaction

```text
Client Component
  → `fetch('/api/...')`
  → route handler in `src/app/api/**`
  → `withErrorHandling` / `withAuth` / `withAdmin` (teaching: `withClassAccess` and its siblings)
  → schema validation and service/repository
  → `{ ok: true, data }` or `{ ok: false, error }`
```

### Authentication and admin access

`src/lib/auth.config.ts` is the shared Auth.js configuration and defines the
JWT/session shape and custom Vietnamese sign-in page. `src/lib/auth.ts` adds the
MongoDB adapter and server-side callbacks. Every page under `src/app/admin` starts with
`requireAdmin()` (`src/app/admin/requireAdmin.tsx`), because a layout does not decide whether its
page runs; `pageGuards.unit.test.ts` next to it checks this for new pages too. The teaching
workspace is protected in `src/app/my-space/teaching/layout.tsx`; API protection is
independent and uses `src/lib/apiUtils.ts` plus `src/lib/apiAuth.ts`. `src/proxy.ts` (Next 16's
name for middleware) hands the requested path to the layouts; it does not check roles.

Besides the layout, every page under `/my-space/teaching` calls `getTeachingViewer()` or `getTeachingAdmin()`
(`src/app/my-space/teaching/viewer.ts`) before it reads anything; `pageGuards.unit.test.ts` fails
when a page does not.

Lecturers (`role: 'lecturer'`) reach a class through `TeachingClass.teacherUserId`, the MongoDB user
id. `src/features/teaching/apiAccess.ts` wraps the routes they may call: it checks that the class,
session, enrollment or course in the URL is theirs (404 otherwise) and blanks birth date, phone and
email in the response. When the class is archived, every method but GET answers 409 `CLASS_ARCHIVED` to a
lecturer; the page reads `useTeachingReadOnly()` to hide those controls. Every other teaching route
stays `withAdmin`.
`lecturerAccess.integration.test.ts` calls every handler as a lecturer, so a new route is admin only
until it is added to the list there.

`teacherUserId` has no foreign key, because users live in MongoDB. `userManagementService.ts` keeps the
two sides in step: a class can only be given to an account that is a lecturer now
(`assertLecturerAccount`), and changing a lecturer to another role clears `teacherUserId` on their
classes (`setUserRole`).

### Active, archived and removed modules

`src/config/moduleRegistry.ts` marks every product module `active` or `archived`. Active modules
fill the admin sidebar; archived ones move to `/admin/archive`. A finished event keeps its page
with a closing note and answers 410 from its public APIs (`src/features/fmt2026/availability.ts`).
A module nobody uses is deleted instead: its URLs answer 404, its data stays, and
`docs/archive/src-archived.md` names the last commit that has the code.

`/admin` holds what only the admin does: messages, bookings, users, self-paced courses and statistics. Running
a class (attendance, marks, the recall game) stays in `/my-space/teaching`, outside Admin, so that
lecturers without the admin role can be let in there. The admin menu links to it and marks the link
as leaving Admin.

The role is read from the MongoDB `users` collection during sign-in and
stored in the JWT. The configured admin email is a first-sign-in fallback; the
database role is the source used by normal authorization checks.
Every session checks that role again after five minutes (`src/lib/auth/roleFreshness.ts`), so a role
given or taken in `/admin/users` reaches people who are already signed in. Someone who opens the
teaching area right after becoming a lecturer gets it at once (`TeachingRoleGranted`).

### Bookings

`src/features/booking` holds the rules (`domain/`, pure and clock-free), the writes (`services/`),
the guest pages (`components/`) and the Studio page (`studio/`).

- **A request does not hold its time.** Only an approved appointment does. Approving one declines the
  waiting requests that overlap it and tells those people. The limits (four hours ahead, four weeks
  out, half-hour steps, one live request or appointment per account) are in `domain/rules.ts`.
- **Every write locks the one `BookingSchedule` row** (`services/store.ts`) before it reads, so two
  people cannot get the same time. Exclusion constraints in the migration are the second guard:
  approved appointments cannot overlap, nor can free time.
- **Sending twice is safe.** A request carries an idempotency key; every change names the `version`
  it was made against, and an outdated one is refused.
- **The owner is the admin account that turned booking on** (`BookingSchedule.ownerUserId`). Other
  admins see an explanation. `src/app/api/admin/booking/access.ts` checks this on every call.
- Owners can block time independently of free windows. A weekly series of up to 12 occurrences
  shares a series ID. New blocks must avoid confirmed appointments, pending requests and live
  proposals. Availability subtracts blocks, and approval rechecks them under the same lock.
- The transaction writes web notifications to the existing BookingMail table with state WEB.
  The inbox returns the latest 20 events for the guest or the owning admin. No booking email
  sender, retry endpoint or sweep runs, including for legacy rows.
- Times are stored in UTC and always shown in Vietnam time, whatever the visitor's device says.

## 4. Database clients and boundaries

### MongoDB

- `src/lib/dbConnect.ts`: cached Mongoose connection for application models.
- `src/lib/mongodbClient.ts`: `getMongoClient()`, the cached native `MongoClient` for the Auth.js adapter; a failed connect is retried on the next call.
- `src/models/*.ts`: schemas and model registration guards.
- `src/services/*.ts`: business operations; services return plain serializable data.

The two MongoDB clients are intentional because Auth.js requires a native
MongoClient while application domains use Mongoose.

### PostgreSQL

- `src/lib/prisma.ts`: Prisma 7 singleton using a `pg` pool and `PrismaPg`
  driver adapter.
- `prisma/schema.prisma`: source of truth for relational learning/tool data.
- `src/features/*/repositories`: feature-specific persistence operations.

Run migrations with `npm run db:migrate` locally or
`npm run db:migrate:deploy` in deployment environments.

## 5. Caching, uploads and public content

- Admin mutations revalidate affected public paths where applicable.
- Image uploads are written to `public/uploads/`, suitable for the current
  single-server VPS deployment but not for horizontal scaling.
- Editorial/marketing content is primarily composed from `src/content` and
  feature data; it is not equivalent to the archived `/blog` application.
- Global CSS: `src/app/layout.tsx` loads `globals.css`, which imports the
  `.mc` product theme (`workspace-theme.css`, about 10 KB gzipped). The theme
  stays global on purpose: `/admin`, `/lop`, `/my-space`, and
  shared form components use it, so per-layout imports would save little and
  risk unstyled screens. `learn.css` and `learn-book.css` are
  route-scoped to `/my-space/courses` and `/khoa-hoc`.

## 6. Testing harness

Vitest has three projects configured in `vitest.config.ts`:

| Project       | Environment | Scope                                               |
| ------------- | ----------- | --------------------------------------------------- |
| `unit`        | Node        | pure utilities, schemas, scoring and validation     |
| `integration` | Node        | MongoDB Memory Server plus PostgreSQL test database |
| `component`   | jsdom       | React components/hooks and Testing Library          |

Integration setup loads `.env.test` then `.env.local`, starts an in-memory
MongoDB instance, and requires an explicit `TEST_DATABASE_URL` for PostgreSQL;
it never falls back to a development or production `DATABASE_URL`.
`scripts/setup-test-db.sh` creates/applies migrations to the local PostgreSQL
test database.

Playwright tests live in `e2e/`. The GitHub Actions end-to-end job downloads
the production build from the build job and then invokes Playwright. When run
with `CI=true`, its config starts that already-built app; locally,
`npm run test:e2e` expects an already-running app at the configured base URL.
A failed CI run keeps `test-results/` for seven days (retry traces included).
Area ownership is documented in `docs/areas.md`.

## 7. Source-of-truth files

- URL and redirect policy: `src/config/routes.ts`
- Public navigation: `src/config/navigation.ts`; admin navigation: `src/config/moduleRegistry.ts`
- Site metadata and brand constants: `src/config/site.ts`
- Relational schema: `prisma/schema.prisma`
- API response/auth conventions: `src/lib/apiUtils.ts`, `src/lib/apiAuth.ts`
- Test projects and setup: `vitest.config.ts`, `src/test/`, `playwright.config.ts`
