# 04 — Architecture Decision Records & Changelog

> This document captures *why* key architectural decisions were made.  
> Format: **ADR-NNN** — Decision → Context → Rationale → Consequences.

## Current-state note (2026-12-22)

The active application has moved beyond several early ADRs. The current source
of truth is `docs/02-ARCHITECTURE.md`: it uses MongoDB/Mongoose for auth and
content domains, Prisma/PostgreSQL for teaching, Active Recall and courses,
and protects admin pages with `src/app/admin/requireAdmin.tsx`. My Class, My Space
tests, vocabulary, posts and messages were removed on 2026-12-22, so ADR-013 to ADR-017 and the
`constants.ts` of ADR-006 describe code that is no longer here. ADRs below are retained as historical decisions; when an
ADR conflicts with active code, current code and the architecture document win.

---

## ADR-001 — Auth.js Split Config (Edge + Node.js)

**Date:** Project inception  
**Status:** Historical / superseded for active route protection

**Decision:** Split Auth.js configuration into `auth.config.ts` (edge-safe) and `auth.ts` (Node.js full).

**Context:** Next.js Middleware runs in the **Edge Runtime**, which forbids Node.js-only modules (crypto, net, tls, mongoose). Auth.js's `MongoDBAdapter` uses the native MongoDB driver which requires Node.js. We need both: a middleware that guards routes AND a full auth handler that writes sessions to MongoDB.

**Rationale:** This is the officially documented Auth.js v5 pattern for edge compatibility. `auth.config.ts` contains only the Google provider setup and cookie/session options — no external I/O. `auth.ts` extends it with the MongoDB adapter and `jwt`/`events` callbacks that query the database.

**Consequences:**
- The original design used `middleware.ts` as the edge guard; the active code now
  guards pages with `src/app/admin/requireAdmin.tsx` and keeps API checks at route level.
- API routes and server components import from `auth.ts` — full power, Node.js runtime.
- Cookie names/options are duplicated across both files and **must be kept in sync manually**.

---

## ADR-002 — Dual MongoDB Client (Mongoose + Native MongoClient)

**Date:** Project inception  
**Status:** Active

**Decision:** Maintain two separate MongoDB connection objects — Mongoose (`dbConnect.ts`) for application data and the native `MongoClient` (`mongodbClient.ts`) for the Auth.js adapter.

**Context:** Auth.js's `MongoDBAdapter` requires a native `MongoClient` instance. Mongo-backed application models use Mongoose, while vocabulary, teaching and My Space test data now use Prisma/PostgreSQL.

**Rationale:** Forcing Mongoose to share its internal connection with the adapter would require extracting the underlying driver connection — a fragile coupling. Keeping two pools (max 10 connections each) is simpler and avoids cross-framework interference. On a free-tier Atlas cluster this is acceptable; revisit if pool count becomes a concern.

**Consequences:** Two connection pools to monitor. Both use the global cache pattern (`global._mongoClientCache`, `global.mongoose`) to prevent exhausting connections during Next.js hot-reload in development.

---

## ADR-003 — Centralized API Wrappers (`apiUtils.ts`)

**Date:** Phase 3 Refactoring (2026-03-19)  
**Status:** Active

**Decision:** All API route handlers must use `withAuth`, `withAdmin`, or `withErrorHandling` higher-order functions from `src/lib/apiUtils.ts` instead of writing inline `try/catch` and auth checks.

**Context:** Before this change, all 27 API route files contained identical boilerplate:

```typescript
// This exact pattern was copy-pasted 27 times:
export async function GET(request: NextRequest) {
  try {
    const user = await getApiUser(request);
    if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    // ... actual logic
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
```

Additionally, some admin routes used `auth()` directly while others used `isAdmin()` from `apiAuth.ts`, creating two different auth check paths for the same purpose.

