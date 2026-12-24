# Tool Spec: `pdf.search-multi` — Tìm kiếm đa tệp PDF

- **ID:** `pdf.search-multi`
- **Version:** `0.5.0`
- **Status:** `beta` (Phase 1 Local-First)
- **Tier:** `free`
- **Runtime:** `client` (100% cục bộ trong Web Worker / Tauri Desktop)
- **Offline:** `true` | **sendsDataOffDevice:** `false`
- **Parity:** "acrobat", "readdle", "pdf24"
- **Package:** `packages/tools-pdf/src/search-multi.ts`

## Mô tả
Tìm văn bản đồng thời trên hàng loạt tệp PDF có phân biệt hoa/thường, nguyên từ và không dấu tiếng Việt.

## An toàn & Bất biến (Invariants)
- Kiểm tra magic bytes thực tế (chặn đổi đuôi / `application/octet-stream` / tệp rỗng).
- Chống Path Traversal & Zip Slip (cả `/` lẫn `\`) cho mọi công cụ có giải nén/xuất tệp.
- Hỗ trợ hủy tác vụ giữa chừng qua `AbortSignal`.
- Kiểm chứng trên fixture thật (`tests/fixtures/` + `tests/fixtures/phase1/`) bằng công cụ ngoài (`qpdf --check`, `pdftotext`, `sharp`/`pixelmatch`).
