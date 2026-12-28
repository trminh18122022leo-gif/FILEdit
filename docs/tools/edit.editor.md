# Tool Spec: `edit.editor` — Trình soạn thảo PDF trực quan 60fps

- **ID:** `edit.editor`
- **Version:** `0.6.0`
- **Status:** `beta` (Phase 2A Local-First)
- **Tier:** `free`
- **Runtime:** `client` (Canvas Konva 60fps + `pdfjs-dist` nền + `pdf-lib` xuất PDF trong Web Worker)
- **Offline:** `true` | **sendsDataOffDevice:** `false`
- **Parity:** "acrobat", "pdf24", "pdfx", "readdle", "ilovepdf"
- **Package:** `packages/tools-pdf/src/edit-editor.ts` & `apps/web/src/components/PdfCanvasEditor.tsx`

## Mô tả
Trình soạn PDF tương tác 60fps: thêm/chỉnh sửa chữ tiếng Việt (nhúng subset `Be Vietnam Pro` / `Noto Sans`), ảnh, hình khối (chữ nhật, tròn, đường thẳng, mũi tên — xoay tự do), vẽ tay, highlight/gạch chân/gạch ngang, ghi chú dán, con dấu (`Đã duyệt`, `Bản nháp`, `Bảo mật`, tùy chỉnh), đổi thứ tự lớp z-index, snap guidelines, copy/paste giữa các trang, zoom mượt, Undo/Redo >= 50 bước (Command Pattern) và tự lưu nháp mỗi 10 giây vào OPFS / `app_data_dir`.

## An toàn & Bất biến (Invariants)
- Kiểm tra magic bytes (`application/pdf`, `image/png`, `image/jpeg`).
- Trang không bị chỉnh sửa giữ nguyên 100% (`pixelmatch` = 0 diff pixels).
- Mở PDF 100 trang không chặn main thread quá 50 ms (chỉ render trang đang xem).
- Không dùng CDN font/script ngoài (Luật 3); không ghi `process.cwd()` (Luật 2).
- Hỗ trợ hủy tác vụ qua `AbortSignal`.
