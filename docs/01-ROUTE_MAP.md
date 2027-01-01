# Route map — Duy Khánh

Sources of truth: `src/config/routes.ts` (paths, `PUBLIC_REDIRECTS`, `LEARN_COURSE_ALIASES`),
`next.config.ts` (other redirects), `src/config/navigation.ts` and `src/config/moduleRegistry.ts`
(menus). Checked against `src/app` on 2027-01-01.

## Public pages

| Path | Purpose |
|------|---------|
| `/` | Main entry: the notebook, open at its cover, with the two doors **Về tôi** and **Học tập** |
| `/ve-toi` | The notebook open at **Về tôi**: about and contact. `?type=<topic>` and `#contact-form` open the message sheet. `/lien-he`, `/gioi-thieu`, `/du-an`, `/dich-vu` and the other retired portfolio pages redirect here |
| `/dat-lich` | Đặt lịch: pick free half-hours in the next four weeks, sign in with Google, send a request. It is only held once Khánh approves it. Someone with a request or appointment ahead sees that instead. `?gio=2027-01-13T09:00&dai=2` brings a chosen time (Vietnam time, count of half-hours) back from signing in |
| `/dat-lich/cua-toi` | Lịch hẹn của bạn: the current one, to move or cancel, past ones and web alerts from `/api/booking/notifications`. Needs an account |
| `/chinh-sach/[slug]` | Required policies |
| `/khoa-hoc` | Signed out: the notebook open at **Học tập** (classes opened on this device, open courses, how to study). Signed in, the same spread lists the learner's own courses with progress; `?xem=tat-ca` is the full list with covers and search |
| `/khoa-hoc/[slug]` | Course reader (served by `/my-space/courses/[slug]`, which also works). A course listed in `src/config/endedCourses.ts` (now `itm`, `hrm`) shows only "Tạm biệt và hẹn gặp lại" and leaves the `/khoa-hoc` lists; Studio still opens it |
| `/my-space/active-recall`, `/my-space/active-recall/[slug]` | Active Recall decks outside any course |
| `/fmt2026`, `/unreleased`, `/unreleasedgift` | Finished events: a closing note, and their public APIs answer 410 |

`/my-space` itself has no page; it redirects to `/`, and only its sub-paths exist.

## Teaching: student side

Students open a class link from the lecturer. No sign-in is needed.

| Path | Purpose |
|------|---------|
| `/lop` | Signed in: class pages opened on this device (admins also see active classes). Signed out it redirects to `/khoa-hoc`, which lists the same classes |
| `/lop/[slug]` | Class page: Active Recall decks, with the Case Study entry under the last lesson and the lecturer's letters behind the envelope |
| `/lop/[slug]/active-recall/[deckSlug]` | Study one deck |
| `/lop/[slug]/test-yourself` | Tự kiểm tra (boss game) over the class decks |
| `/lop/[slug]/case-study`, `/lop/[slug]/case-study/[caseId]` | Case Study: random picker and one case |
| `/lop/[slug]/diem-danh` | Attendance check-in |
| `/active-recall/[courseId]/…` | The same Active Recall, test-yourself and case-study pages for a whole course, without a class |

## Teaching: lecturer side (admin, and lecturers for their own classes)

The menu label is **Lớp & môn học** (account menu, the Admin overview, and the Admin sidebar
group **Giảng dạy**). The pages keep the `/my-space/teaching` prefix.

