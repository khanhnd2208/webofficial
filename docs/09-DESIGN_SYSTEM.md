# 09 — Design System

**Status:** active — the only design source of truth. Root `DESIGN.md` only points here.
**Last updated:** 2026-12-04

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
   collide and wide tracking reads as decoration. The one exception is the My Class outline
   section level, described below.
4. **No decorative effects.** No hue-to-hue gradients on surfaces, gradient text, glows,
   coloured shadows, emoji used as icons, or looping animation on things that are not live.
   Skeletons may pulse while content loads.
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
| Vocabulary | `/vocabulary/**`, `src/components/vocab` | 2026-10 |
| Messages and Lucky Card | `/messages`, `/m/[slug]`, `/admin/tools/messages`, `/admin/tools/lucky-card` | archived in `moduleRegistry` |
| Event pages | `/fmt2026`, `/unreleased`, `/unreleasedgift` | 2026-11 |
| Ghi chép | `/ghi-chep` | 2026-09 |

The public map is the cover (`/`) with two doors: **Về tôi** (`/ve-toi`) and
**Học tập**, whose tabs are Khóa học (`/khoa-hoc`) and Lớp học (`/lop`). The sticky `SiteHeader`
(wordmark, persistent **Về tôi** and **Học tập** links, detail trail, desktop `Gửi lời nhắn`, and
account menu) is the only other public navigation; admin workspaces are linked from the account menu.
The cover's doors and the header links come from the same `PRIMARY_NAV_LINKS`.

On the night atmosphere, course cover images in `.course-card-media` are dimmed so cream artwork
does not glare against the indigo page. The atmosphere toggle's visible label is the plain mode it
switches to (`Giao diện sáng` / `Giao diện tối`); the poetic names live in its tooltip.

| Surface | Routes | Grammar |
| --- | --- | --- |
| **Editorial** | `/`, `/ve-toi`, `/khoa-hoc`, `/lop`, `/active-recall/**`, policies, account | Warm paper, ink, bronze, serif display, hairline bands, rare cards |
| **Courses** (editorial) | `/khoa-hoc/<slug>` overview and reader (`learn.css`, `.ln`) | Editorial tokens plus `--ln-*` reading tokens; ink primary button; serif page and lesson titles |
| **Teaching, student view** (editorial) | `/lop/<slug>` | Teaching components under `data-audience="student"`: editorial paper, ink and bronze, serif class name; attendance status colours unchanged |
| **Teaching, teacher view** | `/my-space/teaching/**` | Academic paper and teal, Inter, compact classroom tools, dedicated SVG icons |
| **Course studio** | `/khoa-hoc/<slug>/studio` | The studio's own blue editor palette |
| **Admin Studio** | `/admin/**` shell and active admin pages | Light blue-gray canvas, white panels, Inter, task-focused data controls |
| **My Class Product UI** | `/my-space/my-class/**`, `/admin/my-class/**` | Material 3 Indigo surfaces, Inter throughout, efficient learning and studio work |

