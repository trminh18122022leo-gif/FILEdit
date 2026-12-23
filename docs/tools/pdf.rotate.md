# Tool Spec: `pdf.rotate` — Xoay trang PDF

- **ID:** `pdf.rotate`
- **Version:** `0.1.0`
- **Status:** `beta` (Phase 0 vertical slice)
- **Tier:** `free`
- **Runtime:** `client` (100% cục bộ qua Web Worker + `pdf-lib`)
- **Offline:** `true` | **sendsDataOffDevice:** `false`
- **Parity:** `ilovepdf`, `pdf24`, `acrobat`, `pdfx`, `readdle`

## Tùy chọn
- `angle`: `"90" | "180" | "270"` (mặc định `"90"`).
- `pages`: chuỗi trang áp dụng (`"all"`, `"1,3"`, `"1-2"`, mặc định `"all"`).

## Đầu ra & Bất biến (Invariants)
- Vượt qua `qpdf --check`.
- Giữ nguyên tổng số trang và nội dung văn bản tiếng Việt.
- Trường `/Rotate` trên từng trang (kiểm tra qua `qpdf --json`) bằng đúng góc hiện tại cộng góc xoay (mod 360).
- Hỗ trợ hủy qua `AbortSignal`.
