# Tool Spec: `optimize.repair` — Khôi phục PDF hỏng (Repair)

- **ID:** `optimize.repair`
- **Version:** `0.5.0`
- **Status:** `beta` (Phase 1 Local-First)
- **Tier:** `free`
- **Runtime:** `client` (100% cục bộ trong Web Worker / Tauri Desktop)
- **Offline:** `true` | **sendsDataOffDevice:** `false`
- **Parity:** "ilovepdf", "pdf24", "acrobat"
- **Package:** `packages/tools-optimize/src/repair.ts`

## Mô tả
Sửa lỗi bảng xref, tái dựng cấu trúc Catalog/Pages và phục hồi tệp PDF bị hỏng hoặc cắt cụt ngay trên máy.

## An toàn & Bất biến (Invariants)
- Kiểm tra magic bytes thực tế (chặn đổi đuôi / `application/octet-stream` / tệp rỗng).
- Chống Path Traversal & Zip Slip (cả `/` lẫn `\`) cho mọi công cụ có giải nén/xuất tệp.
- Hỗ trợ hủy tác vụ giữa chừng qua `AbortSignal`.
- Kiểm chứng trên fixture thật (`tests/fixtures/` + `tests/fixtures/phase1/`) bằng công cụ ngoài (`qpdf --check`, `pdftotext`, `sharp`/`pixelmatch`).
