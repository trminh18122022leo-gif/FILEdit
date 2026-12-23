# FILEdit — Tiến độ Triển khai (`docs/PROGRESS.md`)

> Cập nhật lần cuối: **2026-12-22** | Giai đoạn hiện tại: **HOÀN THÀNH PHASE 0 (chờ Audit Độc lập đọc-chỉ — Luật 7)**

## Tổng quan 5 Chặng Phase 0

| Chặng | Nội dung | Trạng thái | Ghi chú kiểm chứng |
|---|---|---|---|
| **Chặng 1** | Monorepo `pnpm` + Turborepo, TS strict, ESLint, Prettier, Vitest, Playwright, `apps/web`, `apps/desktop` (Tauri v2), `apps/server` (Hono), 13 `packages/*` | **DONE** | `pnpm install` sạch (0 xung đột), `cargo check` + `cargo test` PASS (2/2 Rust tests `storage.rs`) |
| **Chặng 2** | Font 100% offline, full Visual Assets PWA/MSIX, `tokens.css`, UI Shell (Bento Minimal Home, `Ctrl+K`, Privacy Bar, `/dev/font-check`) | **DONE** | `tauri icon` + `sharp` assets verified exact px; 4 ảnh chụp Playwright đã rà soát trực quan (0 overlap, 0 CDN font) |
| **Chặng 3** | `plugin-sdk` (Zod validator + auto form descriptors), `core` (Registry, JobRunner, WorkerPool, FileStore OPFS/IDB/Tauri, Security Guard, Safe Sentry, LicenseManager), `testkit` + `tests/fixtures/manifest.json` | **DONE** | 22/22 unit tests PASS; 11 fixture khóa SHA-256 nguyên vẹn |
| **Chặng 4** | 3 công cụ lát cắt dọc (`pdf.merge`, `pdf.rotate`, `security.protect` AES-256 qua `qpdf-wasm` trong Web Worker), Floating Progress Pill, `"Tiếp tục với..."`, CI GitHub Actions 6 job | **DONE** | 17/17 golden tests PASS (`qpdf 12.4.0`, `pdftotext`, `pixelmatch`); E2E offline 100% PASS (0 request ngoài, 0 lỗi console); initial JS **100.28 KB gzip** (≤ 250 KB) |
| **Chặng 5** | 5 ADR đo số liệu thật tại `docs/ADR/` + Dockerfile không AGPL (`apps/server/workers/office/Dockerfile`) | **DONE** | 5 ADR đầy đủ bảng số liệu thật, giấy phép, rủi ro & kết luận rõ ràng |

## Kết quả Lệnh Kiểm chứng Thật (2026-12-22)

- `pnpm lint`: **PASS** (0 errors, 0 warnings)
- `pnpm typecheck`: **PASS** (15/15 packages)
- `pnpm test`: **PASS** (5/5 files, 22/22 unit tests)
- `pnpm test:golden`: **PASS** (4/4 files, 17/17 golden tests trên `qpdf 12.4.0`, `pdftotext`, `pixelmatch`)
- `pnpm --filter web build`: **PASS** (3.79s, Workbox precache 46 entries = 4,249.14 KiB)
- `pnpm bundle:check`: **PASS** (`100.28 KB` gzip ≤ `250.00 KB` gzip)
- `pnpm license:check`: **PASS** (14 production deps scanned, 0 vi phạm AGPL/Ghostscript/MuPDF/GPL, đã sinh `THIRD_PARTY_NOTICES.txt`)
- `pnpm coverage`: **3/128** công cụ Appendix A (`2.3%`, 3/3 `beta`, **100.0% Local-First** — K2)
- `pnpm test:e2e`: **PASS** (100% offline, 0 external requests, 0 console errors, COOP/COEP `same-origin`/`require-corp`, 3 công cụ chạy thật qua Web Worker + tải file `%PDF-` hợp lệ)
- `cargo check` & `cargo test` (`apps/desktop/src-tauri`): **PASS** (2/2 Rust tests `storage.rs`, cấm `current_dir()`, không cài `tauri-plugin-updater`)

## Tóm tắt Kết luận 5 ADR (`docs/ADR/`)

