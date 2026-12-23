# FILEdit — Tiến độ Triển khai (`docs/PROGRESS.md`)

> Cập nhật lần cuối: **2026-12-23** | Giai đoạn hiện tại: **ĐÓNG HOÀN TOÀN PHASE 0 (ĐÃ ĐO THẬT DOCKER ADR-003 & LIGHTHOUSE K7)**

## Tổng quan Phase 0

| Hạng mục | Nội dung | Trạng thái | Ghi chú kiểm chứng |
|---|---|---|---|
| **Chặng 1–5** | Monorepo `pnpm` + Turborepo, Tauri v2, Hono, 13 `packages/*`, font offline, full PWA/MSIX assets, UI Shell, SDK/Core/Testkit, 3 công cụ lát cắt dọc, CI (+ `rust-check`), 5 ADR đo số liệu thật | **DONE** | Mốc fixtures `a4b9be3` |
| **Fix P1-02 & P2/P3** | `ToolDescriptor` + `./manifests` không engine; xóa `catalog.ts`; `PluginRegistry` (`registerPackage`/`resolve`); nối `JobRunner`/`LicenseManager` (`maxFreeBatch: 5`); quét đệ quy `.pnpm` & `Cargo.lock`; tách CI `rust-check`; sửa `AGENTS.md` & xóa 2 file rác; test `.txt` giả `.pdf` & `initSafeSentry()`; `--text-on-accent`; i18n; NTFS reserved names | **DONE** | Commit `55d9689` + `fa1e38c` |
| **Docker ADR-003 (K3)** | Build thật `filedit-office-worker:phase0` (`1.14 GB`), sửa URL `pdfcpu` `.tar.xz` & regex guard `\blibgs([0-9]\|-common)`, quét sạch AGPL (`AGPL_CLEAN=true`), convert `.docx`/`.xlsx`/`.pptx` tiếng Việt (`:ro`) | **DONE** | `.docx` & `.pptx`: giữ đủ 6 dấu `ặ ữ ỳ ẵ Đ đ` (`qpdf --check` PASS). `.xlsx`: ghi nhận cắt chữ cột B hẹp cho Phase 3 |
| **Lighthouse K7** | Đo trực tiếp trên `http://127.0.0.1:4173/` (Lighthouse `13.9.1`, headless Chromium) | **DONE** | Perf **99** / A11y **95** / Best Practices **100** / SEO **92**, **0 external requests** |
| **Desktop Tauri & Git/GPG** | `tauri-cli 2.13.1`, `cargo check` PASS (`1.55s`); kiểm tra `git remote -v` & GPG signing key | **DONE** | GPG đã cấu hình (`6FC63AFF2EEF86FD275D741A5762FE9D1162CC51`, `gpgsign=true`); chưa gắn `git remote` |

## Kết quả Lệnh Kiểm chứng Thật (2026-12-23)

### Bộ lõi & Web (từ commit `55d9689` / `fa1e38c`)
- `pnpm lint`: **PASS** (0 errors, 0 warnings)
- `pnpm typecheck`: **PASS** (15/15 packages)
- `pnpm test`: **PASS** (6/6 files, 26/26 unit tests)
- `pnpm test:golden`: **PASS** (4/4 files, 17/17 golden tests trên `qpdf 12.4.0`, `pdftotext`, `pixelmatch`)
- `pnpm --filter web build`: **PASS** (`3.79s`, Workbox precache 46 entries = `4258.47 KiB`)
- `pnpm bundle:check`: **PASS** (**`102.60 KB` gzip** ≤ `250.00 KB` gzip)
- `pnpm license:check`: **PASS** (14 declared deps, **522 transitive `.pnpm`**, **378 `Cargo.lock` crates**, 0 vi phạm AGPL/Ghostscript/MuPDF/GPL)
- `pnpm coverage`: **3/128** công cụ Appendix A (`2.3%`, 3/3 `beta`, **100.0% Local-First**)
- `pnpm test:e2e`: **PASS** (`1 passed (6.3s)`, 100% offline, 0 external requests, 0 console errors, banner `PRO` `maxFreeBatch: 5`)
- `cargo check` (`apps/desktop/src-tauri`): **PASS** (`1.55s`) | `cargo test`: **PASS** (`2 passed; 0 failed`)

