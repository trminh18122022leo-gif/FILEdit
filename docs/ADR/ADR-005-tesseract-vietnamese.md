# ADR-005: OCR Tiếng Việt Cục bộ (`tesseract.js` `vie` + `eng`)

- **Trạng thái:** `Chấp nhận` (kèm tiền xử lý deskew + tăng tương phản + tùy chọn `vie_best` ở Phase 2B để đạt KPI K4)
- **Ngày đo:** 2026-12-22
- **Thiết bị đo:** Windows 11 x64 (`win32`), i7-12700H (20 luồng), 16.9 GB RAM, Node `v24.18.0`
- **Script tái lập:** `node scripts/adr/bench-adr005-tesseract.mjs` (cài cô lập tại `%TEMP%\filedit-adr-bench`, cache tại `%TEMP%\filedit-adr005-cache`)

## 1. Bối cảnh
Phase 2B cần OCR đa ngôn ngữ (đặc biệt **tiếng Việt có dấu tổ hợp** như `ặ ữ ỳ ẵ Đ đ ế ộ ử` và số CCCD/STK) chạy **100% cục bộ** để không tải giấy tờ tùy thân lên máy chủ ngoài. Mục tiêu KPI K4: CER ≤ 5% (scan sạch) và ≤ 12% (scan khó).

## 2. Giấy phép kiểm chứng (Luật 9)
| Thành phần | Phiên bản | Giấy phép | Đánh giá thương mại |
|---|---|---|---|
| `tesseract.js` | `7.0.0` | Apache-2.0 | An toàn tuyệt đối |
| `vie.traineddata` / `eng.traineddata` | `tessdata` | Apache-2.0 | An toàn tuyệt đối |

## 3. Bảng số liệu đo thật
Chuyển trang PDF sang PNG qua `pdftoppm`, chạy thật `tesseract.js@7.0.0` với `["vie", "eng"]`:

| Chỉ số | Giá trị đo thật | Ghi chú |
|---|---|---|
| Kích thước `vie.traineddata` | **1.59 MB** | Nhẹ, tải lười & cache OPFS/IndexedDB |
| Kích thước `eng.traineddata` | **4.96 MB** | Tổng 2 gói: **6.55 MB** |
| Khởi tạo + nạp mô hình (cold) | **1,952.14 ms** | Lần sau đọc trực tiếp từ cache |
| RAM RSS trước → sau | **50.11 MB → 181.41 MB** | Delta **+131.30 MB** |
| `sample_scanned_skewed.pdf` (nghiêng 4°, 150 DPI, chưa deskew) | **363.64 ms**, conf **63**, **CER = 13.16%** | Đầu ra: `"FILEDIT SCAN TEST-CCCD oo1099000123"` (nhầm `0` → `o`) |
| `sample_vietnamese_redact.pdf` p1 (200 DPI, sạch) | **429.28 ms**, conf **88**, **CER = 8.57%** | Số CCCD `001099000123`, SĐT `0901234567`, STK `19030000111222` đúng **100%**; chỉ rớt các dấu rời đứng lẻ `"ặ ữ ỳ ẵ Đ đ ế ộ ử"` không có ngữ cảnh từ vựng |

## 4. Rủi ro & Giảm thiểu
- **CER chưa đạt ngưỡng K4 (≤ 5% sạch / ≤ 12% khó) khi dùng bản `fast` không deskew:**
  - *Giảm thiểu ở Phase 2B:* Bật **deskew tự động** (`OpenCV.js`) + nhị phân hóa/tăng tương phản trước khi đưa vào Tesseract; nâng mặc định rasterize từ 150 → **300 DPI**; cho phép người dùng tải gói `vie_best` (chính xác cao hơn bản `fast`).
- **RAM (+131 MB/worker):** Chỉ chạy tối đa 1–2 worker OCR đồng thời qua `JobRunner` (`estimatedMemoryMB: 160`) và gọi `worker.terminate()` khi xong.
- **Offline tuyệt đối (Luật 3):** Trên Web PWA, cho phép tải lười `traineddata` về OPFS lần đầu (kèm tiến độ rõ ràng); trên MSIX Desktop có thể nhúng sẵn `vie.traineddata` (1.59 MB) vào tài nguyên offline.

## 5. Kết luận
**Chấp nhận.** `tesseract.js@7.0.0` sạch giấy phép (Apache-2.0), rất nhanh (`~364–429 ms/trang`), gói tiếng Việt cực gọn (`1.59 MB`), nhận diện số CCCD/SĐT/STK đạt 100% trên trang sạch. Cần kết hợp deskew + 300 DPI + `vie_best` ở Phase 2B để khóa chặt KPI K4.
