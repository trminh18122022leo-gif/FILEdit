# Tool Spec: `edit.annotate` — Chú thích chuẩn PDF Annotation

- **ID:** `edit.annotate`
- **Version:** `0.6.0`
- **Status:** `beta` (Phase 2A Local-First)
- **Tier:** `free`
- **Runtime:** `client` (100% cục bộ trong Web Worker / Tauri Desktop)
- **Offline:** `true` | **sendsDataOffDevice:** `false`
- **Parity:** "acrobat", "pdf24", "pdfx", "readdle"
- **Package:** `packages/tools-pdf/src/edit-annotate.ts`

## Mô tả
Tạo chú thích chuẩn ISO 32000-1 PDF Annotation thật (`/Subtype /Highlight`, `/Underline`, `/StrikeOut`, `/Text`, `/Ink`, `/Stamp`) kèm `/QuadPoints`, `/InkList`, `/AP` appearance stream tiếng Việt, đọc và chỉnh sửa được trong Adobe Acrobat, Chrome và Preview.

## An toàn & Bất biến (Invariants)
- Kiểm tra magic bytes thực tế (`application/pdf`).
- Trang không có chú thích giữ nguyên 100% (`pixelmatch` = 0 diff pixels).
- Tương thích ngược với các trình đọc PDF chuẩn (`qpdf --check` & `qpdf --json`).
- Hỗ trợ tự dò tọa độ theo `targetText` bằng `pdfjs-dist` (ADR-002).
