# Tool Spec: `convert.xps2pdf` — XPS / OXPS → PDF

- **ID:** `convert.xps2pdf`
- **Version:** `0.5.0`
- **Status:** `beta` (Phase 1 Local-First)
- **Tier:** `free`
- **Runtime:** `client` (100% cục bộ trong Web Worker / Tauri Desktop)
- **Offline:** `true` | **sendsDataOffDevice:** `false`
- **Parity:** "pdfx", "pdf24", "convertio"
- **Package:** `packages/tools-convert/src/xps2pdf.ts`

## Mô tả
Mở và chuyển đổi tài liệu .xps / .oxps (đối trọng trực tiếp PDF X) sang PDF chuẩn tiếng Việt 100% cục bộ, chống Zip Slip.

## An toàn & Bất biến (Invariants)
- Kiểm tra magic bytes thực tế (chặn đổi đuôi / `application/octet-stream` / tệp rỗng).
- Chống Path Traversal & Zip Slip (cả `/` lẫn `\`) cho mọi công cụ có giải nén/xuất tệp.
- Hỗ trợ hủy tác vụ giữa chừng qua `AbortSignal`.
- Kiểm chứng trên fixture thật (`tests/fixtures/` + `tests/fixtures/phase1/`) bằng công cụ ngoài (`qpdf --check`, `pdftotext`, `sharp`/`pixelmatch`).
