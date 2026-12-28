# Tool Spec: `edit.text-replace` — Sửa chữ gốc mức 1 (In-place)

- **ID:** `edit.text-replace`
- **Version:** `0.6.0`
- **Status:** `beta` (Phase 2A Local-First)
- **Tier:** `free`
- **Runtime:** `client` (100% cục bộ trong Web Worker / Tauri Desktop)
- **Offline:** `true` | **sendsDataOffDevice:** `false`
- **Parity:** "acrobat", "pdf24", "pdfx"
- **Package:** `packages/tools-pdf/src/edit-text-replace.ts`

## Mô tả
Lấy tọa độ và kích thước chữ gốc từ text layer (`pdfjs-dist`), lấy mẫu màu nền xung quanh hộp chữ để che đúng nền cũ (không chỉ che trắng), rồi vẽ chữ mới khớp font tiếng Việt gần nhất (`Be Vietnam Pro` / `Noto Sans`, Regular/Bold). Giao diện hiển thị nhãn trung thực rằng chế độ tự dồn dòng đoạn văn (`edit.text-reflow`) nằm ở bản nâng cao.

## An toàn & Bất biến (Invariants)
- Kiểm tra magic bytes thực tế (`application/pdf`).
- Trang không có từ khóa khớp giữ nguyên 100% (`pixelmatch` = 0 diff pixels).
- Khớp và bảo toàn 100% dấu tổ hợp tiếng Việt (`ặ ữ ỳ ẵ Đ đ ế ộ ử`).
- Không che trắng sai nền đối với hộp có màu nền khác trắng.
