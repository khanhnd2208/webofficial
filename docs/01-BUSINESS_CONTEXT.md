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

### Paused (Kho lưu trữ)

My Class, My Space tests, vocabulary, posts, private messages, Lucky Card, and the finished
events UNRELEASED and FMT 2026. `src/config/moduleRegistry.ts` decides what is active or paused.
On 2026-12-22 the owner confirmed that none of these are used any more.

## 2. People and access

| Role | How | Can open |
| --- | --- | --- |
| Visitor | No account | `/`, `/ve-toi`, `/khoa-hoc`, `/lop`, class and Active Recall links, policies |
| Student | Google sign-in, role `student` (default) | The above, plus course readers with saved progress and `/tai-khoan` |
| Admin | Google sign-in, role `admin` in MongoDB | Everything, including `/admin` and `/my-space/teaching` |

Class pages and Active Recall need no sign-in: whoever has the link can open them. The role
model is `student | admin`; legacy `teacher` values are normalized to `student`. The admin
grants roles in `/admin/users`.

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

`src/config/endedCourses.ts` lists the courses that have ended. Learners who open one of their
links see "Tạm biệt và hẹn gặp lại"; the lecturer's own tools still open them.

### Self-paced course

```text
Admin writes the course in Learn Studio (`/khoa-hoc/[slug]/studio`) and publishes it
  → it appears in `/khoa-hoc`
  → a learner signs in and reads; progress is saved to the account
  → the admin reads `/admin/learn-analytics`
```

### Contact

```text
Visitor submits the form on `/ve-toi`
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
  → API routes check it again with `withAuth` / `withAdmin`
```

`src/proxy.ts` (Next 16's name for middleware) answers 404 for the public pages of paused
modules and passes the requested path to the layouts. It does not check roles.

## 4. Domain ownership

| Domain | Storage | Active code |
| --- | --- | --- |
| Auth.js users, profiles, inquiries, streaks; paused posts and messages | MongoDB | `src/models`, `src/lib/dbConnect.ts`, `src/services` |
| Teaching and Active Recall | PostgreSQL | `src/features/teaching`, `src/features/active-recall` |
| Self-paced courses, progress, study sessions | PostgreSQL | `src/features/learn` |
| Paused My Class, tests, vocabulary | PostgreSQL | `src/features/my-class`, `src/features/myspace-tests`, `src/services/vocabSetService.ts` |
| Public page copy | Source files | `src/content` |

PostgreSQL `userId` fields are string references to MongoDB Auth.js user IDs;
the databases do not share foreign keys.

## 5. Sources of truth

- URLs: `src/config/routes.ts`. Public navigation: `src/config/navigation.ts`.
- Active or paused: `src/config/moduleRegistry.ts`.
- `docs/archive` describes retired products; it is not guidance for new work.
