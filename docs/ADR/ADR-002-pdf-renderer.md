# ADR-002: So sánh Engine Render & Tọa độ Chữ PDF (`pdf.js` vs `PDFium-WASM`)

- **Trạng thái:** `Chấp nhận` (Chiến lược kép: `pdf.js` mặc định nhẹ cho Web/Viewer/Text layer; `PDFium-WASM` tải lười tùy chọn cho Editor/Print Fidelity cao ở Phase 2/5)
- **Ngày đo:** 2026-12-22
- **Thiết bị đo:** Windows 11 x64 (`win32`), i7-12700H (20 luồng), 16.9 GB RAM, Node `v24.18.0`
- **Script tái lập:** `node scripts/adr/bench-adr002-renderer.mjs` (gói cài cô lập tại `%TEMP%\filedit-adr-bench`)

## 1. Bối cảnh
FILEdit cần engine render trang PDF và lấy bounding box tọa độ ký tự/dòng chính xác để phục vụ Viewer, Canvas Editor (Phase 2A), Redaction không rò rỉ (Phase 2B), và Text Reflow mức 2 (Phase 5).

## 2. Giấy phép kiểm chứng (Luật 9)
| Thư viện | Phiên bản | Giấy phép | Đánh giá thương mại |
|---|---|---|---|
| `pdfjs-dist` | `6.5.438` | Apache-2.0 | An toàn tuyệt đối |
| `@embedpdf/pdfium` | `2.15.1` | MIT (PDFium gốc: BSD-3-Clause) | An toàn tuyệt đối |

## 3. Bảng số liệu đo thật
Fixture kiểm thử: `tests/fixtures/sample_vietnamese_redact.pdf` (A4: `595.28 × 841.89 pt`, sinh bằng ReportLab tại tọa độ gốc đã biết `(50, 740)` và `(50, 685)`).

| Tiêu chí | `pdfjs-dist` (`6.5.438`) | `@embedpdf/pdfium` (`2.15.1`) |
|---|---|---|
| Kích thước gói chính (raw / gzip) | `1,073.2 KB` / **`219.8 KB`** (`pdf.mjs`) | — |
| Kích thước Worker / WASM (raw / gzip) | `2,379.1 KB` / **`506.1 KB`** (`pdf.worker.mjs`) | `4,538.0 KB` / **`2,097.7 KB`** (`pdfium.wasm`) |
| Tổng tải lười (gzip) | **`725.9 KB`** | **`2,097.7 KB`** (~2.9× nặng hơn) |
| Khởi tạo / Render & trích xuất trang 1 | **91.44 ms** (load + text layer) | **21.28 ms** (cold WASM init) |
| Độ chính xác tọa độ `"ặ ữ ỳ ẵ Đ đ ế ộ ử"` | `transform: [11,0,0,11, 50, 740]`, `w=200.605 pt`, `h=11 pt` (**sai số 0.00 pt**) | Sẵn API `EPDF_LoadPageNormalized` / `EPDF_PNG_EncodeRGBA` |
| Độ chính xác tọa độ `"001099000123"` | `transform: [11,0,0,11, 50, 685]`, `w=145.546 pt`, `h=11 pt` (**sai số 0.00 pt**) | Tương thích PDFium C++ chuẩn Chrome |

## 4. Rủi ro & Giảm thiểu
- **Dung lượng `PDFium-WASM` (2.1 MB gzip):** Nặng gần gấp 3 lần `pdf.js`, không phù hợp nhúng mặc định cho Web PWA di động.
- **`pdf.js` cảnh báo thiếu `standardFontDataUrl`:** Khi triển khai Viewer ở Phase 1–2A cần đóng gói cục bộ thư mục `standard_fonts/` vào `public/` để chạy 100% offline (Luật 3).
- **Text Reflow & font lỗi phức tạp:** Một số PDF thực tế bị thiếu bảng ToUnicode hoặc CMYK phức tạp có thể render lệch nhẹ trên `pdf.js`.

## 5. Kết luận
**Chấp nhận.** Chọn **`pdf.js` (Apache-2.0)** làm renderer & text-bbox engine mặc định (nhẹ hơn 2.9×, sai số tọa độ **0.00 pt** trên dấu tiếng Việt và CCCD), đồng thời giữ **`@embedpdf/pdfium` (MIT)** làm backend render tùy chọn tải lười cho tác vụ **Print Preview / Smart Redact verify / Text Reflow Phase 2B–5**.
