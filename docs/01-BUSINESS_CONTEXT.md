# 01 — Business Context

> Duy Khánh: the teaching workspace, learning site and personal page of a university lecturer.
> Purpose and boundaries: [00-PRODUCT_DIRECTION.md](./00-PRODUCT_DIRECTION.md).

**Last reviewed:** 2026-12-22

## 1. Domains

### In use

| Domain | What it does |
| --- | --- |
| Teaching | Courses, classes, attendance, participation, gradebook, groups, class pages |
| Active Recall | Decks per course, Test yourself, Case Study, lecturer letters, Kiểm tra bài cũ |
| Self-paced courses | Reader at `/khoa-hoc`, editor in Learn Studio, progress per account |
| Website | Cover, Về tôi, policies, contact form and its inbox |
| Accounts | Google sign-in, profile, the admin role |

### Archived (Kho lưu trữ)

The finished events UNRELEASED and FMT 2026. `src/config/moduleRegistry.ts` decides what is
active or archived.

### Removed

My Class, My Space tests, vocabulary, posts, private messages and Lucky Card. The owner confirmed
on 2026-12-22 that they are no longer used. The code is gone from `main`; the data stays in the
databases (`docs/archive/src-archived.md`).

## 2. People and access

| Role | How | Can open |
| --- | --- | --- |
| Visitor | No account | `/`, `/ve-toi`, `/khoa-hoc`, `/lop`, class and Active Recall links, policies |
| Student | Google sign-in, role `student` (default) | The above, plus course readers with saved progress and `/tai-khoan` |
| Lecturer (Giáo viên) | Google sign-in, role `lecturer`, given by the admin | The above, plus `/my-space/teaching` for the classes the admin assigned to them |
| Admin | Google sign-in, role `admin` in MongoDB | Everything, including `/admin` and `/my-space/teaching` |

Class pages and Active Recall need no sign-in: whoever has the link can open them. The role
model is `student | lecturer | admin`; legacy `teacher` values are normalized to `student`. The
admin grants roles in `/admin/users`. The person signs in once first so that the account exists; a new
role works the next time they open a page of their area, or within five minutes, without signing out.

### What a lecturer can do

The admin picks **Giáo viên phụ trách** when creating a class or later in its **Thiết lập** tab. That
lecturer then runs the class; other classes, also of the same course, answer 404 to them.
`/admin/users` lists the classes of each lecturer. Taking the role away gives those classes back to
the admin; attendance and marks stay. An archived class is read-only for its lecturer: they still open
every tab and export the gradebook, but only the admin can change it or restore it.

| Task | Admin | Lecturer, own classes |
| --- | --- | --- |
| Create courses, classes and cards; give roles; assign classes; end a course | Yes | No |
| Add, edit or remove students; grading scale; groups | Yes | No |
| Birth date, phone and email of students | Yes | Never sent to their browser |
| Attendance, CP, gifts, Kiểm tra bài cũ | Yes | Yes |
| Learning style, student note, class notes, class page, decks on or off for the class | Yes | Yes |
| Show or hide scores on the class page; export the gradebook | Yes | Yes (no birth dates in the file) |
| Letters, Case Study, Active Recall statistics | Yes | No |

## 3. Core flows

### Teaching a class

```text
Lecturer creates a course and a class in `/my-space/teaching`
  → imports the roster, takes attendance, records participation
  → publishes Active Recall decks for the course
  → sends students the class link `/lop/[slug]`
  → reads the results in `/admin/recall-analytics`
```

### Ending a course

A teaching course ends with **Kết thúc môn** in the course menu on `/my-space/teaching`, and reopens
the same way. Self-paced courses that have ended are listed in `src/config/endedCourses.ts`. Learners
who open one of their links see "Tạm biệt và hẹn gặp lại"; the lecturer's own tools still open them.

### Self-paced course

```text
Admin writes the course in Learn Studio (`/khoa-hoc/[slug]/studio`) and publishes it
  → it appears in `/khoa-hoc`
  → a learner signs in and reads; progress is saved to the account
  → the admin reads `/admin/learn-analytics`
```

### Contact

```text
Visitor submits the message sheet, from the notebook or the site header
  → `/api/inquiries` validates and rate-limits
  → the inquiry is stored in MongoDB
  → optional Resend delivery notifies the configured inbox
  → the admin answers it from `/admin/inquiries`
```

### Sign-in and authorization

```text
`/dang-nhap`
  → Auth.js Google OAuth
  → the server callback reads the role from MongoDB
  → the role is copied into the JWT/session
  → admin and teaching layouts check the session
  → API routes check it again with `withAuth` / `withAdmin`; teaching routes a lecturer may use also check the class
```

`src/proxy.ts` (Next 16's name for middleware) passes the requested path to the layouts. It does
not check roles.

## 4. Domain ownership

| Domain | Storage | Active code |
| --- | --- | --- |
| Auth.js users, profiles, inquiries, streaks | MongoDB | `src/models`, `src/lib/dbConnect.ts`, `src/services` |
| Teaching and Active Recall | PostgreSQL | `src/features/teaching`, `src/features/active-recall` |
| Self-paced courses, progress, study sessions | PostgreSQL | `src/features/learn` |
| Data of the removed modules | PostgreSQL, MongoDB | None; the tables and collections are kept |
| Public page copy | Source files | `src/content` |

PostgreSQL `userId` fields are string references to MongoDB Auth.js user IDs;
the databases do not share foreign keys.

## 5. Sources of truth

- URLs: `src/config/routes.ts`. Public navigation: `src/config/navigation.ts`.
- Active or archived: `src/config/moduleRegistry.ts`.
- `docs/archive` describes retired products; it is not guidance for new work.