**Rationale:** DRY (Don't Repeat Yourself). Centralizing auth + error handling means:
1. Security fixes (e.g., changing the 401 message) apply to all routes simultaneously.
2. Adding new cross-cutting concerns (rate limiting, logging) requires changes in one place.
3. Route handlers contain only business logic — easier to read and test.
4. Consistent response format is enforced structurally, not by convention.

**Consequences:**
- All route exports changed from `export async function GET(...)` to `export const GET = withAuth(...)`.
- Route handlers no longer receive `{ params }` as a second argument — they receive `context` and must `await context!.params`.
- The `!` non-null assertion on `context` is required for dynamic routes because `withErrorHandling`/`withAuth`/`withAdmin` type `context` as optional (it's absent for non-dynamic routes).

---

## ADR-004 — Unified API Response Envelope `{ ok, data/error }`

**Date:** Phase 3 Refactoring (2026-03-19)  
**Status:** Active

**Decision:** Every API response must be wrapped in `{ ok: true, data: T }` or `{ ok: false, error: string }`. No bare data responses, no `{ success, role }` ad-hoc shapes.

**Context:** Before Phase 3, admin user routes returned bare shapes like `{ error: 'Forbidden' }` (no `ok` field) or `{ success: true, role }` (no `data` wrapper), while all other routes used `{ ok: false, error }`. Client code had to handle both.

**Rationale:** A consistent envelope lets every fetch call use the same check:
```typescript
if (!json.ok) { /* handle error */ }
const data = json.data;
```
This eliminates defensive checks like `if (json.error || !json.success)` scattered through client components.

**Consequences:** `UserDetailPanel.tsx` was updated to unwrap `json.data` after the admin user detail route changed from returning bare data to `{ ok: true, data: detail }`.

---

## ADR-005 — Nullish Coalescing (`??`) for Mongoose Model Registration

**Date:** Phase 3 Refactoring (2026-03-19)  
**Status:** Active

**Decision:** All Mongoose model registration guards use `??` (nullish coalescing), not `||` (logical OR).

**Context:** The standard Next.js pattern for preventing model re-registration during hot-reload is:

```typescript
const Model = mongoose.models.ModelName || mongoose.model('ModelName', Schema);
```

Before Phase 3, approximately half the model files used `||` and half used `??`. This inconsistency was identified during audit.

**Rationale:** `||` is a **falsy check** — it falls through on `0`, `''`, `false`, or `null`. `??` is a **nullish check** — it only falls through on `null` or `undefined`. A registered Mongoose model is a real object and will never be falsy, so the behaviors are equivalent here. However:
1. `??` is semantically more precise (we want to check "not yet registered", not "not truthy").
2. Consistency across all model files prevents future confusion or bugs if the pattern changes.
3. Using `??` everywhere makes the intent explicit: "use the cached model if it exists, otherwise create it."

**Consequences:** All 8 model files updated. No runtime behavior change.

---

## ADR-006 — Centralized Constants (`src/config/constants.ts`)

**Date:** Phase 3 Refactoring (2026-03-19)  
**Status:** Active

**Decision:** All magic numbers (pagination limits, content length caps, TTLs, polling intervals, file size limits) must be defined in `src/config/constants.ts` and imported by name.

**Context:** Before Phase 3, numbers like `2000` (term limit), `5 * 1024 * 1024` (upload size), `30000` (notification polling) appeared inline in multiple files — schema validators, API routes, and client components — with no documentation of their meaning.

**Rationale:**
- A magic number like `500` in `WordStatsSchema` — is that "max history entries" or "max words"? Named constants are self-documenting.
- Changing a limit (e.g., raising max terms to 3,000) requires finding and updating every occurrence. With a named constant, it's a one-line change.
- Named constants can be shared between the schema validator *and* the client-side UI that enforces the same limit.

**Consequences:** Any new limit or configuration value must be added to `constants.ts` first, then imported. Inline magic numbers in schema files, API routes, or components are a code smell.

---

## ADR-007 — Navigation as Configuration (`src/config/navigation.ts`)

**Date:** Phase 3 Refactoring (2026-03-19)  
**Status:** Active

**Decision:** Navigation link arrays (`NAV_LINKS`, `USER_MENU_LINKS`) are defined once in `src/config/navigation.ts` and imported wherever needed.

**Context:** Before Phase 3, `Navbar.tsx` contained a hardcoded `NAV_LINKS` array inline. Any component needing the same links (e.g., a mobile menu, a sitemap, breadcrumbs) would have to duplicate the array or import from `Navbar.tsx` (creating a component-as-data dependency).

**Rationale:** Navigation is configuration, not UI logic. Extracting it makes the data shareable and avoids coupling the data definition to any particular UI component.

**Consequences:** `Navbar.tsx` now imports `NAV_LINKS` from `@/config/navigation`.

---

## ADR-008 — PostgreSQL for Personality Test Module (Hybrid DB Strategy)

**Date:** 2026-03-26  
**Status:** Archived (2026-07-12; implementation removed from active routes/build, data preserved)

**Decision:** The Personality Test module used **PostgreSQL** for all data storage (sessions, responses, results), while the then-active features continued using MongoDB/Mongoose.

**Context:** The Personality Test module handles structured survey data with:
- Fixed schema (57 questions, 5 demographic fields, denormalized scores)
- Percentile calculations requiring cross-session aggregation (`PERCENT_RANK()`)
- ACID transactions (session + 57 response rows inserted atomically)
- Relational integrity (sessions → responses → results via foreign keys)

MongoDB's document model works well for flexible content (blog posts, vocab sets), but relational survey data benefits from SQL's strengths: aggregation functions, `ON CONFLICT` upserts, window functions, and referential integrity constraints.

**Rationale:**
1. **Structured data** — personality test responses have a fixed, predictable schema. SQL tables with proper types (`SMALLINT`, `NUMERIC(4,2)`, `JSONB`) are more efficient than schemaless documents.
2. **Aggregation** — percentile calculation uses `PERCENT_RANK() OVER (ORDER BY score)` which is native SQL. Doing this in MongoDB requires `$setWindowFields` (available but less ergonomic).
3. **Transactions** — inserting a session + 57 responses atomically is a natural fit for SQL transactions. MongoDB transactions require replica sets.
4. **PostgreSQL already available** — the VPS already runs PostgreSQL 16 for another project (`chijuly_erp`).

**Implementation:**
- `src/lib/pgPool.ts` — Singleton connection pool (reads `DATABASE_URL` or `PG_*` env vars)
- `src/lib/pgMigrate.ts` — Standalone migration script (run via `npx tsx`)
- `src/models/PersonalityTest.ts` — Data access layer (replaces Mongoose model)
- 3 tables: `personality_test_sessions`, `personality_test_responses`, `personality_test_results`
- VPS database: `khanhwebsite` on `localhost:5432`, user `khanhwebsite`

**Consequences:**
- Two database connections to maintain (MongoDB pool + PG pool)
- `pg` + `@types/pg` added to dependencies
- `.env.local` requires `DATABASE_URL` for PostgreSQL
- Migration must be run manually: `DATABASE_URL=... npx tsx src/lib/pgMigrate.ts`
- No ORM — raw SQL via `pgPool.query()` for maximum control and transparency

---

## ADR-009 — Demographic Data Collection in Personality Test

**Date:** 2026-03-26  
**Status:** Archived (2026-07-12; research feature inactive, data preserved)

**Decision:** Collect 5 demographic fields (full name, university, student year, cumulative GPA, self-rated intelligence) before personality test questions, stored alongside test session data.

**Context:** The personality test serves a dual purpose: (1) a fun personality assessment tool for users, and (2) an academic research survey. The demographic fields align with a Google Forms-based survey instrument used in organizational behavior research.

**Rationale:** Collecting demographics enables:
1. Cross-tabulation of personality scores by university, year, GPA — research value.
2. Correlation analysis between self-rated intelligence and actual personality traits.
3. The tool functions as both a standalone personality test AND a structured survey.

**Implementation:**
- `DemographicData` interface in `types/personalityTest.ts`
- Dedicated "demographics" phase in `PersonalityTestWizard.tsx` (between intro and BFI questions)
- Stored in `personality_test_sessions` table columns (not a separate table — one-to-one with session)
- Validation: fullName required, GPA 0-4.0, intelligence 1-10, studentYear 1-5

**Consequences:** Users must fill demographics before starting the test. All fields except fullName could potentially be made optional in the future without schema changes (columns already allow NULL).

---

## Phase 4 — Personality Test Module + PostgreSQL Migration

**Date:** 2026-03-26  
**Scope:** New feature module + database migration

### Files Created

| File | Purpose |
|------|---------|
| `src/lib/pgPool.ts` | PostgreSQL connection pool singleton |
| `src/lib/pgMigrate.ts` | Migration script — creates 3 tables + trigger |
| `src/lib/personalityScoring.ts` | BFI-2-S + SD3 scoring engine (57 questions, attention checks, archetypes) |
| `src/models/PersonalityTest.ts` | PostgreSQL data access layer (queries, transactions) |
| `src/services/personalityTestService.ts` | Business logic + DTO conversion |
| `src/types/personalityTest.ts` | All TypeScript types (DemographicData, QuestionConfig, DTOs, etc.) |
| `src/app/api/personality-test/route.ts` | GET (config+history) + POST (submit with demographics) |
| `src/app/api/personality-test/[id]/route.ts` | GET specific test session result |
| `src/app/personality-test/page.tsx` | Server component — test page |
| `src/app/personality-test/results/[id]/page.tsx` | Server component — results page |
| `src/components/personality-test/PersonalityTestWizard.tsx` | Multi-phase test UI (demographics → BFI → SD3 → review) |
| `src/components/personality-test/PersonalityTestClient.tsx` | Client orchestrator |
| `src/components/personality-test/PersonalityResultsDashboard.tsx` | Results visualization |
| `src/components/personality-test/PersonalityTestHistory.tsx` | Past test sessions list |

### Dependencies Added

| Package | Purpose |
|---------|---------|
| `pg` | PostgreSQL client library |
| `@types/pg` | TypeScript types for pg |

### Database (PostgreSQL)

| Table | Purpose |
|-------|---------|
| `personality_test_sessions` | Session metadata + demographics (uuid PK, user\_id, 5 demographic columns) |
| `personality_test_responses` | Individual answers (session\_id FK, test\_type, item\_number, value, form\_order) |
| `personality_test_results` | Denormalized scores, percentiles, archetype JSONB (session\_id FK UNIQUE) |

### VPS Deployment

- PostgreSQL database `khanhwebsite` created with user `khanhwebsite`
- `DATABASE_URL` added to `/var/www/webofficial/.env.local`
- Migration run successfully — 3 tables + trigger created
- App built and restarted via PM2

---

## Phase 5 — Excel Export Fix, Automated Tests (2026-03-26)

**Scope:** Personality Test module — production hardening pass.

### Problems Fixed

| # | Problem | Root Cause | Fix |
|---|---------|------------|-----|
| 1 | Excel export showed generic "Export failed" | Client only checked `res.ok`, never read JSON error body | Improved `handleExport` to parse JSON error body and show real server message |
| 2 | `NextResponse(Buffer)` TypeScript error | Node.js `Buffer` not assignable to `BodyInit` in strict types | Convert via `.buffer.slice()` to `ArrayBuffer`, cast to `BodyInit` |
| 3 | Excel column headers didn't match Google Form | Using internal verbose labels with formOrder prefix | Rewrote `bfiGFHeader()` / `sd3GFHeader()` to produce clean `BFI [N] — text` format |

### Files Changed

| File | Change |
|------|--------|
| `src/app/admin/personality-test/page.tsx` | `handleExport`: reveal real error, `document.body.appendChild(a)` fix, empty blob guard |
| `src/app/api/admin/personality-test/report/route.ts` | Full rewrite: clean column headers, correct ArrayBuffer type, `autoFitColumns`, `computeStats` helper, error logging |
| `src/lib/__tests__/personalityScoring.test.ts` | **New** — 37 automated tests for scoring engine |
| `vitest.config.ts` | **New** — Vitest config with `@/` path alias |
| `package.json` | Added `test`, `test:watch`, `test:coverage` scripts |

### Test Coverage (37 tests — all PASS)

| Suite | Tests |
|-------|-------|
| Question Configuration | 11 |
| `getEffectiveScore` | 2 |
| `validateAttentionChecks` | 4 |
| `scorePersonalityTest` | 11 |
| Domain Composition | 6 |
| Score Level Thresholds | 3 |

### Key Findings from Tests

- **BFI-2-S Open-Mindedness: 5 scored items** (attention check at fo25 borrows from O domain position — by design, excluded from scoring)
- **SD3 Narcissism: 8 scored items** (attention check at fo17 borrows from N domain position — by design, excluded from scoring)
- **SD3 Machiavellianism: 0 reversed items** ✓ (all 9 items non-reversed, as per Jones & Paulhus 2014)
- **SD3 Narcissism reversed**: N11R (fo5) + N15R (fo20) ✓
- **SD3 Psychopathy reversed**: P20R (fo6) + P25R (fo21) ✓

### Run Tests

```bash
npm test              # run once
npm run test:watch    # watch mode
npm run test:coverage # with coverage report
```

---

```  
**Scope:** Codebase-wide standardization after system assessment scored 6.3/10.

### Files Created

| File | Purpose |
|------|---------|
| `src/lib/apiUtils.ts` | `withAuth`, `withAdmin`, `withErrorHandling`, `apiSuccess`, `apiError` |
| `src/config/constants.ts` | All magic numbers and application limits |
| `src/config/navigation.ts` | `NAV_LINKS`, `USER_MENU_LINKS` |
| `src/utils/formatNumber.ts` | `formatNumber()` extracted from `page.tsx` |
| `src/types/mongoose.ts` | `LeanDoc<T>`, `WithId<T>` type utilities |
| `docs/` | This documentation directory |

### Files Modified

| File | Change |
|------|--------|
| `src/utils/formatDate.ts` | Added `timeAgo` alias, `formatDateShort()` |
| `src/utils/index.ts` | Added `formatNumber` to barrel export |
| `src/app/page.tsx` | Replaced inline `formatDate`/`formatNumber` with shared util imports |
| `src/components/Navbar.tsx` | Replaced inline `NAV_LINKS` and `timeAgo()` with shared imports |
| **All 8 model files** | `\|\|` → `??` in model registration pattern |
| **26 API route files** | Refactored to use `withAuth`/`withAdmin`/`withErrorHandling` wrappers |
| `src/app/admin/users/UserDetailPanel.tsx` | Updated to unwrap `json.data` after admin user route format change |

### Net Impact

- **~800+ lines removed** (boilerplate auth checks and try/catch blocks)
- **0 TypeScript errors** after refactoring
- **`npx next build` passed** — all 27 API routes and all pages compiled successfully

---

## ADR-010 — Personality Test Results: Bilingual i18n Module + Modular Dashboard

**Date:** Phase 9  
**Status:** Active

**Decision:** Extract all UI strings into a dedicated `i18n.ts` module with full EN/VI support, and refactor the monolithic 1181-line `PersonalityResultsDashboard.tsx` into a modular component architecture with 13+ sub-components.

**Context:** The original results dashboard was a single monolithic Vietnamese-only file. User requirements demanded: (1) English as default language with toggle, (2) professional-grade percentile visualization, (3) prominent expand signals, (4) production readiness for student users. The monolithic structure made all of these changes risky without modularization.

**Rationale:**
- **i18n module** (`i18n.ts`): TypeScript interface-driven, compile-time safety for all keys. Vietnamese translations use natural language with English terminology annotations (e.g., "Hướng ngoại (Extraversion)") for academic accuracy.
- **Trait insights module** (`traitInsights.ts`): Separated from component to enable independent content updates without touching UI code.
- **Component decomposition**: Each visual section (RadarChart, PercentileGauge, TraitCard, ArchetypeCard, etc.) is a standalone function component with typed props — enables independent testing and reuse.
- **Reference group IDs**: Hardcoded to match `normativeData.ts` REFERENCE_GROUPS (`"bfi2-internet"`, `"sd3-community"`) to prevent API 400 errors.

**Consequences:**
- Adding a new language requires only adding a new `UI_XX` object in `i18n.ts` and corresponding entries in `traitInsights.ts`.
- Trait insight content can be updated by non-developers editing `traitInsights.ts`.
- Attention check failures now correctly show computed scores with a warning banner (educational value preserved).
- The floating language toggle (`LangToggle`) is positioned at `fixed right-4 top-20 z-50` — may need adjustment if navbar height changes.

---

## ADR-011 — HANOICAM Product Restructure (Three Domains)

**Date:** 2026-07-12  
**Status:** Active (phased)

**Decision:** Split the product into Personal brand / Teaching / Tools, with Vietnamese public URLs, admin-only tools, and a dedicated PostgreSQL teaching domain (Course → Module → Lesson + Enrollment + Progress).

**Context:** The site mixed blog, vocabulary learning, admin tools, and future teaching into one learner dashboard and public nav. Personality Test research remains archived.

**Rationale:** Clear audience boundaries reduce accidental public exposure of tools, preserve SEO via `/blog` → `/bai-viet` redirects, and let teaching grow without overloading Posts or VocabSet.

**Consequences:**
- Route map: `src/config/routes.ts`, `docs/01-ROUTE_MAP.md`
- Public nav: Trang chủ · Bài viết · Giảng dạy (no Tools/Vocabulary)
- Teaching data lives in Prisma models; MongoDB kept for auth/posts/profile/messages/streak in this phase
- Tool isolation and R2 media follow in later phases

---

## ADR-012 — Master Brand Duy Khánh (HANOICAM Editorial)

**Date:** 2026-07-13  
**Status:** Active (phased)

**Decision:** Elevate **Duy Khánh** to the site-wide master brand. Keep **HANOICAM** as the editorial/journal brand only. Keep **NDK** as a personal mark. Public navigation and footer are driven by a publish-gated IA map (`draft` | `published`) so unfinished service/lab/contact routes never appear as dead links.

**Context:** The previous three-domain IA still presented HANOICAM as the whole website. The restructure program positions the site as a Personal Knowledge & Advisory Studio with four tracks (Đồng hành, Học, Journal, Góc của Khánh) under one personal brand.

**Rationale:** Visitors should understand who helps whom and how before they meet the journal. Separating editorial identity from the master brand avoids SEO and brand confusion when services and learning open. Publication gates prevent empty marketplace-style navigation.

**Consequences:**
- `SITE_NAME = 'Duy Khánh'`, `EDITORIAL_NAME = 'HANOICAM'` in `src/config/site.ts`
- Desktop/mobile/footer chrome consume `src/config/navigation.ts` helpers; contact CTA is separate from nav links and login
- Shared marketing primitives live under `src/components/marketing/`
- Homepage/About/services/inquiries ship in later phase branches; Phase 1 does not invent placeholder content
- Supersedes ADR-011 navigation labeling; ADR-011 teaching/tools data boundaries remain

---

## ADR-013 — My Space Tests Learning Workspace (personal progress + guest identity)

**Date:** 2026-08-12
**Status:** Active

**Decision:** Treat `/my-space/tests` as a Learning Workspace with personal progress. Persist optional ownership on `SpaceTestSession` (`userId` for Auth.js users, `guestId` for anonymous learners via a first-party HttpOnly cookie). Catalogue DTOs expose `displayOrder` and `personalProgress` instead of global attempt aggregates.

**Context:** The public catalogue previously showed site-wide attempt counts and averages that learners could mistake for personal data. Scaling to dozens of subjects also made horizontal chip filters brittle. Progress needed to work without forcing login, then merge cleanly after sign-in.

**Rationale:**
- Guest cookie UUID (1 year, `SameSite=Lax`, HttpOnly) avoids hardware fingerprinting while still enabling device-local history.
- Claim endpoint is idempotent and runs after login so dual-read (`userId` + `guestId`) prevents progress flicker.
- Play APIs authorize by ownership, not bare `sessionId`.
- `displayOrder` (admin-controlled, title tie-break) keeps chapter order stable (Chapter 2 before Chapter 10).

**Consequences:**
- Public UI no longer shows global attempt/average stats; admin analytics retains them.
- Orphan historical sessions remain for analytics but never appear in personal progress.
- New migration `20260812100000_myspace_learning_workspace` backfills `displayOrder` and adds ownership columns.

---

## ADR-014 — My Class standalone learning hub

**Date:** 2026-08-13
**Status:** Active

**Decision:** Build My Class as a PostgreSQL domain independent of the older Course/My Space Tests models. Knowledge Units are reusable identities with draft/published revisions. Tests score on the server, persist snapshots for authenticated learners, and attach the active cohort at submit time. Analytics report weighted KU evidence without mastery labels.

**Consequences:**
- Public queries read `currentPublishedRevision` only and require the full published Course → Lesson → Section → KU chain.
- Membership uses `activeCourseUserKey = courseId:userId` so one user can be active in only one cohort per course.
- Pending roster emails activate during server-side Auth.js sign-in and never block login.

---

## ADR-015 — My Class Study Tool visual language

**Date:** 2026-08-15
**Status:** Active

**Decision:** Give My Class (learner + admin studio) its own Study Tool grammar — hairline structure, near-square radii (2/4/6/10), typographic emphasis, color reserved for state — instead of matching the public Editorial soft-card/pastel language. Tokens live under `.mc` in `src/app/workspace-theme.css`; rules live in `docs/09-DESIGN_SYSTEM.md` and `.cursor/rules/my-class-ui.mdc`.

**Context:** Soft cards and pastel washes applied uniformly made hierarchy impossible to scan. Editorial marketing pages succeed via rules and type, but forcing that full grammar onto a dense learning product would hurt information density.

**Consequences:**
- Reader shows one reading level at a time via segmented control (persisted per course).
- `McCard` is deprecated in favor of `McRows`/`McPanel`; admin shares `.mc` via `src/app/admin/my-class/layout.tsx`.
- Guard test `designSystem.unit.test.ts` fails on banned utilities.

---

## ADR-016 — My Class in-place authoring on the learner surface

**Date:** 2026-08-15
**Status:** Active

**Decision:** Admins edit My Class on the same learner workspace (`/my-space/my-class/[courseSlug]?edit=1`) instead of only in Studio. Draft/unpublished structure is loaded through a dedicated authoring path (`findAuthoringCourse` + `/api/admin/my-class/authoring/**`) gated by `withAdmin`. Public `/api/my-class/**` routes stay published-only.

**Context:** Studio's content tab was always-on editing with a parallel tree, while the learner page already had outline, reader, and structural IDs. LMS tools such as Moodle use a turn-editing-on toggle on the real student view.

**Consequences:**
- `?edit=1` is ignored unless `session.user.role === 'admin'`.
- Authoring mappers prefer the latest DRAFT revision and keep empty lessons/sections so newly created nodes are visible immediately.
- Mutations reuse existing admin node/reorder/attach APIs; tests and vocab attach via picker rather than inline builders.
- Progress writes (`postView`, complete) are disabled while editing.

---

## ADR-017 — My Class question bank + test library

**Date:** 2026-08-16
**Status:** Active

**Decision:** My Class assessment uses a global question bank (MCQ single, MCQ multi, fill-in-the-blank with character boxes, Bloom 1–6, subject/nested-topic/tags, KU links) and a course-independent test library. Named tests are attached to course/lesson/section through `MyClassTestPlacement`. SpaceTest/`McqQuestion` stays a separate bank.

**Context:** The previous `MyClassQuestion` model stored a single `correctKey` and FOUNDATION/ACADEMIC/EXPERT `level`, and each `MyClassTest` could live in only one course via `courseId` + `scope`. Filtering by course overwrote the knowledge-unit filter. Admins could not reuse a test across courses.

**Consequences:**
- Answer keys live in `answer Json` (Zod discriminated union). Attempts store `placementId`, `courseId`, `response`, `answerSnapshot`, and `earned`/`max`.
- Topic `path` is materialized so descendant filters use `startsWith`.
- `TEST_KU_OUT_OF_COURSE` is a publish warning, not a blocker.
- Public play URLs stay `/my-space/my-class/[courseSlug]/tests/[testSlug]` and resolve the most specific published placement.
- Studio bank is `/admin/my-class/bank`; `/admin/my-class/questions` redirects there.

---

## Changelog — Giáo viên cùng dùng hệ thống (2026-12-23)

- Ba vai trò: admin, giáo viên, sinh viên. Admin cấp quyền ở **Người dùng** và chọn giáo viên phụ trách khi tạo lớp hoặc trong **Thiết lập**. Giáo viên chỉ thấy lớp của mình.
- Cấp hoặc bỏ quyền có hiệu lực trong 5 phút, không cần đăng xuất. Bỏ quyền giáo viên thì các lớp về lại admin.
- Lớp đã lưu trữ: giáo viên chỉ xem và xuất sổ điểm được, không sửa được. Admin vẫn sửa và khôi phục được.
- Đổi giáo viên phụ trách thì giáo viên cũ không còn thấy lịch sử gọi tên của lớp đó.
- Cấp hoặc bỏ quyền admin, bỏ quyền giáo viên đang có lớp: trang **Người dùng** hỏi lại trước khi đổi.

---

## Changelog — Tái cấu trúc, đợt 2: gỡ phần đã ngưng (2026-12-22)

- Gỡ code của My Class, bài kiểm tra My Space, từ vựng, bài viết, lời nhắn và Lucky Card. Trang và API của chúng trả 404. Dữ liệu và bảng database giữ nguyên, không có migration.
- Phần giao diện dùng chung (icon, nút, ô nhập) chuyển từ My Class sang `src/components/workspace`.
- Bỏ hai cờ `PUBLIC_TESTS_ENABLED`, `PUBLIC_KNOWLEDGE_ENABLED` và `EXPECT_PUBLIC_LEARNING_LOCKS`; `src/proxy.ts` chỉ còn chuyển đường dẫn cho layout.
- Script deploy kiểm tra các trang đã gỡ trả 404. Phần kiểm tra chạy trên cả bản cũ chỉ gồm những đường dẫn hai bản trả lời giống nhau, để rollback tự động vẫn hoạt động.
- Cách lấy lại code: `docs/archive/src-archived.md`.

## Changelog — Tái cấu trúc, đợt 1: dọn nhanh (2026-12-22)

- API bài viết và từ vựng chỉ còn mở cho admin. Trước đó trang đã báo 404 nhưng API vẫn trả dữ liệu.
- Quầy quà FMT 2026 đã xong: trang `/fmt2026` hiện lời kết, API công khai trả 410, kho quà và lịch sử nằm trong Kho lưu trữ.
- **Người dùng** trở lại menu chính của trang quản trị.
- `/khoa-hoc` nói rõ khi chưa có khóa nào đang mở. Trang chủ và Về tôi không còn hứa sẵn khóa học.
- Tài liệu định hướng, bối cảnh, danh mục nội dung và kiến trúc viết lại theo web hiện tại.

Các đợt sau: (2) gỡ các phần đã ngưng, (3) gom chỗ làm việc của giảng viên vào `/admin`, (4) nối lớp, ôn tập và khóa tự học theo từng môn.

---

## Changelog — Quầy quà FMT 2026 (2026-11-13)

- Mỗi lượt mở quà sau khoảng 12–14 giây tính từ lúc nhả nút Lắc. Thầy cô luân phiên đối đáp trong đoạn quay nhanh, sau đó tiếng kim dẫn vào lúc chốt quà.
- Màn kết quả giữ ít nhất 4 giây trước khi cho qua lượt tiếp theo. Chế độ giảm chuyển động hiện kết quả ngay khi máy chủ trả về.

---

## Changelog — My Class question bank (2026-08-16)

- Question bank with type, Bloom, subject/topic/tags, bulk actions, and KU-suggested taxonomy
- Test library with placements; one test can be attached to many courses
- Learner TestRunner supports MCQ multi and fill-in-the-blank character boxes
- Performance views show partial points (`earnedPoints` / `totalPoints`)

---

## Changelog — My Class in-place edit (2026-08-15)

- Admin course list row actions: Sửa (`?edit=1`), Studio, Lưu trữ; unpublished-draft badge
- Learner workspace edit toggle, outline drag-and-drop, inline unit editor, attach pickers
- Authoring data path isolated from public `findPublishedCourse`

---

## Changelog — My Class (2026-08-13)

- Admin Course builder, KU revision editor, question bank, Test builder, cohort roster and performance dashboard
- Public Course/Lesson/KU/Test/Progress learner surfaces with guest vs authenticated rules
- Curriculum JSON and question CSV import with shared preview/commit validators
- Additive integrity migration for revision FK, question status, cohort attempts and membership keys

---

## Changelog — My Space Learning Workspace (2026-08-12)

- `/my-space/tests` two-column Learning Workspace (sticky subject rail; mobile subject sheet)
- Personal progress (guest cookie + Auth.js user) with claim-on-login merge
- `SpaceTest.displayOrder` + admin form field; catalogue sorted by order then title
- Session ownership enforced on create/check/submit; catalog DTO uses `personalProgress`


**Phase 0–3 foundation (in progress toward launch):**
- Tailwind v4 CSS-first: `@plugin "@tailwindcss/typography"`, `@custom-variant dark`, removed unused `tailwind.config.ts`
- No SSR `opacity:0` gate on route entrance; SectionReveal keeps opacity at 1
- LazyMotion: Lucky Card + FlashcardPrism use `m`; ESLint blocks `motion` imports outside `_archived`
- Vocabulary Database no longer calls removed `/api/vocab-stats`
- Root `loading` / `error` / `global-error` / `not-found` (+ admin boundaries) in Vietnamese
- `src/config/site.ts` for SITE_ORIGIN, metadata, siteProfile
- UI primitives: Button, IconButton, FormField, Skeleton, StatePanel, Dialog/Sheet/Toast
- Admin mobile drawer shell; Navbar brand/login/body-lock fixes; `--header-height`
- Lesson editor route `/admin/courses/[id]/lessons/[lessonId]`; publish validation + field errors
- Message unlock: single OTP input with paste/autofill + live region
- Media/Settings hidden from admin nav until real
