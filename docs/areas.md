# Bản đồ khu vực

Web vẫn là **một app Next.js, một repo, một lần deploy**. Hai khu vực dưới đây là ranh giới để bảo trì và để CI chọn end-to-end test. Chúng không đổi URL, database, hay đăng nhập. Trò chơi đã chuyển sang fun.toiladuykhanh.com.

## Nguồn sự thật duy nhất

Danh sách đường dẫn của từng khu nằm ở **`scripts/areas/areas.mjs`**. Mọi thứ khác đọc hoặc sinh ra từ file đó:

| Nơi dùng                                                           | Cách lấy                                   |
| ------------------------------------------------------------------ | ------------------------------------------ |
| Luật import trong `eslint.config.mjs`                              | import trực tiếp `areas.mjs`               |
| `.github/e2e-path-filters.yml`, `.github/e2e-outside-filter.yml` | sinh bằng `npm run areas:sync`             |
| CI (job "Static checks and tests")                                 | `npm run areas:check` chặn khi bị lệch     |

Khi thêm thư mục hoặc route mới:

1. Thêm đường dẫn vào đúng khu (hoặc `SHARED`) trong `scripts/areas/areas.mjs`.
2. Chạy `npm run areas:sync` và commit cả hai file `.github/e2e-*.yml`.
3. Chạy `npm run lint` để xem luật import mới có bắt lỗi nào không.

`npm run areas:check` báo lỗi khi:

- file bộ lọc CI không khớp với `areas.mjs`
- một đường dẫn trong danh sách không còn tồn tại
- hai khu cùng nhận một đường dẫn
- có file trong `src/` không thuộc khu nào và cũng không thuộc phần dùng chung

## Quản lý lớp

Lớp dạy, Active Recall, và trang lớp của sinh viên.

- `src/features/teaching`, `active-recall`
- `src/components/teaching`, `active-recall`
- `src/app/my-space/teaching`, `my-space/active-recall`, và `src/app/lop`, `active-recall`, `progress`
- API và admin tương ứng, gồm `admin/tools/active-recall`
- `content/active-recall`

My Class, bài test My Space, kho từ vựng, bài viết, lời nhắn và Lucky Card đã gỡ ngày 2026-12-22; xem `docs/archive/src-archived.md`.

## Giới thiệu và khóa học (portfolio)

Trang công khai, liên hệ, đặt lịch, khóa học tự học, và các sự kiện đã xong.

- `src/app/page.tsx`, `ve-toi`, `dat-lich`, `chinh-sach`, `khoa-hoc`
- `src/app/my-space/courses` (phục vụ `/khoa-hoc/*`)
- `src/features/learn`, `inquiries`, `booking`, `fmt2026`, `unreleased-quiz`, `unreleased-gift`
- `src/components/learn`, `marketing`, `contact`
- `src/content`, `content/learn`, `public/learn`, `src/app/learn.css`, `learn-book.css`, `personal-book.css`, `book-sheet.css`
- API và admin tương ứng

Tiến độ học của khóa học tự học nằm trong `src/features/learn` (bảng `LearnSectionProgress`). Hệ khóa học "Chương–Bài" cũ (`/hoc/khoa-hoc`, `/tai-khoan/hoc`) đã gỡ; các đường dẫn cũ chuyển 301 về `/khoa-hoc`.

## Dùng chung

Mọi khu được import những chỗ này. Danh sách đầy đủ nằm trong `SHARED` của `areas.mjs`.

- `src/lib`, `config`, `models`, `services`, `types`, `utils`, `test`, `assets`
- `src/components/ui`, `site`, `motion`, `admin`, `forms`, `workspace` (icon, nút và ô nhập của Teaching và Admin)
- shell app (`layout.tsx`, `globals.css`, `workspace-theme.css`, trang lỗi, `robots`, `sitemap`), đăng nhập, tài khoản, shell `/my-space` và shell `/admin` (users, archive)
- API nền tảng: `auth`, `health`, `profile`, `streak`, `uploads`, `admin/users`
- `src/proxy.ts` (Next 16 đổi tên từ `middleware.ts`), `prisma/`, `scripts/`, file cấu hình ở thư mục gốc

File shell của admin và `/my-space` là cửa vào chung, nên được phép gọi mọi khu. Luật import không áp lên chúng.

### Nợ đã biết: code dùng chung import ngược vào khu

Code dùng chung đúng ra không nên phụ thuộc vào một khu cụ thể. Hiện còn các chỗ sau (ESLint chưa chặn). Sửa dần khi đụng tới:

| File dùng chung                                                                   | Đang import                                  |
| ---------------------------------------------------------------------------------- | -------------------------------------------- |
| `src/lib/apiUtils.ts`                                                              | `features/teaching/groupBoardAvailability`   |
| `src/lib/inquiryEmail.ts`, `models/Inquiry.ts`, `services/inquiryService.ts`       | `features/inquiries`                         |
| `src/components/site/SiteHeader.tsx`, `IntroLanding.tsx`                           | `components/contact/QuickContactPanel`       |

Hướng sửa thường gặp: chuyển phần được dùng chung xuống `src/components/ui` hoặc `src/lib`.

## Luật import

ESLint (`no-restricted-imports`) cấm file của một khu import module của khu khác: `@/features/*`, `@/components/*`, và route `@/app/*` thuộc khu đó. Import trong cùng một khu vẫn hợp lệ.

## End-to-end theo khu

`e2e/smoke.spec.ts`, `e2e/public-feature-locks.spec.ts`, và `e2e/mobile-smoke.spec.ts` luôn chạy.

| Khu vừa sửa                                   | Spec chạy thêm                                                                        |
| --------------------------------------------- | ------------------------------------------------------------------------------------- |
| Giới thiệu và khóa học                        | `editorial-premium`, `personal-book` |
| Quản lý lớp                                   | `active-recall*`, `recall-letters`, `teaching-*`, `admin-workspace`, và `teaching-groups` (bật cờ nhóm) |
| Phần dùng chung, hoặc file chưa thuộc khu nào | toàn bộ spec ở trên                                                                   |

Danh sách spec được chạy nằm trong `.github/workflows/ci.yml` (bước "Release-critical end-to-end tests"). Danh sách `e2e` trong `areas.mjs` chỉ quyết định việc sửa một spec sẽ kéo theo khu nào.

Sửa `docs/` hoặc file Markdown không kéo theo spec của khu nào. Smoke vẫn chạy.

Trên pull request, CI so với nhánh `main`. Khi push lên `main`, CI so với commit gần nhất trên `main` đã qua CI, chứ không chỉ so với lần push liền trước. Nếu một lần chạy bị huỷ hoặc bị đỏ, lần chạy sau vẫn test phần thay đổi đó trước khi deploy. Không tìm được commit xanh nào thì CI chạy toàn bộ spec.