| Path | Purpose |
|------|---------|
| `/my-space/teaching` | Lớp và môn học: courses and active classes. A lecturer sees only the classes assigned to them; pages marked *admin* answer 404 to a lecturer |
| `/my-space/teaching/new`, `/my-space/teaching/import` | *Admin*: create or import a class; a new class can name its **Giáo viên phụ trách** at once |
| `/my-space/teaching/[classId]` | One class: attendance, students, sharing (page and scores on or off), setup (`?tab=`; admin only, holds **Giáo viên phụ trách**) |
| `/my-space/teaching/courses/[courseId]` | One course, tabs **Lớp theo kỳ** and **Active Recall** (`?tab=classes`, `?tab=recall`). The Active Recall tab holds **Hẹn giờ đóng ôn tập**: a close time and a reopen time (Vietnam time, either may be empty) during which every learner page of the course's Active Recall, Test yourself, Case Study and letters, on the course link and every class link, shows "Ôn tập đang tạm đóng" instead. API: `/api/admin/teaching/courses/[courseId]/recall-closure`. The Active Recall tab is for the admin. When the admin ends a course (**Kết thúc môn** in the course menu, `TeachingCourse.endedAt`): the class page `/lop/[slug]` and every Active Recall, Test yourself and Case Study link show only "Tạm biệt và hẹn gặp lại", with the lecturer letters still readable on the class page and `/active-recall/[courseId]` |
| `/my-space/teaching/courses/[courseId]/recall/new`, `…/recall/[deckId]` | *Admin*: create or edit a deck |
| `/my-space/teaching/courses/[courseId]/case-study` | *Admin*: Case Study: on/off switch, import, show/hide cases. See `docs/deployment/CASE-STUDY.md` |
| `/my-space/teaching/courses/[courseId]/letters` | *Admin*: Thư: write letters to the whole course or chosen classes; learners open them from the envelope on Active Recall. Each letter shows how many browsers opened it, split by class page. API: `/api/admin/teaching/courses/[courseId]/letters`; learners' browsers report first opens to `/api/active-recall/letters/opened` |
| `/my-space/teaching/courses/[courseId]/arena`, `/my-space/teaching/[classId]/arena` | Kiểm tra bài cũ. The setup is one panel: **Trận đấu** holds the classes, the call rule and the lessons; **Người chơi**, **Nhân vật** and **Boss** are optional. A class without attendance can still play ("Cho cả lớp vào trận"). The lecturer catches a random student or names one ("Gọi chỉ định"), and grades with one row of buttons. By default it calls Teach you a lesson (TYAL) students and those who have not chosen; Prince / Princess treatment students are called only when the lecturer changes the rule, which resets the next day. A student picks a style once on the class page; the lecturer changes it in the class's **Sinh viên** tab. A lecturer plays with, and reads the history of, their own classes only |
| `/my-space/teaching/recall-analytics` | Active Recall statistics. See `docs/deployment/ACTIVE-RECALL-ANALYTICS.md` |

Old addresses `/admin/teaching/*` and `/admin/tools/active-recall/*` redirect into
`/my-space/teaching`.

## Other signed-in and admin pages

| Path | Purpose |
|------|---------|
| `/dang-nhap` | Sign in (Google), set as a page of the notebook. `?from=` is where to go next; **Quay lại** leads to the nearest page a guest can read |
| `/tai-khoan` | Account |
| `/admin/learn-courses` | Every self-paced course: create one, open Studio, see its status. The old `/khoa-hoc?xem=quan-ly` leads an admin here |
| `/khoa-hoc/[slug]/studio` | Learn Studio, the course editor (served by `/my-space/courses/[slug]/studio`, which also works) |
| `/admin/lich-hen` | Lịch hẹn: draw free time, block one or more weeks via `/api/admin/booking/busy`, approve or decline requests, set the link or address, pause booking. Only the admin account that turned booking on can use it. APIs: `/api/admin/booking/**`; the guest's are `/api/booking/**` |
| `/admin/*` | Administration; the sidebar lists active modules from `src/config/moduleRegistry.ts` (inbox, bookings, users, teaching, courses, statistics), finished events under `/admin/archive` |
| `/api/*` | Backend APIs |

These pages do not render the public navigation or footer, and most are disallowed in
`src/app/robots.ts`.

## Removed modules

My Class (`/my-space/my-class`), My Space tests (`/my-space/tests`), vocabulary (`/vocabulary`),
posts (`/ghi-chep`), messages (`/messages`, `/m/[slug]`) and Lucky Card were removed on
2026-12-22. Their pages, admin screens and APIs answer 404; their data is still in the databases.
See `docs/archive/src-archived.md`.

`/progress` redirects to `/khoa-hoc`.

## Retired routes

| From | Destination |
|------|-------------|
| `/lien-he`, `/gioi-thieu`, `/trai-nghiem/*`, `/du-an/*`, `/dich-vu`, `/dong-hanh/*`, `/giang-day`, `/case-study/*`, `/goc-cua-khanh/*` | `/ve-toi` |
| `/muc-luc` (the former contents page, retired 2026-12), `/bai-viet/*`, `/phat-trien-ban-than/*`, `/archive`, `/hoc`, `/hoc/chuong-trinh`, `/blog/*` | `/` |
| `/hoc/khoa-hoc/*`, `/tai-khoan/hoc`, `/kham-pha-khoa-hoc`, `/dashboard`, `/my-space/courses`, `/admin/courses/*`, `/admin/enrollments` | `/khoa-hoc` |
| `/login`, `/profile` | `/dang-nhap`, `/tai-khoan` |

The retired portfolio `/case-study` pages are unrelated to the Teaching Case Study feature,
which lives under `/lop/[slug]/case-study` and `/active-recall/[courseId]/case-study`.

Standalone archived product modules (not mounted as live routes):

| Module | Former archive path (git history) |
|--------|----------------|
| Personality Test (research 2026) | `src/_archived/features/personality-test-research-2026` |
| K'sTrip party games (spy, night-market, mafia) | `src/_archived/features/kstrip-2026` |

See `docs/archive/src-archived.md` for the archive taxonomy and restore steps.
