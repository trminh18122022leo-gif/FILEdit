# ADR-003: Pipeline Office → PDF & Lưu trữ Docker Không AGPL (Modal / AWS Lambda Arm64)

- **Trạng thái:** `Chấp nhận` (kèm hạng mục xác minh build Docker thực tế ở cổng sau Phase 0)
- **Ngày đánh giá:** 2026-12-22
- **Thiết bị hiện tại:** Windows 11 x64 (`win32`), i7-12700H, 16.9 GB RAM; `qpdf 12.4.0` có sẵn; **Docker Desktop Linux daemon hiện đang dừng** (`npipe:////./pipe/dockerDesktopLinuxEngine` không khả dụng).
- **Bản thiết kế Dockerfile:** `apps/server/workers/office/Dockerfile`

## 1. Bối cảnh
Phase 3 cần chuyển đổi Office (`docx`/`xlsx`/`pptx`/`odf`/`rtf`/`pub`) ↔ PDF, kiểm định/chuyển đổi PDF/A-1b/2b/3b/4, và chuyển đổi không gian màu CMYK FOGRA39 trên hạ tầng **$0/tháng** (Modal chính + AWS Lambda Arm64 dự phòng) mà **cấm tuyệt đối** Ghostscript / MuPDF (AGPL-3.0).

## 2. Giấy phép kiểm chứng (Luật 9)
| Thành phần trong container | Phiên bản | Giấy phép | Cơ chế cách ly |
|---|---|---|---|
| LibreOffice headless (`core/writer/calc/impress`) | Debian Bookworm | MPL-2.0 | Cách ly hoàn toàn trong Docker worker server, KHÔNG nhúng MSIX |
| `qpdf` | Debian / 12.4.0 | Apache-2.0 | CLI / thay thế luồng nén, sửa xref, mã hóa của Ghostscript |
| `liblcms2-utils` (LittleCMS2 `transicc`) | Debian Bookworm | MIT | Chuyển đổi màu CMYK / ICC profile thay thế Ghostscript |
| `pdfcpu` | `v0.9.1` | Apache-2.0 | Xử lý, validation, metadata, thao tác trang PDF |
| `veraPDF` (Java 17 runtime sẵn có) | Phase 3 | MPL-2.0 / GPL-3.0 | Chạy tiến trình CLI độc lập trong container server |
| Bộ font Việt hợp pháp (`fonts-noto-core`, `fonts-liberation`, `fonts-crosextra-carlito`, `fonts-crosextra-caladea`) | Debian | OFL-1.1 / Apache-2.0 | Thay thế Arial/Calibri/Times New Roman hợp pháp, giữ dấu Việt |
| **Ghostscript / MuPDF** | **CẤM** | **AGPL-3.0** | Dockerfile có bước `RUN ! command -v gs && ! command -v mutool && ! dpkg -l | grep -iE 'ghostscript|libgs|mupdf'` ép build FAIL nếu lọt vào |

## 3. Bảng số liệu đo thật tại Phase 0 & Đánh giá nền tảng
Fixtures Office tiếng Việt đã tạo và khóa SHA-256 tại `tests/fixtures/`:

| Tệp mẫu | Kích thước | Ghi chú |
|---|---|---|
| `sample_vietnamese.docx` | **35,416 B** | Dấu tổ hợp `ặ ữ ỳ ẵ Đ đ` |
| `sample_vietnamese.xlsx` | **4,981 B** | Sheet tiếng Việt, dữ liệu bảng |
| `sample_vietnamese.pptx` | **28,407 B** | Slide tiêu đề & nội dung tiếng Việt |
| `qpdf 12.4.0` baseline cục bộ | Đã cài & xác minh | Chạy 100% golden test (`--check`, `--json`, `--show-encryption`) |

> **Ghi nhận trung thực về Docker daemon:** Docker CLI đã cài trên máy nhưng dịch vụ Docker Desktop Linux daemon chưa khởi chạy lúc kiểm thử, do đó Phase 0 chưa đo được kích thước image thực tế sau `docker build` và điểm SSIM thật. Việc chạy `docker build` & đo SSIM ≥ 0.90 (KPI K3) được đưa vào **cổng kiểm sau Phase 0 (trên InstaBox / Docker Linux)** trước khi bắt đầu Phase 3.

### Đánh giá tương thích Modal vs AWS Lambda Arm64
| Tiêu chí | Modal (Worker chính) | AWS Lambda Arm64 (Dự phòng #2) |
|---|---|---|
| Giới hạn Free Tier | $30 credit/tháng, 1 TiB egress | 1M req + 400,000 GB-s/tháng (~55.5h @ 2 GB RAM) |
| Giới hạn dung lượng Container | Hỗ trợ image lớn (>1 GB) linh hoạt | Tối đa **10 GB** (đủ thoải mái cho LibreOffice + JVM veraPDF ~1.1–1.5 GB ước lượng) |
| Kiến trúc CPU | x86_64 mặc định | `arm64` (Dockerfile tự chọn binary `pdfcpu_Linux_arm64` qua `dpkg --print-architecture`) |
| Hệ thống tệp ghi | `/tmp` | Chỉ `/tmp` ghi được (Dockerfile đặt `HOME=/tmp`, `WORKDIR /tmp`, user non-root `10001`) |
| Kiểm soát chi phí | Đặt **Hard Spend Limit $28–$30** | Giữ CloudWatch Log 3 ngày + **AWS Budget Alert $0.01–$1** |

## 4. Rủi ro & Giảm thiểu
- **R1 — Lệch font / bảng tiếng Việt khi Office → PDF:** Đã cài `carlito` (tương thích metric Calibri), `caladea` (Cambria), `liberation` (Arial/Times), `noto-core` (đầy đủ dấu Việt). Đo SSIM thật ≥ 0.90 trên tập ≥ 40 tệp mẫu ở Phase 3.
- **Kích thước container & cold start JVM (`veraPDF`):** Chỉ dùng Java JRE headless khi chạy job `pdf2pdfa`/`validate-pdfa`. LibreOffice cold start tách riêng profile `/tmp`.
- **Chưa chạy `docker build` trên host Phase 0:** Chạy kiểm chứng thực tế trên Docker / InstaBox ở cổng hậu Phase 0.

## 5. Kết luận
**Chấp nhận.** Kiến trúc `LibreOffice (MPL-2.0) + qpdf (Apache-2.0) + LittleCMS2 (MIT) + pdfcpu (Apache-2.0) + veraPDF` loại bỏ hoàn toàn Ghostscript/MuPDF (AGPL-3.0), tương thích tốt với cả Modal và AWS Lambda Arm64 với cấu hình non-root `/tmp`.
