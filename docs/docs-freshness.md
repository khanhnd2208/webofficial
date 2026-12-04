# Giữ tài liệu luôn đúng với code

Mỗi tài liệu đang dùng trong `docs/` khai báo phần code mà nó mô tả. Khi một pull request sửa phần code đó, CI kiểm tra xem tài liệu có được sửa theo không. Nếu không, CI báo đỏ.

## Nguồn sự thật

`scripts/docs/doc-map.mjs` là bản đồ. Mỗi dòng gồm:

- `doc`: đường dẫn tài liệu.
- `watches`: các đường dẫn code mà tài liệu đó mô tả. `*` là một cấp thư mục, `**` là mọi cấp.
- `on: 'add-remove'` (tùy chọn): chỉ tính khi file được thêm, xóa hoặc đổi tên. Dùng cho tài liệu liệt kê route hay file, không mô tả nội dung bên trong.

Tài liệu không gắn với một phần code cụ thể (định hướng, kế hoạch, nhật ký quyết định) nằm trong `NARRATIVE_DOCS`, kèm lý do. Tài liệu lịch sử nằm trong `docs/archive/`.

## `npm run docs:check` chặn khi

1. Có file `.md` trong `docs/` (ngoài `archive/` và `references/`) chưa có trong bản đồ.
2. Bản đồ trỏ tới tài liệu không còn tồn tại, hoặc một mẫu đường dẫn không còn khớp file nào.
3. Pull request sửa code được theo dõi mà không sửa tài liệu tương ứng.

Trên máy, lệnh so với `origin/main` và đọc dòng miễn trong các commit của nhánh. Trong CI, lệnh so với nhánh gốc của pull request và đọc commit của pull request qua GitHub API, nên nhánh đã merge `main` vào vẫn được tính đúng.

## Khi CI báo tài liệu chưa cập nhật

Cách đúng là sửa tài liệu cho khớp với code mới, trong cùng pull request.

Nếu thay đổi thật sự không làm tài liệu sai (ví dụ chỉ đổi test id, sửa lỗi chính tả trong code), thêm một dòng cuối vào commit message:

```text
Docs-not-needed: docs/09-DESIGN_SYSTEM.md - chỉ đổi tên biến, giao diện giữ nguyên
```

Lý do phải dài ít nhất 8 ký tự. `Docs-not-needed: * - <lý do>` bỏ qua mọi tài liệu, chỉ dùng cho commit thuần định dạng hoặc di chuyển file.

## Khi thêm hoặc bỏ tài liệu

- Tài liệu mới: thêm vào `doc-map.mjs` (có `watches`, hoặc vào `NARRATIVE_DOCS`).
- Tài liệu hết đúng: chuyển vào `docs/archive/` và xóa khỏi bản đồ, rồi sửa các liên kết tới nó.
- Đổi tên thư mục code: sửa mẫu đường dẫn trong bản đồ; `docs:check` sẽ báo mẫu nào đã chết.