### Docker ADR-003 (đo thật trên Docker Engine `29.10.2`, `linux/amd64`)
- Image: **`filedit-office-worker:phase0`** — **`1.14 GB`** (`1,138,805,850 B`, ID `1d9c6140210f`)
- Build time: cold layer `apt-get` **`110.5 s`**, `xz-utils` + `pdfcpu v0.9.1` `.tar.xz` **`10.2 s`**, build & export cuối (cached) **`46.74 s`**
- Phiên bản thật trong image: `LibreOffice 7.4.7.2`, `qpdf 11.3.0`, `pdfcpu v0.9.1 dev`, `LittleCMS 2.14`
- Quét AGPL: **`AGPL_CLEAN=true`** (0 `gs`, 0 `mutool`, 0 `libgs[0-9]`/`libgs-common`/`mupdf`)
- Convert (mount `tests/fixtures` `:ro` → `%TEMP%`):
  - `sample_vietnamese.docx` → `21,293 B` (`5,901 ms`, PDF 1.6, 1p, `qpdf --check` PASS, **`MISSING_6: NONE`** — đủ `ặ ữ ỳ ẵ Đ đ`)
  - `sample_vietnamese.pptx` → `11,438 B` (`2,801 ms`, PDF 1.6, 1p, `qpdf --check` PASS, **`MISSING_6: NONE`** — đủ `ặ ữ ỳ ẵ Đ đ`)
  - `sample_vietnamese.xlsx` → `9,825 B` (`3,648 ms`, PDF 1.6, 1p, `qpdf --check` PASS, **lưu ý:** cột B hẹp cắt chữ thành `"Kiểm thử ti"`)
- SSIM (KPI K3): Chưa đo do chưa có bản PDF tham chiếu xuất từ Microsoft Office trong `tests/fixtures/` (Luật 5 khóa fixture); sẽ đo trên ≥ 40 tệp ở Phase 3.

### Lighthouse K7 (Lighthouse `13.9.1`, `http://127.0.0.1:4173/`)
- **Performance:** **`99`** (KPI ≥ 85) | `FCP: 0.9 s`, `LCP: 0.9 s`, `CLS: 0`, `TBT: 100 ms`, `SI: 1.8 s`
- **Accessibility:** **`95`** (KPI ≥ 95)
- **Best Practices:** **`100`**
- **SEO:** **`92`**
- **Network requests:** `25` tổng / **`0` request CDN ngoài**
- **PWA:** Lighthouse 12+ đã gỡ category `pwa` cũ; xác nhận trực tiếp `dist/manifest.webmanifest` = `true`, `dist/sw.js` = `true` (Workbox precache 46 entries).

## Tóm tắt Kết luận 5 ADR (`docs/ADR/`)
- **ADR-001 (`qpdf-wasm`):** `Chấp nhận` (`439.1 KB` gzip, AES-256 avg `48.63 ms`, Apache-2.0 / ISC)
- **ADR-002 (`pdf.js` vs `PDFium-WASM`):** `Chấp nhận` (`pdf.js` mặc định `725.9 KB` gzip, sai số `0.00 pt`; `PDFium` tải lười Phase 2/5)
- **ADR-003 (Office Docker không AGPL):** `Chấp nhận` (`1.14 GB`, `AGPL_CLEAN=true`, `.docx`/`.pptx` giữ đủ 6 dấu Việt; xử lý auto-fit `.xlsx` & đo SSIM ở Phase 3)
- **ADR-004 (`ffmpeg.wasm` LGPL):** `Thay thế` (phát hiện `@ffmpeg/core@0.12.6` chứa `--enable-gpl`/`libx264`/`libx265` dù ghi `MIT`; đã chặn cứng trong `license-check.mjs`)
- **ADR-005 (`tesseract.js` `vie`+`eng`):** `Chấp nhận` (`vie` `1.59 MB`; cần deskew + 300 DPI + `vie_best` ở Phase 2B để đạt K4)

## Thao tác tay còn lại (trên máy thật / GitHub)
1. Tạo repository GitHub remote (`git remote add origin <url>`), push 3+ commit (`a4b9be3`, `55d9689`, `fa1e38c`, commit này), bật **Branch Protection** và yêu cầu **signed commits** (GPG key cục bộ đã sẵn sàng).
2. Tự chạy thử `pnpm --filter @filedit/desktop exec tauri dev` trên máy Windows khi tắt Wi-Fi vật lý để xác nhận cửa sổ native, icon và `app_data_dir/temp`.
3. Chạy phiên **Re-Audit độc lập đọc-chỉ** cuối cùng để cập nhật `docs/AUDIT_LEDGER.md` lên **PASS** trước khi mở Phase 1.
