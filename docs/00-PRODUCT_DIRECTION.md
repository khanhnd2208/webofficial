# Product direction

**Last reviewed:** 2026-12-22

## What the site is for

**toiladuykhanh.com** is the working home of a university lecturer. It does three jobs, in this
order of use:

1. **Teaching.** Khánh runs classes, attendance, grades and Active Recall from it.
2. **Learning.** Students open their class page, revise, and take self-paced courses.
3. **Introduction.** A visitor learns who Khánh is and can send a message.

## Who uses what

| Person | Needs | Where |
| --- | --- | --- |
| Visitor | Know who Khánh is, start a conversation | `/`, `/ve-toi` |
| Student | Class page, revision, self-paced courses | `/lop/…`, `/active-recall/…`, `/khoa-hoc/…` |
| Khánh (admin) | Teach, write courses, read statistics and messages | `/my-space/teaching`, `/khoa-hoc?xem=quan-ly`, `/admin` |

## Public structure

1. **Trang chủ** (`/`): the cover, with two doors.
2. **Về tôi** (`/ve-toi`): introduction, collaboration, contact channels and the message form.
3. **Học tập**: two tabs, **Khóa học** (`/khoa-hoc`) and **Lớp học** (`/lop`).

Everything else is reached by a link from the lecturer, from the account menu, or is an old
address that redirects. Full list: [01-ROUTE_MAP.md](./01-ROUTE_MAP.md).

## Boundaries

- Links already given to students (`/lop`, `/active-recall`, `/khoa-hoc` and
  `/my-space/courses`) never break.
- Admin, messages, learner data and paused modules stay out of the public navigation, the
  sitemap and the footer.
- A paused module is closed on both sides: its public pages and its APIs. Only an admin can
  still open it, from **Kho lưu trữ**.
- Retired code lives in git history (`docs/archive/src-archived.md`).

## Principles

- Publish only claims and outcomes that can be verified.
- Never promise content that is not there. When no course is open, the page says so.
- Understand the problem before proposing a tool.
- Use research without making the language needlessly academic.
- Keep the public pages quiet, responsive and editorial, in the light and the night atmosphere.
