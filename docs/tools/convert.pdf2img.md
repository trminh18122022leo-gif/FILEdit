# Tool Spec: `convert.pdf2img` — PDF → Ảnh (JPG/PNG/WEBP/TIFF)

- **ID:** `convert.pdf2img`
- **Version:** `0.5.0`
- **Status:** `beta` (Phase 1 Local-First)
- **Tier:** `free`
- **Runtime:** `client` (100% cục bộ trong Web Worker / Tauri Desktop)
- **Offline:** `true` | **sendsDataOffDevice:** `false`
- **Parity:** "ilovepdf", "convertio", "pdf24", "acrobat", "pdfx"
- **Package:** `packages/tools-convert/src/pdf2img.ts`

## Mô tả
Xuất trang PDF sang JPG, PNG, WEBP hoặc TIFF đa trang, chỉnh DPI và độ sâu màu (24/8/1-bit).

## An toàn & Bất biến (Invariants)
- Kiểm tra magic bytes thực tế (chặn đổi đuôi / `application/octet-stream` / tệp rỗng).
- Chống Path Traversal & Zip Slip (cả `/` lẫn `\`) cho mọi công cụ có giải nén/xuất tệp.
- Hỗ trợ hủy tác vụ giữa chừng qua `AbortSignal`.
- Kiểm chứng trên fixture thật (`tests/fixtures/` + `tests/fixtures/phase1/`) bằng công cụ ngoài (`qpdf --check`, `pdftotext`, `sharp`/`pixelmatch`).
