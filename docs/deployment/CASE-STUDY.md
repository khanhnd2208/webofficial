# Active Recall: Case Study

Students solve short cases from a course's lectures: read the case, answer the questions on
their own, then check with concept hints or the model answers. Shipped in PR #181 (2026-12-02).

## Turn it on or off

Each course has its own switch. It is **off** by default.

1. Open **Lớp & môn học**: the account menu (top right), the Admin overview, or the Admin
   sidebar group **Giảng dạy**. The address is `/my-space/teaching`.
2. Open the course card.
3. In the course's tab bar, choose **Case Study** (between **Active Recall** and
   **Thống kê Active Recall**). The page is
   `/my-space/teaching/courses/<courseId>/case-study`.
4. Flip **Hiện Case Study cho sinh viên**.

When the switch is on and the course has at least one shown case, students see a **Case Study**
entry under the last lesson on the course's Active Recall page and on every class page of that
course. With the switch off, or with no shown case, the entry is hidden. **Xem như sinh viên**
next to the switch opens the student view.

## Add and manage cases

- **Nhập case**: paste one or many cases, press **Kiểm tra** to preview, then **Lưu**. A case
  with the same lesson and number as an existing one replaces its content and keeps its status;
  a new case is shown at once.
- Each case in the list has **Sửa nội dung**, **Ẩn với sinh viên** / **Hiện cho sinh viên**
  and **Xóa vĩnh viễn**. Hidden cases stay in the list as **Đang ẩn**.
- The teacher note is visible only on this admin page, never to students.

Import format (parser: `src/features/active-recall/caseStudy/parser.ts`):

```text
#LESSON 1 | Lesson title
#CASE 1 | Case title
[INTRO]Optional saying — its translation, on the intro card[/INTRO]
[CONTEXT]The case text[/CONTEXT]
[TEACHER_NOTE]Lecturer only[/TEACHER_NOTE]
[QUESTION a]Question[/QUESTION]
[HINT]
- [x] Concept the case uses
- [ ] Distractor concept
[/HINT]
[ANSWER a]Model answer; [T]theory[/T] is highlighted[/ANSWER]
[MISTAKE a]Common mistake[/MISTAKE]
#END CASE
```

At most 300 cases per import. Case numbers must be unique within a lesson.

## What students see

- `/lop/<class>/case-study` or `/active-recall/<courseId>/case-study`: the case picker.
- The student screens are in English. **Draw a random case** picks a case.
- The case opens on an intro card with only the title and the intro. An intro written as
  `saying — translation` shows the saying on its own line and the translation below it.
  **Open the case** shows the context and questions. Students then choose **Use answer hints**
  (tick the concepts, **Submit**, then see the answers) or **Go straight to the answers**.
  **Done** returns to the picker.
- No history of finished cases is stored.

## Code

- Data: `RecallCaseStudy` model and `TeachingCourse.caseStudyEnabled` in `prisma/schema.prisma`
  (migrations `20261202120000_recall_case_study` and `20261202140000_recall_case_study_intro`).
- Service: `src/features/active-recall/caseStudy/service.ts`.
- Admin API, admin session required: `/api/admin/teaching/courses/[courseId]/case-study` (board
  and switch), `…/case-study/import` (preview and save), `…/case-study/[caseId]` (edit, show or
  hide, delete).
- Admin UI: `src/components/teaching/admin/TeachingCaseStudyWorkspace.tsx`.
- Student UI: `src/components/active-recall/case-study/`.