Do not force My Class or the teacher's tools to look like the editorial pages. Do not soft-card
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
- Gradebook toolbar groups tutorial, week, search, result count and saving/error feedback. Sticky identity columns and headers live inside the scrollable table; page overflow is never used to expose columns. The attendance score column is wide enough for "Chuyên cần". Only the current week spells out "Chưa chốt"; a future week without a date is a small add control.
- A public class page can pin "Đây là tôi" in localStorage for that browser only. The choice is not sent to the server, and blocked storage leaves the page usable.
- Mobile class headers stay compact, tabs scroll, and management opens a bottom sheet. Full metadata remains available in the eyebrow title and accessible text.
- Teaching styles live in `src/components/teaching/ui/styles/`; experience access and choice styles are separate CSS Modules. Shared studio primitives still provide controls and typography.
- Paper rulings are reserved for empty states. Tables and form surfaces remain flat; shared hover/control transitions use 150/250ms and respect reduced motion.
- Students see Active Recall decks as **Ôn tập**. The tab is hidden when a class has no decks, cases or letters. The deck player and **Test yourself** (class or public) use the site’s editorial tokens and follow the `.dark` theme. The projected classroom Arena keeps its dedicated dark boss room.
- Lecturer letters sit behind an envelope pill (`RecallLetters`): beside the kicker on `/active-recall/[courseId]`, above the list in a class's **Ôn tập** tab. The pill stays neutral; unread letters add a static notification-red dot (`--letter-alert`, the one place a bright red is allowed) on the envelope and the label `n thư mới`, never a pulse. The letter opens as a modal with a sticky bar (who it is for, date, close, a 2px bronze reading-progress line), a serif title with a short bronze rule, a serif body at reading size held to about 36rem, and an italic serif signature that may span lines, then an optional small italic tái bút. A letter can carry a song: a YouTube link plays in the privacy-enhanced embed (visible at the end of the letter, the only third-party frame the CSP allows) from the moment the letter opens, a speaker button in the sticky bar pauses it, and closing the letter stops it. On phones it is a sheet from the bottom. It follows the `.dark` theme. Which letters were opened is kept in localStorage; the first open of each is also reported (once per browser, keyed by the anonymous `recall_visitor` cookie, lecturers not counted), and letters read before counting began are reported on the next visit. Studio's Thư list shows the count under each letter as one quiet tertiary line: `Đã mở: n máy`, how many were read before counting, then the split by class page. When a course has ended (`src/config/endedCourses.ts`), its learner pages become `FarewellPanel`: the centred "Tạm biệt và hẹn gặp lại" title in the 404 panel's type, the envelope pill below it when there are letters, and a quiet link home.

See [Teaching implementation and verification](./teaching-ui-standardization.md) for the route checklist and acceptance checks.

---

## Editorial surface

Source of truth: [05-BRAND_BRIEF.md](./05-BRAND_BRIEF.md),
`src/app/globals.css` (`.editorial-*`, `.premium-*`), and
`src/app/personal-book.css` (`.editorial-surface`, `.editorial-colophon`).

- Unified Dawn palette across every public/student page (`/`, `/ve-toi`, `/khoa-hoc`, `/khoa-hoc/[slug]`, `/lop`, `/lop/[slug]`): warm rag paper `#F8F4EA` (`--canvas`), soft paper `#F2ECE0` (`--paper`), elevated sheet `#FFFCF7`, forest-charcoal ink `#24362E` (`--ink`), secondary `#595650`, bronze accent `#8A5634` (`--bronze` / `--accent`), warm hairline `#DFD6C6`.
- Unified Night atmosphere (`data-cover-atmosphere="night"`, synced via `sessionStorage` and `PublicEditorialShell`): midnight indigo `#0E1925`, elevated slate `#142334` / `#17283B`, cream ink `#F4E8CD`, secondary `#B4BEC8`, antique gold `#E4BA7C`. Clears automatically on unmount so teacher, admin, studio, and My Class surfaces stay light.
- Source Serif 4 display + Inter body; secondary UI labels stay ≥ 13px (`--type-footnote`) without full uppercase on long accented Vietnamese strings.
- Three public action tiers: primary solid ink button (`.editorial-button.editorial-button-dark`, `8px` radius, bronze hover), editorial text link (`.editorial-text-link`, upright sans medium with hairline underline turning bronze on hover + `→`, `min-h-11`), and quiet hairline secondary button (`.editorial-button-quiet` / `.ln-btn`).
- Sections as full-width hairline bands; cards rare — `/khoa-hoc` uses a 2-column hairline folio grid (or horizontal feature spread for 1 course) inside the shared 1080px container rather than rounded SaaS cards.
- In plain CSS, use `var(--font-serif-display), 'Source Serif 4', Georgia, serif` for serif titles; `--font-display` exists only inside Tailwind's `@theme`.
- `LearningHubHeader` gives Khóa học and Lớp học the same chapter eyebrow, title, and bronze-underlined tab row.

