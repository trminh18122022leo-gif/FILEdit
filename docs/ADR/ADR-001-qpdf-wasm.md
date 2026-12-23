# ADR-001: Engine Mã hóa & Kiểm tra PDF Cục bộ (`@neslinesli93/qpdf-wasm`)

- **Trạng thái:** `Chấp nhận`
- **Ngày đo:** 2026-12-22
- **Thiết bị đo:** Windows 11 x64 (`win32`), 12th Gen Intel(R) Core(TM) i7-12700H (20 luồng), 16.9 GB RAM, Node `v24.18.0`
- **Script tái lập:** `node scripts/adr/bench-adr001-qpdf.mjs`

## 1. Bối cảnh
FILEdit cần engine mã hóa AES-256 (Open Password + Owner Password + đầy đủ 7 quyền hạn chế) và kiểm tra cấu trúc PDF (`--check`, `--show-encryption`, `--linearize`) chạy **100% cục bộ** trong trình duyệt Web Worker và chia sẻ được với Tauri Desktop, tuyệt đối không dùng Ghostscript / MuPDF (AGPL-3.0).

## 2. Giấy phép kiểm chứng (Luật 9)
| Thành phần | Phiên bản | Giấy phép | Đánh giá thương mại |
|---|---|---|---|
| `qpdf` (C++ gốc) | bundled trong WASM | Apache-2.0 | An toàn tuyệt đối, nhúng trực tiếp vào Web & MSIX |
| `@neslinesli93/qpdf-wasm` (wrapper) | `0.3.1` | ISC | An toàn tuyệt đối |

Kiểm tra trên `qpdf 12.4.0` native: tệp mã hóa sinh bởi WASM vượt qua `--check` và xác nhận `R = 6`, `AESv3` (AES-256), `P = -3392`.

## 3. Bảng số liệu đo thật
Fixture kiểm thử: `tests/fixtures/sample_vietnamese_redact.pdf` (**46,665 B**, 3 trang, tiếng Việt có dấu + dữ liệu giả lập).

| Chỉ số | Giá trị đo thật | Ghi chú |
|---|---|---|
| Kích thước `qpdf.wasm` (raw) | **1,303.0 KB** (1,334,286 B) | Precache qua Workbox (`apps/web/public/wasm/qpdf.wasm`) |
| Kích thước `qpdf.wasm` (gzip-9) | **439.1 KB** (449,654 B) | Tải lười trong Web Worker — không tính vào bundle trang chủ (100.29 KB gzip) |
| Cold init WASM | **23.31 ms** | Khởi tạo trong Node v24 |
| Mã hóa AES-256 (5 lượt) | min **25.49 ms** / avg **48.63 ms** / p95 **117.14 ms** | Đầy đủ 7 quyền hạn chế |
| Kiểm tra `--check` (5 lượt) | min **25.51 ms** / avg **34.90 ms** / p95 **44.21 ms** | Báo sạch lỗi xref |
| RAM RSS trước → sau | **56.21 MB → 60.29 MB** (delta **+4.08 MB**) | Xóa `/in.pdf` và `/out.pdf` trong `finally` |

## 4. Rủi ro & Giảm thiểu
- **Rủi ro bộ nhớ với PDF rất lớn (>100 MB):** Emscripten MEMFS giữ bản sao file trong RAM tuyến tính của Worker. → *Giảm thiểu:* Giới hạn `maxBytesClient: 100 MB`; trên Windows Desktop Phase 1 có thể gọi CLI `qpdf` gốc hoặc stream qua `app_data_dir/temp`.
- **Cảnh báo bundler Vite:** `qpdf.js` tham chiếu `fs`/`path`/`crypto` cho nhánh Node. → *Giảm thiểu:* Chỉ nạp động trong Web Worker và phục vụ `qpdf.wasm` cục bộ từ `/wasm/qpdf.wasm` (đã xác minh chạy 100% offline trên Playwright E2E).

## 5. Kết luận
**Chấp nhận.** `@neslinesli93/qpdf-wasm` nhẹ (`439.1 KB` gzip), nhanh (`~48.6 ms` AES-256), sạch giấy phép (Apache-2.0 / ISC), tương thích tuyệt đối với `qpdf 12.4.0` và đã hoạt động thực tế trong Web Worker offline của Phase 0.
