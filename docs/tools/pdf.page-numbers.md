# Tool Spec: `pdf.page-numbers` — Đánh số trang & Bates

- **ID:** `pdf.page-numbers`
- **Version:** `0.5.0`
- **Status:** `beta` (Phase 1 Local-First)
- **Tier:** `free`
- **Runtime:** `client` (100% cục bộ trong Web Worker / Tauri Desktop)
- **Offline:** `true` | **sendsDataOffDevice:** `false`
- **Parity:** "ilovepdf", "pdf24", "acrobat", "pdfx"
- **Package:** `packages/tools-pdf/src/page-numbers.ts`

## Mô tả
Đánh số thường, số La Mã (i/I), chữ cái (a/A) hoặc đánh số Bates (tiền tố/hậu tố/số chữ số) với tùy chọn dải trang.

## An toàn & Bất biến (Invariants)
- Kiểm tra magic bytes thực tế (chặn đổi đuôi / `application/octet-stream` / tệp rỗng).
- Chống Path Traversal & Zip Slip (cả `/` lẫn `\`) cho mọi công cụ có giải nén/xuất tệp.
- Hỗ trợ hủy tác vụ giữa chừng qua `AbortSignal`.
- Kiểm chứng trên fixture thật (`tests/fixtures/` + `tests/fixtures/phase1/`) bằng công cụ ngoài (`qpdf --check`, `pdftotext`, `sharp`/`pixelmatch`).