---

## My Class Product UI — eight rules

1. **A surface represents one independent object or task.** Cards are appropriate
   for courses, dashboards and editors; card-in-card decoration is not.
2. **One focal action per task region.** Solid ink is reserved for the next
   meaningful action (hover → inverse surface); secondary controls step down.
   Indigo is for active position, progress fill, TEST badges, and links.
3. **Emphasis is typographic first** — size, then weight, then ink contrast.
   Never a pastel wash where a weight change works.
4. **Radius is systematic:** 4px inline, 8px controls, 12px panels, 16px overlays.
   `rounded-full` is reserved for icon buttons and progress tracks.
5. **Color is state, never decoration.** Accent indigo = "you are here" + progress.
   Green = done, amber = vocab — as _text/rule/subtle fill_, not as decoration.
   No gradients, no tinted placeholder thumbnails.
6. **Three density tiers:** `nav` (40px outline rows, 44px on coarse pointers), `data` (40px tabular rows),
   `read` (800px / Inter 18/30).
7. **Elevation is restrained** — interactive cards may gain a hairline shadow on
   hover; sticky bars, dialogs, sheets and popovers may use stronger elevation.
8. **Numbers are tabular Inter** — lesson indices, percents, scores (`07/24`).

Active unit row = 2px indigo left bar + `surface-container-highest` + primary text.

---

## Four levels, four registers

Every content level owns one visual register. Never reuse the same size/case/weight
for two different levels.

| Level                   | Where                      | Register                                                                                                                                                                                                                                             |
| ----------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Khóa học**            | Top bar (64px)             | Inter semibold 20/28 + 4px meter (`w-48`) + `completed/total`                                                                                                                                                                                        |
| **Bài (lesson)**        | Outline + reader eyebrow   | Expand icon + `01 Title` (14/20/700) + counter `1/22`. Open lesson has `bg-surface-container`. Hairline between lessons                                                                                                                              |
| **Phần (section)**      | Outline + reader eyebrow   | `1.1 TITLE` uppercase tracked (12/16/600). Uppercase is exclusive to this level in the outline. Check when complete                                                                                                                                  |
| **Nội dung (unit)**     | Outline leaf + reader `h1` | 14/20 regular on a container guide rail; active = highest container + 2px primary bar; only outline rows that navigate                                                                                                                               |
| **In-content headings** | `.mc-prose`                | Inter throughout. h2 24/32/600 with a chapter hairline on subsequent h2s; h3 20/28/600; h4 small uppercase. Circular ul markers, decimal ol. Callout `blockquote` is a left-ruled surface-container-low box. `strong` is 600 so it never outranks h3 |

Reader header ladder (above the unit body):

1. `BÀI 01 • {lesson title}` — label-sm uppercase eyebrow
2. `{section title} • 01/04` — same register, counter scoped to the **section**
3. Unit title — `.mc-title` (headline-xl, 40/48/700, −0.02em)
4. Unit summary — `.mc-dek` (Inter 18/30, secondary ink)
5. Reading-level switcher, hint, then a hairline before prose

Layout metrics: sidebar 320px (360px in edit mode), reader max 800px, right rail 256px, top bar 64px,
gutter 24px, desktop margin 40px / mobile 16px.

Icons: Material Symbols Outlined via `McIcon`. Do not add inline SVG icons.

---

## Navigation contract

1. **Free expand/collapse.** Users may open or close any lesson/section at any
   time, including while authoring (`?edit=1`). Edit mode no longer force-opens
   the whole tree. Carets stay interactive; "Thu gọn tất cả" / "Mở tất cả" is in
   the outline header.
2. **Navigation still reveals.** Changing the active unit calls `ensureOpen` so
   ancestors expand once and the active row can scroll into view; the user may
   collapse them again immediately after.
