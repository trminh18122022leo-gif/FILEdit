# Tool Spec: `security.protect` — Khóa PDF AES-256

- **ID:** `security.protect`
- **Version:** `0.1.0`
- **Status:** `beta` (Phase 0 vertical slice)
- **Tier:** `free`
- **Runtime:** `client` (100% cục bộ qua `@neslinesli93/qpdf-wasm` trong Web Worker — tải lười)
- **Offline:** `true` | **sendsDataOffDevice:** `false`
- **Parity:** `ilovepdf`, `pdf24`, `acrobat`, `pdfx`

## Tùy chọn
- `userPassword`: Mật khẩu mở tệp (Open Password, bắt buộc ≥ 1 ký tự).
- `ownerPassword`: Mật khẩu chủ sở hữu (Owner Password, tùy chọn — nếu bỏ trống dùng chung logic bảo vệ nội bộ).
- 7 quyền hạn chế chi tiết (AES-256 / R=6):
  1. `allowPrint`: `"full" | "low" | "none"`
  2. `allowModify`: `"all" | "annotate" | "form" | "assembly" | "none"`
  3. `allowExtract`: `boolean`
  4. `allowAccessibility`: `boolean`
  5. `allowAnnotate`: `boolean`
  6. `allowFillForms`: `boolean`
  7. `allowAssemble`: `boolean`

## Đầu ra & Bất biến (Invariants)
- Mở không có mật khẩu phải thất bại (`qpdf --check`).
- `qpdf --password=<userPassword> --show-encryption` xác nhận `R = 6` và `256-bit AES` cùng cờ quyền đúng.
- `pdftotext -upw <userPassword>` trích xuất nguyên vẹn văn bản tiếng Việt (`ặ ữ ỳ ẵ Đ đ`).
- Mọi tệp tạm trong Emscripten MEMFS (`/in.pdf`, `/out.pdf`) bị xóa ngay trong khối `finally`.
- Không import tĩnh `qpdf-wasm` vào bundle trang chủ (tuân thủ KPI K6 ≤ 250 KB gzip).
