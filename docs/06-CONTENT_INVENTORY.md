# Content inventory

**Last reviewed:** 2026-12-22

What a person can read on the site today, and where the words live.

## Public pages

| Surface | Content now | Source |
| --- | --- | --- |
| Cover `/` | Title, orientation line, two doors | `src/content/publicMarketing.ts` (`introPage`) |
| Về tôi `/ve-toi` | Introduction, three kinds of collaboration, contact channels, message form | `src/content/about.ts`, `src/content/publicMarketing.ts` |
| Khóa học `/khoa-hoc` | Published courses that have not ended. ITM and HRM ended in 2026-12, so the page says no course is open | PostgreSQL (`LearnCourse`), `src/config/endedCourses.ts` |
| Lớp học `/lop` | Classes opened on this device | The visitor's browser |
| Policies `/chinh-sach/[slug]` | Privacy, terms, cancellation, AI | `src/content/policies.ts` |
| Social preview | Cover image | `src/app/opengraph-image.tsx` |
| Sitemap, robots | `/`, `/khoa-hoc`, `/ve-toi` are listed | `src/app/sitemap.ts`, `src/app/robots.ts` |

## Learning content

| Content | Where it is edited | Copy in the repo |
| --- | --- | --- |
| Self-paced lectures | Learn Studio | `content/learn/itm`, `content/learn/hrm` (seed files; production is newer) |
| Active Recall decks | `/my-space/teaching/courses/[courseId]`, tab Active Recall | `content/active-recall` |
| Case Studies, letters | The same course page | None |

## Kept in the archive

Posts, vocabulary sets, My Class lessons, My Space tests, private messages, and the results of
UNRELEASED and FMT 2026. Only an admin can open them. Code that was already removed is listed in
`docs/archive/src-archived.md`.

These source files only serve paused or unused components: `src/content/journal.ts`,
`src/content/notes.ts`, `src/content/treasure.ts` and `src/content/publicProof.ts`.

## Waiting on the owner

1. Real portrait, classroom or workshop photos to replace the illustrations
   ([08-PROOF_COLLECTION_TEMPLATE.md](./08-PROOF_COLLECTION_TEMPLATE.md)).
2. Approved testimonials; until then the site shows none.
3. Legal review of the public policies.
