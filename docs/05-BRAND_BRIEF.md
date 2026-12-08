# Brand brief — Duy Khánh

**Status:** current
**Last updated:** 2026-12-04

Who the site speaks for, how it sounds, and what a visitor should remember. Colours, type,
spacing and components live in [09-DESIGN_SYSTEM.md](./09-DESIGN_SYSTEM.md); this file never
repeats their values.

## Identity

| Item | Value |
| --- | --- |
| Wordmark | Duy Khánh |
| Full name | Nguyễn Duy Khánh |
| Credentials | Giảng viên, Khoa Quản trị Kinh doanh và Du lịch, Trường Đại học Hà Nội |
| Production URL | https://toiladuykhanh.com |
| Idea | A personal book that is still being written: _Trở thành_ — _Chưa xong. Và có lẽ, đó mới là điều hay._ |

The cover, night and moon atmosphere, the illustrated explorer and landscape, warm paper and
the serif display face belong to the identity. Do not replace them with generic sales copy or
product-style heroes.

## Voice

- Calm, specific, sincere, evidence-aware. First person Vietnamese (`Tôi…`).
- Concrete classroom and learning detail over generic leadership language.
- Keep the owner's own phrasing. Never invent numbers, testimonials, affiliations, dates,
  e-mails, social links or outcomes.
- Contact is a conversation, not a pitch: `Gửi lời nhắn`, not sales calls to action.

## Public journey

| Route | What a visitor does there |
| --- | --- |
| `/` | Meets the cover and picks one of its two doors, **Về tôi** or **Học tập** |
| `/ve-toi` | Reads who Khánh is and sends a message |
| `/khoa-hoc`, `/lop` | **Học tập**: self-paced courses and class pages |

Retired portfolio pages (`/gioi-thieu`, `/du-an`, `/dich-vu`, `/lien-he`) redirect to `/ve-toi`;
the former contents page `/muc-luc` redirects to `/` ([01-ROUTE_MAP.md](./01-ROUTE_MAP.md)).

## Imagery

- Illustrations follow `public/brand/prompts.json`, so new art matches the existing line style.
- Show people, places, classrooms or real artefacts. No abstract AI gradients, glowing shapes or
  stock dashboards.
- A conceptual illustration is not evidence of delivered work; caption it as an illustration.

## Robustness

Public HTML is readable before hydration; links and `details` work without JavaScript. Motion
respects reduced-motion preferences. Vietnamese accents and 200% text zoom must not clip.
