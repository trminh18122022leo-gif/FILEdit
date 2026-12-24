# Tool Spec: `pdf.metadata` — Siêu dữ liệu PDF (Metadata)

- **ID:** `pdf.metadata`
- **Version:** `0.5.0`
- **Status:** `beta` (Phase 1 Local-First)
- **Tier:** `free`
- **Runtime:** `client` (100% cục bộ trong Web Worker / Tauri Desktop)
- **Offline:** `true` | **sendsDataOffDevice:** `false`
- **Parity:** "pdf24", "acrobat", "pdfx"
- **Package:** `packages/tools-pdf/src/metadata.ts`

## Mô tả
Xem, chỉnh sửa hoặc xóa sạch hoàn toàn siêu dữ liệu Info và XMP để bảo vệ quyền riêng tư.

## An toàn & Bất biến (Invariants)
- Kiểm tra magic bytes thực tế (chặn đổi đuôi / `application/octet-stream` / tệp rỗng).
- Chống Path Traversal & Zip Slip (cả `/` lẫn `\`) cho mọi công cụ có giải nén/xuất tệp.
- Hỗ trợ hủy tác vụ giữa chừng qua `AbortSignal`.
- Kiểm chứng trên fixture thật (`tests/fixtures/` + `tests/fixtures/phase1/`) bằng công cụ ngoài (`qpdf --check`, `pdftotext`, `sharp`/`pixelmatch`).