3. **Lesson selector lands on first unit.** Top-bar lesson jump always opens the
   first knowledge unit of that lesson — never "first unfinished".
4. **Section numbers are hierarchical.** Outline sections show `1.1`, `1.2`, …
   (`{lessonIndex}.{sectionIndex}`) next to the uppercase section title.
5. **Right rail is practical chrome only.** Estimated time + section tests — not an
   in-content heading list (template headings like "Điểm chính" added noise).
6. **Outline grid.** Lesson rows sit at the sidebar edge. Nested sections live
   inside `.mc-outline-lesson-body`; units sit on `.mc-outline-unit-rail`. Filter
   is an icon that expands an inline field; command search (`/` / ⌘K) remains the
   full jump.

---

## Tokens (`.mc` scope)

Defined in `src/app/workspace-theme.css`, registered for Tailwind in
`src/app/globals.css` `@theme inline`.

| Token                                                                        | Role                                     |
| ---------------------------------------------------------------------------- | ---------------------------------------- |
| `--canvas` `#f8f9ff`                                                         | Page background                          |
| `--paper` `#ffffff`                                                          | Raised / panel fill                      |
| `--surface-sunken` / `--surface-container-low` `#eff4ff`                     | Inputs, tracks, hover                    |
| `--surface-container` `#e6eeff`                                              | Open lesson, segmented track             |
| `--surface-container-high` `#dee9fc`                                         | Meter track                              |
| `--surface-container-highest` `#d9e3f6`                                      | Active unit row                          |
| `--inverse-surface` `#27313f`                                                | Ink CTA hover                            |
| `--accent` `#3525cd` / `--accent-hover` `#4f46e5`                            | Position, progress, TEST, links          |
| `--mc-rule` `#c7c4d8`                                                        | Outline-variant divider                  |
| `--mc-rule-strong` `#777587`                                                 | Section boundary / outline               |
| `--ink` `#121c2a` / `--ink-secondary` `#464555` / `--ink-tertiary` `#777587` | Text ladder                              |
| `--mc-done` `#006c49`                                                        | Complete                                 |
| `--mc-vocab` `#684000`                                                       | Vocabulary                               |
| `--mc-r-xs/sm/md/lg`                                                         | 8 / 8 / 12 / 20 px                       |
| `--mc-measure`                                                               | 800px reader measure                     |
| `--mc-sidebar` / `--mc-rail`                                                 | 320px / 256px; edit mode sidebar 360px   |
| `--mc-topbar-height`                                                         | 4rem                                     |
| `--mc-dur-1/2/3`                                                             | 150 / 250 / 400 ms                       |
| `--mc-ease-standard` / `--mc-ease-emphasized`                                | Motion curves for hover, expand, overlay |

Typography classes: `.mc-title`, `.mc-dek`, `.mc-eyebrow`, `.mc-h3`, `.mc-meta`, `.mc-num`, `.mc-prose`.

Scale: headline-xl 40/48/700, headline-lg 30/38/700, headline-md 24/32/600,
headline-sm 20/28/600, body-lg 18/30, body-md 16/24, label-md 14/20/500,
label-sm 12/16/600.

---

## Component catalog

### Learner (`src/components/workspace/ui/`)

| Primitive          | Use                                                        |
| ------------------ | ---------------------------------------------------------- |
| `McIcon`           | Material Symbols Outlined                                  |
| `McRows` / `McRow` | Hairline lists (default for scannable content)             |
| `McSection`        | Eyebrow + title band, no box                               |
| `McPanel`          | Only static bordered container (12px, hairline)            |
| `McButton`         | 8px radius; primary / secondary / quiet                    |
| `McBadge`          | 4px; TEST/accent use `bg-accent/10`; done keeps green fill |
| `McMeter`          | 4px rounded-full track, indigo fill                        |
| `McSegmented`      | Level switcher — ink active chip on surface-container      |
| `McProgressRing`   | One focal progress display per view                        |

