# Tool Spec: `sign.simple` — Ký tay / Chữ ký ảnh (SES)

- **ID:** `sign.simple`
- **Version:** `0.5.0`
- **Status:** `beta` (Phase 1 Local-First)
- **Tier:** `free`
- **Runtime:** `client` (100% cục bộ trong Web Worker / Tauri Desktop)
- **Offline:** `true` | **sendsDataOffDevice:** `false`
- **Parity:** "ilovepdf", "pdf24", "acrobat", "pdfx", "readdle"
- **Package:** `packages/tools-security/src/sign-simple.ts`

## Mô tả
Vẽ tay, gõ tên chữ ký hoặc chèn ảnh chữ ký trong suốt PNG lên PDF, lưu bộ chữ ký ngay trên máy.

## An toàn & Bất biến (Invariants)
- Kiểm tra magic bytes thực tế (chặn đổi đuôi / `application/octet-stream` / tệp rỗng).
- Chống Path Traversal & Zip Slip (cả `/` lẫn `\`) cho mọi công cụ có giải nén/xuất tệp.
- Hỗ trợ hủy tác vụ giữa chừng qua `AbortSignal`.
- Kiểm chứng trên fixture thật (`tests/fixtures/` + `tests/fixtures/phase1/`) bằng công cụ ngoài (`qpdf --check`, `pdftotext`, `sharp`/`pixelmatch`).
