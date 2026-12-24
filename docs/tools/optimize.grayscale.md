# Tool Spec: `optimize.grayscale` — Chuyển thang xám 8-bit (Grayscale)

- **ID:** `optimize.grayscale`
- **Version:** `0.5.0`
- **Status:** `beta` (Phase 1 Local-First)
- **Tier:** `free`
- **Runtime:** `client` (100% cục bộ trong Web Worker / Tauri Desktop)
- **Offline:** `true` | **sendsDataOffDevice:** `false`
- **Parity:** "pdf24", "acrobat"
- **Package:** `packages/tools-optimize/src/grayscale.ts`

## Mô tả
Chuyển đổi PDF màu sang thang xám chuẩn /DeviceGray 8-bit thực thụ giúp giảm dung lượng và in rõ nét.

## An toàn & Bất biến (Invariants)
- Kiểm tra magic bytes thực tế (chặn đổi đuôi / `application/octet-stream` / tệp rỗng).
- Chống Path Traversal & Zip Slip (cả `/` lẫn `\`) cho mọi công cụ có giải nén/xuất tệp.
- Hỗ trợ hủy tác vụ giữa chừng qua `AbortSignal`.
- Kiểm chứng trên fixture thật (`tests/fixtures/` + `tests/fixtures/phase1/`) bằng công cụ ngoài (`qpdf --check`, `pdftotext`, `sharp`/`pixelmatch`).
