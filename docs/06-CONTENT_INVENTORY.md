# Content inventory

**Last reviewed:** 2026-12-22

What a person can read on the site today, and where the words live.

## Public pages

| Surface | Content now | Source |
| --- | --- | --- |
| Cover `/` | Title, dictionary example, handwritten note, two doors with a hint each | `src/content/publicMarketing.ts` (`introPage`) |
| Về tôi `/ve-toi` | Introduction, three kinds of collaboration, contact channels, message sheet | `src/content/about.ts`, `src/content/publicMarketing.ts` |
| Học tập `/khoa-hoc` | Classes opened on this device, published courses that have not ended (ITM and HRM ended in 2026-12), a short note on how to study | `src/content/publicMarketing.ts` (`learningPage`), PostgreSQL (`LearnCourse`), `src/config/endedCourses.ts` |
| Đăng nhập `/dang-nhap` | Google sign-in, what is open without an account and what signing in adds | `src/content/publicMarketing.ts` (`loginPage`) |
| Lớp học `/lop` (signed in) | Classes opened on this device | The visitor's browser |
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

The results of UNRELEASED and FMT 2026; only an admin can open them.

Posts, vocabulary sets, My Class lessons, My Space tests and private messages are still in the
databases, but the site has no screen that shows them since 2026-12-22. Removed code is listed in
`docs/archive/src-archived.md`.

These source files only serve unused components: `src/content/treasure.ts` and
`src/content/publicProof.ts`.

## Waiting on the owner

1. Real portrait, classroom or workshop photos to replace the illustrations
   ([08-PROOF_COLLECTION_TEMPLATE.md](./08-PROOF_COLLECTION_TEMPLATE.md)).
2. Approved testimonials; until then the site shows none.
3. Legal review of the public policies.