| ADR | Công nghệ | Số liệu thật nổi bật | Kết luận |
|---|---|---|---|
| **ADR-001** | `@neslinesli93/qpdf-wasm` (`0.3.1`) | `1,303 KB` raw / **`439.1 KB` gzip**, cold init `23.31 ms`, AES-256 avg `48.63 ms`, `--check` avg `34.90 ms`, RSS `+4.08 MB` | **`Chấp nhận`** |
| **ADR-002** | `pdfjs-dist` (`6.5.438`) vs `@embedpdf/pdfium` (`2.15.1`) | `pdf.js`: `725.9 KB` gzip tổng, bbox sai số `0.00 pt` trên dấu Việt & CCCD, load+text `91.44 ms`. `PDFium`: `2,097.7 KB` gzip (2.9× nặng hơn), init `21.28 ms` | **`Chấp nhận`** (`pdf.js` mặc định + `PDFium` tải lười Phase 2/5) |
| **ADR-003** | Office Docker không AGPL (`LibreOffice` + `qpdf` + `LittleCMS2` + `pdfcpu` + `veraPDF`) | Fixture `.docx` 35.4 KB / `.xlsx` 5.0 KB / `.pptx` 28.4 KB; guard cấm `gs`/`mutool`; Docker daemon cục bộ đang dừng → test build thực tế trên InstaBox/Docker ở cổng hậu Phase 0 | **`Chấp nhận`** |
| **ADR-004** | `ffmpeg.wasm` (`@ffmpeg/core@0.12.6`) | `30.64 MB` raw / `9.78 MB` gzip; phát hiện **`--enable-gpl`**, **`libx264`**, **`libx265`** bên trong binary dù `package.json` ghi `MIT`! Chốt ngưỡng client ≤ 25 MB video / ≤ 50 MB audio | **`Thay thế`** (CẤM prebuilt npm; tự build LGPL `--disable-gpl` + Desktop WMF + Server LGPL) |
| **ADR-005** | `tesseract.js` (`7.0.0`, `vie`+`eng`) | `vie`: `1.59 MB`, `eng`: `4.96 MB`; init `1,952 ms`; RSS `50 → 181 MB`; scan nghiêng 4° CER **`13.16%`**; trang Việt sạch (200 DPI) CER **`8.57%`** (số CCCD/SĐT/STK đúng 100%) | **`Chấp nhận`** (cần deskew + 300 DPI + `vie_best` ở Phase 2B) |

## Ghi nhận Kỹ thuật & Rủi ro Còn lại
1. **Docker Desktop daemon đang tắt trên máy dev:** Chưa chạy `docker build` thực tế và chưa đo SSIM Office → PDF thật (ADR-003). Cần xác minh trên InstaBox / Docker trước Phase 3.
2. **Tài nguyên `assets/` gốc:** `assets/logo.svg` là SVG XML chuẩn 512×512; 4 file còn lại (`wide-tile.svg`, `dropzone-empty.svg`, `logo-wordmark.svg`, `tray-icon-mono.svg`) mang magic bytes PNG (`89 50 4E 47`). Không chỉnh sửa `assets/` gốc; `build-extra-assets.mjs` đọc `Buffer` cho `sharp` và UI dùng vector XML thuần trong `packages/ui/src/assets/`.
3. **MSIX Packaging Target trong Tauri v2:** `tauri.conf.json` schema hiện nhận `"targets": ["msi"]` (chưa hỗ trợ literal `"msix"` trong Tauri CLI v2.13). Đã sinh đủ bộ icon MSIX (`Square44x44Logo`, `Square150x150Logo`, `Wide310x150Logo`, `StoreLogo`); khi phát hành thực tế sẽ đóng gói MSIX bằng `AppxManifest.xml` / Windows SDK `MakeAppx` (không tự chạy build production theo Luật 8).
4. **Cảnh báo Vite về `fs`/`path`/`crypto` trong `qpdf.js`:** Benign (chỉ thuộc nhánh Node của Emscripten wrapper; đã chạy sạch 100% offline trong Web Worker Chromium).
5. **OCR tiếng Việt (ADR-005):** Bản `fast` không deskew đạt CER 8.57% (sạch) / 13.16% (nghiêng 4°), chưa đạt KPI K4 (≤ 5% / ≤ 12%). Sẽ giải quyết ở Phase 2B bằng deskew `OpenCV.js`, 300 DPI và gói `vie_best`.
6. **FFmpeg GPL trap (ADR-004):** Đã chặn cứng `@ffmpeg/core@` trong `scripts/license-check.mjs`; Phase 3 bắt buộc tự compile LGPL `--disable-gpl`.
7. **Cần Audit Độc lập đọc-chỉ (Luật 7):** Hoàn tất phiên kiểm toán read-only cuối Phase 0 trước khi mở Phase 1.
