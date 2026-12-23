# ADR-003: Pipeline Office → PDF & Lưu trữ Docker Không AGPL (Modal / AWS Lambda Arm64)

- **Trạng thái:** `Chấp nhận` (đã xác minh `docker build` thật, quét sạch AGPL và chuyển đổi thực tế `.docx`/`.xlsx`/`.pptx` tiếng Việt!)
- **Ngày đo thật:** 2026-12-23
- **Thiết bị đo:** Windows 11 x64 (`win32`), i7-12700H, 16.9 GB RAM; Docker Engine `29.10.2` (`linux/amd64`); `qpdf 12.4.0` + `pdftotext` (Poppler 26.02.0) trên host
- **Bản thiết kế Dockerfile:** `apps/server/workers/office/Dockerfile` (tag cục bộ: `filedit-office-worker:phase0`, ID `1d9c6140210f`)

## 1. Bối cảnh
Phase 3 cần chuyển đổi Office (`docx`/`xlsx`/`pptx`/`odf`/`rtf`/`pub`) ↔ PDF, kiểm định/chuyển đổi PDF/A-1b/2b/3b/4, và chuyển đổi không gian màu CMYK FOGRA39 trên hạ tầng **$0/tháng** (Modal chính + AWS Lambda Arm64 dự phòng) mà **cấm tuyệt đối** Ghostscript / MuPDF (AGPL-3.0).

## 2. Giấy phép kiểm chứng (Luật 9)
| Thành phần trong container | Phiên bản thật trong image | Giấy phép | Kết quả kiểm chứng |
|---|---|---|---|
| LibreOffice headless (`core/writer/calc/impress`) | `7.4.7.2 40(Build:2)` | MPL-2.0 | Cách ly hoàn toàn trong Docker worker server, KHÔNG nhúng MSIX |
| `qpdf` | `11.3.0` | Apache-2.0 | CLI thay thế luồng nén/xref/mã hóa của Ghostscript |
| `liblcms2-utils` (LittleCMS2 `transicc`) | `2.14` (calc 5.1) | MIT | Chuyển đổi màu CMYK / ICC profile thay thế Ghostscript |
| `pdfcpu` | `v0.9.1 dev` (commit `1d4a5a6`, go1.23.0) | Apache-2.0 | Tải bản `.tar.xz` (đã xác minh HTTP 200 cả `x86_64` & `arm64`) |
| `openjdk-17-jre-headless` (cho `veraPDF` Phase 3) | Debian Bookworm (`17.0.21.1`) | GPL-2.0 + Classpath | Chạy CLI `veraPDF` tách biệt trong container server |
| Font Việt hợp pháp (`Noto Sans` 268 fonts, `Liberation`, `Carlito`, `Caladea`) | Debian Bookworm | OFL-1.1 / Apache-2.0 | `fc-list` xác nhận đủ `Noto Sans`, `Carlito`, `Caladea`, `Liberation Mono/Sans/Sans Narrow/Serif` |
| **Ghostscript / MuPDF** | **0** | **AGPL-3.0 (CẤM)** | Quét hậu build: **`AGPL_CLEAN=true`** (`! command -v gs && ! command -v mutool && ! dpkg -l \| grep -iE 'ghostscript\|\blibgs([0-9]\|-common)\|mupdf'`) |

> **Sửa lỗi thực nghiệm trong phiên kiểm chứng Docker (2026-12-23):**
> 1. URL tải `pdfcpu v0.9.1` đổi từ `.tar.gz` (404) sang `.tar.xz` (200) kèm đảm bảo có `xz-utils`.
> 2. Regex hard-guard `libgs` khớp nhầm `libgssapi-krb5-2` và `libgstreamer*` (không phải Ghostscript) → siết lại thành `\blibgs([0-9]|-common)` để chặn chính xác Ghostscript mà không báo giả.

## 3. Bảng số liệu đo thật (Docker Build & Office → PDF)

### 3.1 Thông số Build & Image
| Chỉ số | Giá trị đo thật | Ghi chú |
|---|---|---|
| Layer `apt-get` LibreOffice + fonts + OpenJDK (cold pull) | **110.5 s** (lần build đầu) | Tổng lần build đầu trước fix URL: `151.83 s` |
| Layer `xz-utils` + `pdfcpu v0.9.1` `.tar.xz` | **10.2 s** | Cài sạch `/usr/local/bin/pdfcpu` |
| Build hoàn chỉnh (tận dụng cache layer 2–3) + export image | **46.74 s** | `EXIT=0` |
| Dung lượng image `filedit-office-worker:phase0` | **`1.14 GB`** (`1,138,805,850 B`) | `linux/amd64` — dư ~8.8× so với trần 10 GB của AWS Lambda Arm64 |
| Quét Ghostscript / MuPDF bên trong container | **`AGPL_CLEAN=true`** | 0 `gs`, 0 `mutool`, 0 `libgs[0-9]`/`libgs-common`/`mupdf` |

