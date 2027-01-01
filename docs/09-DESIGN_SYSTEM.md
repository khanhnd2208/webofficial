# 09 — Design System

**Status:** active — the only design source of truth. Root `DESIGN.md` only points here.
**Last updated:** 2026-12-23

Everything a visitor or student sees wears the **editorial** look. The teacher's and admin's
work tools keep their own palettes. Accessibility and interaction contracts are shared.
Brand and voice: [05-BRAND_BRIEF.md](./05-BRAND_BRIEF.md). `npm run docs:check` fails a pull
request that changes the stylesheets or primitives below without changing this file
([docs-freshness.md](./docs-freshness.md)).

## Rules for every surface

These hold everywhere, whatever the palette. A surface section below may be stricter, never looser.

1. **Tokens only.** Colours and font families come from the surface's tokens; no raw hex in
   components (`scripts/design-lint.mjs` enforces this in TSX).
2. **One primary action per task region.** Secondary actions step down to quiet or text styles.
3. **Labels are sentence case.** No uppercase, tracked labels on Vietnamese text; diacritics
   collide and wide tracking reads as decoration.
4. **No decorative effects.** No hue-to-hue gradients on surfaces, gradient text, glows,
   coloured shadows, emoji used as icons, or looping animation on things that are not live.
   Skeletons may pulse while content loads. The one exception is the light on the cover
   ([The notebook](#the-notebook)).
5. **Motion names its properties.** Transition `color`, `background-color`, `border-color`,
   `opacity` or `transform`; never `transition: all` and never width, height, top or left.
   Every animation has a `prefers-reduced-motion` fallback.
6. **Visible focus.** Every interactive element has a `:focus-visible` ring; coarse-pointer
   targets are at least 44px.
7. **Real content.** Never invent figures, quotes or logos; placeholders look like real data.
8. **Controls say what they do.** A poetic label may sit beside the control, but its accessible
   name and tooltip say the plain action (for example, the atmosphere toggle names the theme it
   switches to).

## Frozen surfaces

Not in active use. They are kept running but get no redesign; fix only breakage. They may still
break the rules above until someone revives them, and reviving one means bringing it up to this
document first.

| Surface | Routes | Last design work |
| --- | --- | --- |
| Event pages, while an event is open | `/fmt2026`, `/unreleased`, `/unreleasedgift` | 2026-11 |

Once an event has closed, its links show a goodbye on a sheet of the book (`NotFoundPanel`), not the
event's own look.

The public map is one notebook with three spreads: the cover (`/`), **Về tôi** (`/ve-toi`) and
**Học tập** (`/khoa-hoc`). Signed in, the Học tập spread shows the learner's own courses; the full
lists behind it are Khóa học (`/khoa-hoc?xem=tat-ca`) and Lớp học (`/lop`). The sticky `SiteHeader`
(wordmark, persistent **Về tôi** and **Học tập** links, detail trail, desktop `Gửi lời nhắn`, and
account menu) is the only other public navigation; admin workspaces are linked from the account menu.
The cover's doors and the header links come from the same `PRIMARY_NAV_LINKS`. The detail trail starts
after the section the nav already underlines. Over the notebook the
header lies on the oak desk in dark brown ink.

Every public page opens in light, at any hour. The editorial pages keep a toggle to the night
atmosphere, remembered on the device; the notebook, account,
policies and Active Recall have one light and no toggle.
On the night atmosphere, course cover images in `.course-card-media` are dimmed so cream artwork
does not glare against the indigo page. The atmosphere toggle's visible label is the plain mode it
switches to (`Giao diện sáng` / `Giao diện tối`); the poetic names live in its tooltip.

| Surface | Routes | Grammar |
| --- | --- | --- |
| **Notebook** (editorial) | `/`, `/ve-toi`, `/khoa-hoc`, `/dang-nhap` | [The notebook](#the-notebook) |
| **Sheet** (editorial) | `/khoa-hoc?xem=tat-ca`, `/lop`, `/dat-lich`, `/active-recall/**`, policies, account, closed events, errors and 404 | [A sheet of the book](#a-sheet-of-the-book) |
| **Courses** (editorial) | `/khoa-hoc/<slug>` overview and reader (`learn.css`, `.ln`; the notebook's look in `learn-book.css`) | The overview is a sheet. The reader is one long page of the same paper under a wooden bar, with the learner's choice of Sáng, Ngà or Tối |
| **Teaching, student view** (editorial) | `/lop/<slug>` | Teaching components under `data-audience="student"` on a wide sheet: the book's paper, ink, leather brown and serif, 3px corners |
| **Teaching, teacher view** | `/my-space/teaching/**` | Academic paper and teal, Inter, compact classroom tools, dedicated SVG icons |
| **Course studio** | `/khoa-hoc/<slug>/studio` | The studio's own blue editor palette |
| **Admin Studio** | `/admin/**` shell and active admin pages, including the course list (`/admin/learn-courses`) | Light blue-gray canvas, white panels, Inter, task-focused data controls |

Do not force the teacher's tools to look like the editorial pages. Do not soft-card
the public site to look like a product UI.

---

## Teaching surface

Teaching owns its light palette through `data-surface="teaching"`; do not set theme variables on `body` or recolor another destination. The student class page passes `audience="student"` to `SurfaceTheme`, which adds `data-audience="student"`; `tokens.css` then maps the Teaching tokens to the editorial values, and dialogs and popovers repeat the attribute through `useSurfaceAudience()`. The values below describe the teacher's view. It stays light when the surrounding site is dark. The shared `SurfaceTheme` provider carries the destination identity to React portals and native dialogs. Teaching SVG icons are an explicit exception to the Material-only My Class icon rule below.

- Canvas `#F7F8F4`, paper `#FFFFFF`, ink `#19332F`, secondary text `#52645E`.
- Accent `#176B63`, hover `#12564F`, selected fill `#E5F1ED`; status colors convey state with text or symbols.
- Inter; page headings 24–32px, workspace headings 18–24px, body 14–16px, metadata 12px. Numbers use tabular figures.
- Spacing 4/8/12/16/24/32px; shared radius tokens are 8/12/20px. Component-specific shapes remain explicit in Teaching styles. Coarse-pointer targets are at least 44px.
- The contents Teaching tile uses the hand-drawn illustration, with a light teal wash from `--teaching-accent`. My Space keeps `TeachingMark` and those tokens. Task icons come from the typed `TeachingIcon` set. Label meaningful controls; decorative icons remain hidden from assistive technology.
- Active classes precede courses. Courses are a compact list: classes in progress first, courses with no class and no deck collapsed, and status chips that count active courses only. One primary action per task; administrative actions use secondary controls and the management menu. Learner-facing copy says "sinh viên".
- Gradebook toolbar groups tutorial, week, search, result count and saving/error feedback. Sticky identity columns and headers live inside the scrollable table; page overflow is never used to expose columns. The attendance score column is wide enough for "Chuyên cần". Only the current week spells out "Chưa chốt"; a future week without a date is a small add control. A student not checked yet stays blank while the week is open and becomes an absence when it is finalized. A finalized week that was opened again reads "Cần chốt lại".
- `Toast` closes itself after about three seconds, longer for a long message, and keeps its close button. Do not add a timer around it.
- A public class page can pin "Đây là tôi" in localStorage for that browser only. The choice is not sent to the server, and blocked storage leaves the page usable.
- Mobile class headers stay compact, tabs scroll, and management opens a bottom sheet. Full metadata remains available in the eyebrow title and accessible text.
- Teaching styles live in `src/components/teaching/ui/styles/`; experience access and choice styles are separate CSS Modules. Shared studio primitives still provide controls and typography.
- Paper rulings are reserved for empty states. Tables and form surfaces remain flat; shared hover/control transitions use 150/250ms and respect reduced motion.
- Students see Active Recall decks as **Ôn tập**. The tab is hidden when a class has no decks, cases or letters. The deck player and **Test yourself** (class or public) are sheets of the book, one window tall: the card lies on the page, and the boss fight happens on it. The projected classroom Arena keeps its dedicated dark boss room. Its big gold button is always the next step (Vào trận, Bắt!, Xem tổng kết, Kết thúc phiên); everything else on the screen stays quieter.
- The study player labels the current position separately from recall. Its strip shows the whole deck in original order up to 48 cards, then groups by count. Solid green means remembered, striped amber means explicitly marked for practice, and neutral means ungraded. **Cần ôn** starts a focused run. **Học cả bộ** returns to the interrupted card. Use a numbered ribbon on each study card and the two-ink book illustration on short single-language prompts only. On short landscape screens the reading area takes priority over the desk, ribbon and question recap. The summary separates remembered, marked and ungraded cards. Its self-assessment stamp appears only after a card is marked known, with 100% reserved for the complete deck. Marks live in the existing browser progress record and clear together.
- The Arena opens with a boss preview. The campus skyline and book banners frame the boss. The evening light changes with remaining HP, and the last three hits get a text cue. The gold action button rests between turns. Size the crowd from the measured floor. Hold positions on dense floors so names stay apart. On a tight grid use a superscript to distinguish repeated given names and keep the longer roster label in the tooltip. In landscape combine health and controls on one row. Short prompts are centred on wide screens. Longer questions and revealed answers keep a left reading edge.
- Lecturer letters sit behind an envelope button (`RecallLetters`): beside the kicker on `/active-recall/[courseId]`, above the list in a class's **Ôn tập** tab. The button stays neutral; unread letters add a static notification-red dot (`--letter-alert`, the one place a bright red is allowed) on the envelope and the label `n thư mới`, never a pulse. The letter opens as a modal of the book's paper with a sticky bar (who it is for, date, close, a 2px bronze reading-progress line), a serif title with a short bronze rule, a serif body at reading size held to about 36rem, and an italic serif signature that may span lines, then an optional small italic tái bút. A letter can carry a song: a YouTube link plays in the privacy-enhanced embed (visible at the end of the letter, the only third-party frame the CSP allows) from the moment the letter opens, a speaker button in the sticky bar pauses it, and closing the letter stops it. On phones it is a sheet from the bottom. It follows the `.dark` theme. Which letters were opened is kept in localStorage; the first open of each is also reported (once per browser, keyed by the anonymous `recall_visitor` cookie, lecturers not counted), and letters read before counting began are reported on the next visit. Studio's Thư list shows the count under each letter as one quiet tertiary line: `Đã mở: n máy`, how many were read before counting, then the split by class page. When a course has ended (`src/config/endedCourses.ts`), its learner pages become `FarewellPanel`: the "Tạm biệt và hẹn gặp lại" title on a sheet, the envelope below it when there are letters, and a quiet link home.

See [Teaching implementation and verification](./teaching-ui-standardization.md) for the route checklist and acceptance checks.

---

## Editorial surface

Source of truth: [05-BRAND_BRIEF.md](./05-BRAND_BRIEF.md),
`src/app/globals.css` (`.editorial-*`, `.premium-*`), and
`src/app/book-sheet.css` (`.book-*`) and `src/app/personal-book.css` (Night, colophon).

- One Dawn palette on every public and student page, set on `.book-desk` in `book-sheet.css` (the class page repeats it in `tokens.css`): paper `#F1E4C9` (`--canvas`), shade `#EADCBD` (`--paper`), loose paper `#F7EFDD` (`--surface-elevated`), ink `#26231F`, secondary `#574F43`, leather brown `#8A3F1C` (`--bronze` / `--accent`), rule `#CFC09D`, cover cloth `#1F3B2D` (`--cloth`). `globals.css` keeps the older `#F8F4EA` set as the default under them.
- Night atmosphere (`data-cover-atmosphere="night"`), only when the reader picks it on `PublicEditorialShell`; the choice is kept in `localStorage` and never follows the clock: midnight indigo `#0E1925`, elevated slate `#142334` / `#17283B`, cream ink `#F4E8CD`, secondary `#B4BEC8`, antique gold `#E4BA7C`. Clears automatically on unmount so teacher, admin, studio, and My Class surfaces stay light.
- Source Serif 4 for everything printed on paper (`--book-serif`); Inter only in the site header and the teacher's and admin's tools. Labels stay ≥ 13px, in sentence case, without letter-spacing.
- Three public action tiers: a label of the cover's cloth (`.book-button`, `.ln-btn--primary`; one per view), a link underlined in ink (`.book-link`, `.editorial-text-link`, `min-h-11`), and a plain ruled button (`.book-button--plain`, `.ln-btn`). Corners are 3px; no pills.
- Sections as full-width hairline bands; cards rare — `/khoa-hoc?xem=tat-ca` uses a 2-column hairline folio grid (or horizontal feature spread for 1 course) inside the shared 1080px container rather than rounded SaaS cards.
- In plain CSS, use `var(--font-serif-display), 'Source Serif 4', Georgia, serif` for serif titles; `--font-display` exists only inside Tailwind's `@theme`.
- For signed-in visitors, `LearningHubHeader` gives Khóa học and Lớp học the same chapter eyebrow, title, and bronze-underlined tab row.

### A sheet of the book

Every public page outside the notebook is a sheet of the same paper on the same cloth board and oak
desk, and grows with its text (`src/app/book-sheet.css`). `PublicEditorialShell` draws it with the
page foot and the Dawn/Night toggle; `BookSheet` is the plain day-only version.

- **Set it like the notebook**: `.book-kicker`, `.book-title`, `.book-lead`, `.book-heading`, rows with
  dotted leaders (`.book-row`), hairlines. Text sits on the paper; do not put it in white cards.
- **A page that ends a visit keeps the way on**: a 404, an error, a closed event or an ended course
  passes `withHeader` to `BookSheet`, so Về tôi, Học tập and the cover stay one tap away. Study tools
  opened from a shared link (Active Recall, Test yourself, Case Study) have no header.
- **A loose card means a real one**: a flashcard, a case, the question in a boss fight. It is
  `--surface-elevated` with a short shadow.
- **What sticks while the page scrolls wears `.book-leaf`**, the same paper with its grain (and, on a
  phone, its warm edges); a flat colour shows as a lighter strip.
- **Booking (`/dat-lich`) is a sheet with a margin**: the title and one picture on the left, the page's
  one task on the right (`booking.module.css`). Every week with room shows at once
  and weeks without any are left out, so there is nothing to page through. One tap on a tile sets the start; the length is a − / + beside the chosen time, stops where the free time ends and is kept while trying other starts or moving an appointment. A time is said once per step, and a visitor outside Vietnam also sees their own. A waiting request is a three-stop line (sent, waiting, meeting) plus one sentence that the time is not held yet. Say it with a mark or a control before adding a sentence.
- **Fields are ruled lines** (`.book-field`), with the hint and error under them.
- **Dialogs on these pages are paper too**; the colours reach them through `html:has(.book-desk)`.
- The wood, board and grain (`desk.webp`, `board.webp`, `paper-grain.webp`) are drawn by
  `draw_sheet` in `scripts/brand/notebook_cover.py`. The board is a nine-slice `border-image`.
- On a phone the page fills the screen and only the right edge of the book shows.

### The notebook

`/`, `/ve-toi` and `/khoa-hoc` are three spreads of one open notebook: moss-green
cloth boards, sewn leaves and a red ribbon, on a light oak desk
(`src/components/site/IntroLanding.tsx`, `src/components/site/cover/`). On the cover, Khánh's own
drawing is on the right page; the title, the handwritten note and the two doors are on the left.
In portrait or up to 1000px wide the cover stacks into one sheet and a chapter shows one page at a time.
Phones use a shorter sheet and a smaller illustration. On landscape desktops the book leaves room
for the pencil and a continuous oak surface. The fine paper grain, old fold and seam live in
`notebook-materials.css`, the moving corner in `notebook-corner.css` and the type in `notebook-pages.css`.

- **Moving between spreads never leaves the book.** The address changes with `history.pushState`
  (`followInNotebook`) and `useNotebook` turns the paper to it, Back and Forward included.
  Everything a chapter needs is on its pages: no cards, buttons with a fill, or scrolling panels.
- **A chapter is set like a printed book.** One serif face; chapter number and title, drop cap,
  numbered headings, first-line indents, lists as dotted leader rows, page numbers in the foot.
  A page has a fixed height, so text that no longer fits is cut or moved, not shrunk or scrolled.
- **The ink simulates handwriting.** At most two short ink notes and one underline a page, in
  `--pen`. A new line of handwriting is a new drawing: add it to `scripts/brand/notebook_cover.py`.
  The three cover notes also have a pen path in `PenTrace.tsx`. The same ink masks carry their
  final shape at rest, in reduced motion and during a turn.
- **Messages are written on a loose sheet** (`QuickContactPanel`, `Sheet side="letter"`) laid over
  the book or any sheet, on ruled lines.
- **The login page is a spread too** (`NotebookStill`): the same paper and light, with no page to
  turn. Google's button keeps its own colours. An error or browser notice is a ruled box
  (`.notebook-notice`) on the page, not a card.
- **What can be pressed answers in ink and paper.** Under the pointer a door or a leader row is
  underlined by the pen, its arrow moves on, and the outer corner of the page that would turn lifts.
  The drawn figure and its caption (_tôi đây_) both lead to Về tôi. On touch the links look the same at rest.
- **The paper turns by hand.** Clicking the outer edge of a page turns it; dragging it lets the
  visitor lead the sheet, and letting go near where it started lays it back. On touch, pull
  inward from either page margin by at least 80 CSS pixels. Vertical scrolling and pinch zoom
  stay native. On a single sheet, turns visit both leaves before changing chapters.
- **Signed in, Học tập is the learner's own spread.** It greets them by name and lists where they
  left off and their courses with progress (`LearnerShelf`, sent by `/khoa-hoc` or fetched from
  `/api/learn/shelf` when the book was opened elsewhere). It lists four courses at most; the rest
  are one row away.

- **It behaves like the real object.** The only light is low morning sun through a window at the
  upper left; there is no night version. Every shadow follows that light, and a shadow softens as its object lifts away.
  `notebookLight.ts` and `scripts/brand/notebook_cover.py` hold the same angles; change both.
- **The words are real text.** Handwriting is drawn ink over `sr-only` text. Artwork holds no
  copy, so it never needs redrawing for a wording change.
- **A link turns the page.** `paperSheet.ts` simulates the sheet in SI units,
  `paperRenderer.ts` draws it with WebGL2, and `pageTurn.ts` puts it over the page. The outer edges also respond to a mouse or finger. With reduced motion or no graphics card the spread
  changes at once; without JavaScript every link loads its spread.
- **Ambient light.** A gust moves the leaf shadows every 8 to 17 seconds and a cloud
  passes every 34 to 60 seconds; between them nothing animates. Reduced motion stops both.
- The physical numbers (paper weight, stiffness, air) are real-world values. Tune the hand in
  `turningHand.ts` before touching them.

---

## Workspace theme (`.mc`)

`src/app/workspace-theme.css` is the base theme for Teaching (`/my-space/teaching`) and the class
page (`/lop/[slug]`). It was written for My Class, which was removed on 2026-12-22; Teaching
overrides its colours through `data-surface="teaching"`. The tokens are registered for Tailwind in
`src/app/globals.css` `@theme inline`.

| Token | Role |
| --- | --- |
| `--canvas`, `--paper` | Page background, panel fill |
| `--surface-sunken`, `--surface-container*` | Inputs, tracks, hover, selected rows |
| `--ink`, `--ink-secondary`, `--ink-tertiary` | Text ladder |
| `--accent`, `--accent-hover` | Position, progress, links |
| `--mc-rule`, `--mc-rule-strong` | Dividers and section boundaries |
| `--mc-done`, `--mc-vocab`, `--mc-error` and their `-subtle` fills | Done, warning, error |
| `--mc-r-xs/sm/md/lg` | 8 / 8 / 12 / 20 px |
| `--mc-dur-1/2/3`, `--mc-ease-standard`, `--mc-ease-emphasized` | Motion: hover, control, page |

Shared components, usable by every area:

| Component | Use |
| --- | --- |
| `McIcon` (`src/components/workspace/ui/`) | Icons from the shared site icon set |
| `StudioButton` (`src/components/workspace/controls/`) | primary / secondary / danger / quiet |
| `StudioField`, `StudioInput`, `StudioTextarea`, `StudioSelect` | Labelled form controls |

Rules inside `.mc`: colour marks state, never decoration; one solid primary action per task region;
numbers are tabular; no card inside a card, no gradients, no hardcoded hex, and no serif or bronze
editorial tokens. `prefers-reduced-motion` collapses animation. Path rule:
`.cursor/rules/workspace-ui.mdc`.

---

## Admin Studio

Admin is a light-only workspace modeled on Linear, Stripe Dashboard, and Notion. Its CSS Modules
(`src/components/admin/AdminStudio.module.css` and `AdminWorkspace.module.css`) scope tokens to the
shell; it never toggles the document theme.
Native confirmation dialogs remain in the Admin DOM subtree and inherit its tokens, including when
displayed in the browser top layer.

- Canvas `#F4F6FA` (`rgb(244, 246, 250)`), paper `#FFFFFF`, subtle fill `#F8FAFC`, ink `#0F172A`,
  secondary ink `#475569`, muted `#64748B`, accent `#2563EB`, active surface `#EFF6FF`, hairline
  border `#E2E8F0`.
- Inter: page title 20–22/28–30 (`-0.02em`), section title 15/22, body 13.5–14/20, metadata 12/18
  (sentence case, never uppercase long accented Vietnamese). Numbers use tabular figures. Radius
  tiers: 6–7px controls, 10px cards/tables/panels, 12px dialogs/drawers, 999px status pills.
- Desktop-crisp density with automatic touch safety: controls and sidebar rows are `34px` on mouse
  pointers (`30px` compact) and automatically expand to `44px` on `@media (pointer: coarse)`.
- Unified App Frame (desktop ≥ 1024px): collapsible sidebar `244px` / `64px` (persisted via cookie;
  toggled via button, `[` or `⌘B`), sticky `52px` `AdminTopBar` (live breadcrumbs, unread inquiry
  pill, and `⌘K` Quick Jump trigger), and global `AdminCommandPalette` (`⌘K` / `Ctrl+K` with
  Vietnamese diacritic-insensitive search across active and archived admin destinations). Below
  1024px a `56px` mobile bar opens a drawer with focus trapping, Escape, and focus restoration.
- Centered page measure `1240px` (`1400px` for wide/analytics views). Gutters 16px mobile, 24px
  tablet, 32px desktop.
- One primary action per task region. Hairline 1px borders and subtle micro-shadows replace heavy
  elevation. Status badges combine subtle tinted fills, matching borders, and optional 6px dots.
  Destructive actions use `useAdminConfirm` / `AdminConfirmDialog`, never `window.confirm`.
- `AdminIcon` owns the admin icon map on top of the shared `Icon` renderer (`17px` nav, `14–15px`
  actions, `22px` empty state badge). Collapsed sidebar items compute viewport-anchored tooltips
  that stay aligned while scrolling.
- Shared v2 primitives: `AdminPageHeader`, `AdminPrimitives` (`AdminButton`, `AdminLink`,
  `AdminBadge`, `AdminStat`, `AdminKpiStrip`, `AdminCard`, `AdminPagination`), `AdminDrawer`
  (unified Notion-style Side Peek also powering `AnalyticsDetailDrawer`), `AdminFilterBar`, `AdminEmptyState`, `AdminErrorState`, and
  loading skeletons.
- The booking calendar (`/admin/lich-hen`) uses four marks: hatched private busy time above green availability, free time is a green fill, a waiting
  request a dashed amber outline, an agreed appointment solid blue. A mouse draws, moves and stretches
  free time; touch and keyboard reach the same form by tapping or through **Thêm giờ**. Phones
  show one day, with dots on the days that hold something. The week summary shows bookable ranges after lead time, busy blocks and approvals. A separate window list keeps covered times editable. The drawer switches between free and busy for new spans, preserves duration when moving the start and previews the last recurrence. Removing future occurrences requires confirmation. The detail drawer lets the owner confirm
  the meeting format and place alongside a new time. The expandable web inbox also appears on the booking sheet and in the account menu. Link and address drafts stay separate. An empty place field offers the last link used, or the place the guest suggested, for one tap.
- Overview is a work queue: requests waiting for approval, new inquiries, active classes, learning pulse, and a failed-notification
  alert when one exists. Inbox status filters are counted links in the URL; search and topic submit
  together. A page past the end clamps back. Below 768px inbox rows become stacked cards.
- Inquiry detail leads with reply and copy, one-step mark reviewing, suggested statuses, shared
  leave guard for unsaved notes, and adjacent navigation inside the same filters.
- Archived modules keep their archive status and banner (`ArchiveBanner`) inside the Admin shell.
  Teaching (`/my-space/teaching`) and Course Studio (`/khoa-hoc/[slug]/studio`) remain separate
  dedicated workspaces.
- Shared hover/control feedback uses 150/250ms. Reduced motion disables animation.


## Public UI polish

Public editorial typography opts into named Tailwind utilities: text-caption (12px), text-label (13px), text-control (15px), text-body (17px), text-lead (20px), text-title (24px), text-heading (32px), and text-display (48px), each with a line-height token. Tailwind’s built-in sizes remain unchanged. My Class and Admin keep their existing text density.

Shared interface timings are 150ms hover, 250ms control, and 400ms public page movement. Incoming motion uses --ui-ease; outgoing easing preserves acceleration. Internal workspaces render without a pathname-keyed transition so persistent layouts keep their state. Teaching keeps the palette, visual mark, portals, tables, and workspaces introduced in PR #21.

Interface controls use the shared Icon renderer, with compatibility adapters for existing areas. New editorial raster artwork follows public/brand/prompts.json. Shared radius tiers are 8, 12, and 20px; focus rings and graphic geometry retain their distinct roles.