`McCard` is a deprecated alias of `McPanel`. Prefer `McRows` for lists.

### Admin studio (`src/components/workspace/controls/`)

| Primitive                                                           | Use                                       |
| ------------------------------------------------------------------- | ----------------------------------------- |
| `StudioPageHeader`                                                  | Title + actions + bottom rule             |
| `StudioField` / `StudioInput` / `StudioTextarea` / `StudioSelect`   | Form controls                             |
| `StudioButton`                                                      | primary / secondary / danger / quiet      |
| `StudioPanel` / `StudioToolbar` / `StudioTable` / `StudioDataTable` | Studio chrome and Jira-style admin tables |

Admin My Class routes wrap in `.mc.mc-studio` via
`src/app/admin/my-class/layout.tsx`.

---

## Motion tokens

Defined on `.mc` in `src/app/workspace-theme.css`. Prefer these over ad-hoc durations.

| Token                  | Use                          |
| ---------------------- | ---------------------------- |
| `--mc-dur-1` 150ms     | Hover / color                |
| `--mc-dur-2` 250ms     | Caret rotate, overlay, toast |
| `--mc-dur-3` 400ms     | Reserved page-level timing   |
| `--mc-ease-standard`   | Close, hover                 |
| `--mc-ease-emphasized` | Open, overlay                |

Outline branches keep their specific 260ms opening choreography; closing uses 150ms, with the rail opacity/slide at 250ms.
Chevrons are a single `chevron_right` glyph rotated 90°. `prefers-reduced-motion`
already collapses animation under `.mc`.

---

## Edit-mode outline density

Authoring (`?edit=1`) uses the same outline as the learner, plus:

- Sidebar width 360px (`--mc-sidebar: 22.5rem` on `.mc-workspace[data-edit='true']`)
- Status is a 6px amber/tertiary dot for draft/unpublished; published rows stay clean
- Drag handles and ⋮ sit at 35% opacity until hover / focus / active
- Reorder uses `@dnd-kit` with same-parent collision, a drop line, optimistic tree
  updates, and Vietnamese screen-reader announcements
- Dragging a lesson temporarily collapses all lessons; dragging a section collapses
  sibling sections so drop targets stay on one screen

---

## Allowed / forbidden

**Allowed**

- Hairline / rule dividers (`border-mc-rule`)
- Left accent bar for current unit
- Solid ink primary CTA (one per view)
- Tabular numbers
- Segmented control for reading levels
- `rounded-full` on icon buttons and progress tracks
- Material Symbols via `McIcon`

**Forbidden**

- arbitrary `rounded-2xl` / `rounded-3xl` outside the token system
- heavy shadows on static cards
- decorative pastel washes; semantic state feedback is allowed
- Card-in-card nesting
- Side-by-side multi-level reader columns
- Gradients and decorative thumbnail fills
- Hardcoded hex colors outside the theme file
- Inline SVG icons (use `McIcon`)
- Serif / bronze editorial tokens inside `.mc`

Enforcement: `.cursor/rules/my-class-ui.mdc` and
`src/components/myclass/__tests__/designSystem.unit.test.ts`.


## Admin Studio

Admin is a light-only workspace modeled on Linear, Stripe Dashboard, and Notion. Its CSS Modules
(`src/components/admin/AdminStudio.module.css` and `AdminWorkspace.module.css`) scope tokens to the
shell; it never toggles the document theme. Nested My Class studios retain their `.mc` palette.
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
  (unified Notion-style Side Peek also powering `AnalyticsDetailDrawer`), `AdminTabs` (shared
  underline tabs + `AdminLocalNav`), `AdminFilterBar`, `AdminEmptyState`, `AdminErrorState`, and
  loading skeletons.
- Overview is a work queue: new inquiries, active classes, learning pulse, and a failed-notification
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