### 3.2 Chuyển đổi Thực tế Fixtures Tiếng Việt (mount `:ro` → `%TEMP%`)
| Tệp đầu vào (`tests/fixtures/`) | PDF đầu ra | Thời gian (gồm cold container) | `qpdf --check` | `pdftotext -enc UTF-8` — 6 dấu `ặ ữ ỳ ẵ Đ đ` |
|---|---|---:|---|---|
| `sample_vietnamese.docx` (35,416 B) | `21,293 B` (1 trang, PDF 1.6) | **5,901 ms** | PASS (0 lỗi) | **`MISSING_6: NONE`** (19 ký tự non-ASCII — giữ đủ 6 dấu `ặ ữ ỳ ẵ Đ đ`; lưu ý nhỏ kerning `"tiế ng"`) |
| `sample_vietnamese.pptx` (28,407 B) | `11,438 B` (1 trang, PDF 1.6) | **2,801 ms** | PASS (0 lỗi) | **`MISSING_6: NONE`** (10 ký tự non-ASCII — giữ đủ 6 dấu `ặ ữ ỳ ẵ Đ đ`) |
| `sample_vietnamese.xlsx` (4,981 B) | `9,825 B` (1 trang, PDF 1.6) | **3,648 ms** | PASS (0 lỗi) | **`MISSING_6: ặ,ữ,ỳ,ẵ,Đ,đ`** — **Phát hiện thực nghiệm:** cột B mặc định của `openpyxl` hẹp nên LibreOffice Calc cắt chữ thành `"Kiểm thử ti"`. Cần auto-fit cột / scale-to-width ở Phase 3 (`xlsx2pdf`)! |

### 3.3 Trạng thái đo SSIM (KPI K3)
- **Chưa đo SSIM trong Phase 0** vì kho `tests/fixtures/` hiện chưa có bản PDF tham chiếu xuất trực tiếp từ Microsoft Word/Excel/PowerPoint (và Luật 5 cấm tự sửa/thêm vào `tests/fixtures/**`). Tuyệt đối không giả định số SSIM.
- **Kế hoạch đo SSIM thật ở Phase 3:** Thu thập ≥ 40 tệp Office thực tế (gồm bảng, biểu đồ, font Việt, multi-page) kèm bản chuẩn Microsoft Office → rasterize bằng `pdftoppm`/`pdf.js` ở 150 DPI → tính SSIM trung bình (mục tiêu **≥ 0.90**) và phân vị 10% (mục tiêu **≥ 0.80**).

### 3.4 Đánh giá tương thích Modal vs AWS Lambda Arm64
| Tiêu chí | Modal (Worker chính) | AWS Lambda Arm64 (Dự phòng #2) |
|---|---|---|
| Giới hạn Free Tier | $30 credit/tháng, 1 TiB egress | 1M req + 400,000 GB-s/tháng (~55.5h @ 2 GB RAM) |
| Giới hạn dung lượng Container | Hỗ trợ image > 1 GB linh hoạt | Tối đa **10 GB** (image đo thật **`1.14 GB`** — rất dư dả) |
| Kiến trúc CPU | `x86_64` (đã build & chạy thật) | `arm64` (Dockerfile tự chọn `pdfcpu_0.9.1_Linux_arm64.tar.xz`, đã kiểm HTTP 200) |
| Hệ thống tệp ghi | `/tmp` | Chỉ `/tmp` ghi được (user non-root `10001`, `HOME=/tmp`, `WORKDIR /tmp`) |
| Kiểm soát chi phí | Đặt **Hard Spend Limit $28–$30** | Giữ CloudWatch Log 3 ngày + **AWS Budget Alert $0.01–$1** |

## 4. Rủi ro & Giảm thiểu
- **R1 — Lệch độ rộng cột Excel (`xlsx2pdf`):** Đã phát hiện thực nghiệm ở `sample_vietnamese.xlsx` (chữ bị cắt khi độ rộng cột hẹp). → *Giảm thiểu Phase 3:* Chạy macro/script Python pre-fit column width + `fitToWidth=1` hoặc bộ lọc xuất PDF của LibreOffice Calc trước khi render.
- **Kerning text extract `.docx` (`"tiế ng"`):** Chỉ xảy ra khi trích xuất text bằng `pdftotext` từ glyph subset LibreOffice; cần kiểm tra trực quan khi đo SSIM Phase 3.
- **Cảnh báo `javaldx`:** Vô hại khi chỉ convert PDF; Java 17 chỉ cần khi kích hoạt `veraPDF` cho `pdf2pdfa`.

## 5. Kết luận
**Chấp nhận.** Image `filedit-office-worker:phase0` đã build thật thành công (**`1.14 GB`**), sạch **100% Ghostscript/MuPDF** (`AGPL_CLEAN=true`), giữ trọn **6/6 dấu tiếng Việt `ặ ữ ỳ ẵ Đ đ`** trên `.docx` và `.pptx`. Ghi nhận thêm yêu cầu auto-fit cột cho `xlsx2pdf` và kế hoạch đo SSIM ≥ 0.90 ở Phase 3.
