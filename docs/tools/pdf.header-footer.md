# Tool Spec: `pdf.header-footer` — Đầu trang & Chân trang

- **ID:** `pdf.header-footer`
- **Version:** `0.5.0`
- **Status:** `beta` (Phase 1 Local-First)
- **Tier:** `free`
- **Runtime:** `client` (100% cục bộ trong Web Worker / Tauri Desktop)
- **Offline:** `true` | **sendsDataOffDevice:** `false`
- **Parity:** "acrobat", "pdf24", "pdfx"
- **Package:** `packages/tools-pdf/src/header-footer.ts`

## Mô tả
Thêm tiêu đề đầu/chân trang chuyên biệt với biến {NUM}, {CNT}, {DATE}, {NAME}, căn trái/giữa/phải.

## An toàn & Bất biến (Invariants)
- Kiểm tra magic bytes thực tế (chặn đổi đuôi / `application/octet-stream` / tệp rỗng).
- Chống Path Traversal & Zip Slip (cả `/` lẫn `\`) cho mọi công cụ có giải nén/xuất tệp.
- Hỗ trợ hủy tác vụ giữa chừng qua `AbortSignal`.
- Kiểm chứng trên fixture thật (`tests/fixtures/` + `tests/fixtures/phase1/`) bằng công cụ ngoài (`qpdf --check`, `pdftotext`, `sharp`/`pixelmatch`).
