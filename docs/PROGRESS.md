# FILEdit — Tiến độ Triển khai (`docs/PROGRESS.md`)

> Cập nhật lần cuối: **2026-12-28** | Giai đoạn hiện tại: **PHASE 2 — ĐÃ HOÀN TẤT CỤM 1 (46/128 CÔNG CỤ `beta`, 100% LOCAL-FIRST) — CHỜ COMMIT & CỤM 2 (Luật 12)**

## Tổng quan Phase 1 (v0.5)

| Cụm | Nội dung | Trạng thái | Ghi chú kiểm chứng |
|---|---|---|---|
| **Cụm 1 (13 mới + 2 Phase 0)** | Tổ chức PDF & Dàn trang in (`assemble`, `split` 4 chế độ, `remove-pages`, `extract-pages`, `organize`, `remove-blank`, `crop`, `resize`, `nup`, `booklet`, `poster`, `split-half`, `print-wizard`, cùng `merge`, `rotate`) | **DONE (`beta`)** | 16/16 golden test PASS trên `qpdf 12.4.0` / `pdftotext` / `pdftoppm` |
| **Cụm 2 (16 mới)** | Đánh dấu, Cấu trúc, Màu sắc & Sáng tạo cục bộ (`page-numbers`, `watermark`, `header-footer`, `overlay`, `bookmarks` + Mục lục bấm được, `metadata`, `flatten`, `rasterize`, `write`, `qr-code`, `photo-collage`, `card-maker`, `optimize.grayscale` 8-bit, `optimize.bw-1bit` 1-bit, `optimize.invert`, `optimize.page-color`) | **DONE (`beta`)** | 100% golden test PASS (`qpdf --json` xác nhận `/DeviceGray` 8-bit & 1-bit, `/Outlines`, `/Link`, xóa `/AcroForm`) |
| **Cụm 3 (11 mới + 1 Phase 0)** | Ảnh ↔ PDF, XPS/OXPS (đối trọng PDF X), Bảo mật cơ bản (`img2pdf`, `pdf2img` đa trang TIFF, `extract-images` giữ ASCII85/DCTDecode/FlateDecode, `xps2pdf` chống Zip Slip `/` & `\`, `txt2pdf`, `md2pdf`, `unlock`, `password-gen` WebCrypto, `optimize.repair` trên `sample_corrupted_xref.pdf`, `sign.simple`, `search-multi`, cùng `security.protect`) | **DONE (`beta`)** | 100% golden test PASS; khôi phục thành công `sample_corrupted_xref.pdf` (3 trang sạch `qpdf --check`); chặn Zip Slip cả POSIX & Windows |
| **Cụm 4 (Windows 11 Native & Continuity)** | `apps/desktop`: MSIX `AppxManifest.xml` (`FileTypeAssociations` `.pdf`/`.xps`/`.oxps` + Windows 11 Native Context Menu), `atomic_save_file` (`Ctrl+S`), `copy_files_to_clipboard` (`CF_HDROP`), `capture_screen` (đa màn hình / All Screens → PNG/PDF), `get_launch_files`. Web & Desktop chung: `TaskHistoryStore` (xóa 1 click), `PresetStore`, thanh `"Tiếp tục với..."` | **DONE** | `cargo check` PASS, `cargo test` **5/5 PASS**, 0 ghi `process.cwd()` |
| **Cụm 5 (Free/Pro & Kiểm chứng)** | Trang `/pricing` (2 gói Free/Pro × 3 chu kỳ `49k`/`129k`/`349k đ` / `$4.99`/`$12.99`/`$35.99`), nhãn `PRO` công khai trước khi mở, 0 nút thanh toán giả, `LicenseManager` + `MsStoreIapProvider` + `WebLicenseKeyProvider` (ECDSA P-256 offline) | **DONE** | Unit test ECDSA P-256 PASS (valid/tampered/expired/malformed); E2E 12 luồng offline **PASS**; Lighthouse **Perf 100 / A11y 95 / PWA 100** |

## Kết quả Lệnh Kiểm chứng Thật (2026-12-23)

- `pnpm lint`: **PASS** (0 errors, 0 warnings)
- `pnpm typecheck`: **PASS** (15/15 packages)
- `pnpm test`: **PASS** (9/9 test files, **35/35** unit tests — gồm `presets.test.ts`, `license.test.ts`, `security-phase1.test.ts`)
- `pnpm test:golden`: **PASS** (10/10 test files, **63/63** golden & invariant tests trên `qpdf 12.4.0`, `pdftotext`, `pdftoppm`, `sharp`, `pixelmatch`, và checksum 50 fixtures Phase 1)
- `pnpm --filter web build`: **PASS** (`5.08s`, Workbox precache **65 entries = 7910.86 KiB** gồm full font offline + `qpdf.wasm` + `pdf.worker.min.mjs` + `standard_fonts/`)
- `pnpm bundle:check`: **PASS** (**`126.20 KB` gzip** ≤ `250.00 KB` gzip)
- `pnpm license:check`: **PASS** (22 declared deps, **623 transitive `.pnpm`**, **390 `Cargo.lock` crates**, 0 vi phạm AGPL/Ghostscript/MuPDF/GPL; đã cập nhật `THIRD_PARTY_NOTICES.txt`)
- `pnpm coverage`: **43/128** công cụ Appendix A (`33.6%`), **43/43 `beta`**, **100.0% Local-First**
- `pnpm bench` (2 lần liên tiếp với `node --expose-gc --import tsx`): **PASS 2/2**
  - Lần 1: `merge 100p`: **`123.3 ms`** | `split 300p`: **`91.5 ms`** | `watermark 100p`: **`143.8 ms`** | 20× run+cancel: **`Live +0.06% (+0.0 MB) | Heap +0.10% | Ext 16.9→16.9 MB | RSS +1.40%`** (**PASS**)
  - Lần 2: `merge 100p`: **`124.3 ms`** | `split 300p`: **`107.8 ms`** | `watermark 100p`: **`95.3 ms`** | 20× run+cancel: **`Live +0.03% (+0.0 MB) | Heap +0.06% | Ext 16.9→16.9 MB | RSS +1.15%`** (**PASS**)
- `pnpm test:e2e`: **PASS** (`1 passed (15.9s)` — test execution `13.8s`, **12 luồng offline** gồm `merge → page-numbers (La Mã) → download` và assert `localStorage` sạch mật khẩu sau khi lưu Preset, **0 external requests**, **0 console errors**)
- `node scripts/run-lighthouse.mjs` (lưu JSON tại `docs/audit/lighthouse-phase1.json`): **PASS**
  - **Performance:** **`100`** (`FCP: 0.9 s`, `LCP: 0.9 s`, `CLS: 0.002`, `TBT: 10 ms`)
  - **Accessibility:** **`95`** (≥ 95)
  - **Best Practices:** **`100`**
  - **SEO:** **`92`**
  - **PWA Readiness:** **`100`** (manifest + SW + icon 192/512/maskable + start_url)
  - **Network requests:** `26` tổng / **`0` request CDN ngoài**
- `cargo check` & `cargo test` (`apps/desktop/src-tauri`): **PASS** (`5 passed; 0 failed`)
- **Luật 5 (Khóa fixtures Phase 0):** `git diff a4b9be3 -- tests/fixtures/manifest.json tests/fixtures/sample_*` → **EMPTY** (100% nguyên vẹn). Tổng kho fixtures: **11 (Phase 0) + 50 (Phase 1) = 61 fixtures sạch**.

## Bảng Đầy đủ 43 Công cụ Phase 1

| # | Tool ID | Gói | Trạng thái | Fixtures tiêu biểu | Golden | Ghi chú / Bench |
|---:|---|---|---|---|---|---|
| 1 | `pdf.merge` | `tools-pdf` | `beta` | `sample_vietnamese_redact.pdf`, `sample_scanned_skewed.pdf`, `sample_corrupted_xref.pdf` | PASS (`merge.golden.test.ts`) | **124.5 ms / 100p** |
| 2 | `pdf.assemble` | `tools-pdf` | `beta` | `sample_vietnamese_redact.pdf`, `photo_1.jpg`, `photo_3.png` | PASS (`cluster1.golden.test.ts`) | Mix PDF + Ảnh |
| 3 | `pdf.split` | `tools-pdf` | `beta` | `vn_bookmarked_6p.pdf`, `vn_with_blanks_5p.pdf`, `heavy_12p_for_size_split.pdf` | PASS (`cluster1.golden.test.ts`) | 4 chế độ; **92.1 ms / 300p** |
| 4 | `pdf.remove-pages` | `tools-pdf` | `beta` | `vn_bookmarked_6p.pdf` | PASS (`cluster1.golden.test.ts`) | Chặn xóa hết trang |
| 5 | `pdf.extract-pages` | `tools-pdf` | `beta` | `vn_bookmarked_6p.pdf` | PASS (`cluster1.golden.test.ts`) | Gộp / tách riêng |
| 6 | `pdf.organize` | `tools-pdf` | `beta` | `vn_4p_even.pdf` | PASS (`cluster1.golden.test.ts`) | Sắp xếp/nhân bản/xoay |
| 7 | `pdf.rotate` | `tools-pdf` | `beta` | `sample_vietnamese_redact.pdf`, `sample_corrupted_xref.pdf` | PASS (`rotate.golden.test.ts`) | 90/180/270° |
| 8 | `pdf.remove-blank` | `tools-pdf` | `beta` | `vn_with_blanks_5p.pdf` | PASS (`cluster1.golden.test.ts`) | Ngưỡng `0.9995` @ 72 DPI |
| 9 | `pdf.crop` | `tools-pdf` | `beta` | `vn_wide_margins.pdf` | PASS (`cluster1.golden.test.ts`) | Tự dò lề trắng |
| 10 | `pdf.resize` | `tools-pdf` | `beta` | `vn_4p_even.pdf` | PASS (`cluster1.golden.test.ts`) | A3/A4/A5/Letter/Custom |
| 11 | `pdf.nup` | `tools-pdf` | `beta` | `batch_sample_1..4.pdf` | PASS (`cluster1.golden.test.ts`) | 2/4/9/16 + Combine first |
| 12 | `pdf.booklet` | `tools-pdf` | `beta` | `vn_3p_odd.pdf` | PASS (`cluster1.golden.test.ts`) | Tự bù bội số 4 |
| 13 | `pdf.poster` | `tools-pdf` | `beta` | `vn_poster_1p.pdf` | PASS (`cluster1.golden.test.ts`) | Overlap + cut marks |
| 14 | `pdf.split-half` | `tools-pdf` | `beta` | `vn_book_spread_landscape.pdf` | PASS (`cluster1.golden.test.ts`) | Cắt đôi sách scan |
| 15 | `pdf.print-wizard` | `tools-pdf` | `beta` | `vn_3p_odd.pdf` | PASS (`cluster1.golden.test.ts`) | 2 bước lẻ/chẵn |
| 16 | `pdf.page-numbers` | `tools-pdf` | `beta` | `vn_4p_even.pdf` | PASS (`cluster2-3.golden.test.ts`) | Arabic/Roman/Alpha/Bates |
| 17 | `pdf.watermark` | `tools-pdf` | `beta` | `vn_4p_even.pdf` | PASS (`cluster2-3.golden.test.ts`) | `{name}/{date}/{time}`; **139.3 ms / 100p** |
| 18 | `pdf.header-footer` | `tools-pdf` | `beta` | `vn_4p_even.pdf` | PASS (`cluster2-3.golden.test.ts`) | `{NUM}/{CNT}` 6 vị trí |
| 19 | `pdf.overlay` | `tools-pdf` | `beta` | `vn_4p_even.pdf`, `letterhead_overlay.pdf` | PASS (`cluster2-3.golden.test.ts`) | Dưới/trên nền PDF |
| 20 | `pdf.bookmarks` | `tools-pdf` | `beta` | `vn_4p_even.pdf` | PASS (`cluster2-3.golden.test.ts`) | `/Outlines` + TOC `/Link` |
| 21 | `pdf.metadata` | `tools-pdf` | `beta` | `vn_metadata_dirty.pdf` | PASS (`cluster2-3.golden.test.ts`) | Sửa / xóa sạch Info+XMP |
| 22 | `pdf.flatten` | `tools-pdf` | `beta` | `vn_acroform_fields.pdf` | PASS (`cluster2-3.golden.test.ts`) | Phẳng `/AcroForm` |
| 23 | `pdf.rasterize` | `tools-pdf` | `beta` | `sample_vietnamese_redact.pdf` | PASS (`cluster2-3.golden.test.ts`) | 0 text còn lại |
| 24 | `pdf.write` | `tools-pdf` | `beta` | Zero-input generator | PASS (`cluster2-3.golden.test.ts`) | Thư/Báo giá/CV Việt |
| 25 | `pdf.qr-code` | `tools-pdf` | `beta` | `logo_sample.png` | PASS (`cluster2-3.golden.test.ts`) | URL/WiFi/VietQR + logo |
| 26 | `pdf.photo-collage` | `tools-pdf` | `beta` | `photo_7.png` | PASS (`cluster2-3.golden.test.ts`) | Grid 1–30 + ảnh thẻ 3×4/4×6 |
| 27 | `pdf.card-maker` | `tools-pdf` | `beta` | `sample_recipients.csv` | PASS (`cluster2-3.golden.test.ts`) | Cong chữ + bleed/cut + CSV |
| 28 | `pdf.extract-images` | `tools-pdf` | `beta` | `vn_embedded_images.pdf` | PASS (`cluster2-3.golden.test.ts`) | ASCII85 + DCT/Flate gốc |
| 29 | `pdf.search-multi` | `tools-pdf` | `beta` | `search_doc_alpha/beta/gamma.pdf` | PASS (`cluster2-3.golden.test.ts`) | Hoa/thường, nguyên từ, không dấu |
| 30 | `optimize.grayscale` | `tools-optimize` | `beta` | `vn_color_chart.pdf` | PASS (`optimize.golden.test.ts`) | `/DeviceGray` 8-bit |
| 31 | `optimize.bw-1bit` | `tools-optimize` | `beta` | `vn_color_chart.pdf` | PASS (`optimize.golden.test.ts`) | `/BitsPerComponent 1` |
| 32 | `optimize.invert` | `tools-optimize` | `beta` | `vn_color_chart.pdf` | PASS (`optimize.golden.test.ts`) | Đảo màu nền tối |
| 33 | `optimize.page-color` | `tools-optimize` | `beta` | `vn_color_chart.pdf` | PASS (`optimize.golden.test.ts`) | Nhân màu nền giấy ấm |
| 34 | `optimize.repair` | `tools-optimize` | `beta` | `sample_corrupted_xref.pdf`, `corrupted_xref_complete.pdf` | PASS (`optimize.golden.test.ts`) | Khôi phục 3p & 6p sạch |
| 35 | `convert.img2pdf` | `tools-convert` | `beta` | `photo_1.jpg`, `photo_3.png`, `photo_4.webp`, `sample_diagram.svg` | PASS (`convert.golden.test.ts`) | + Combine files first |
| 36 | `convert.pdf2img` | `tools-convert` | `beta` | `vn_3p_odd.pdf` | PASS (`convert.golden.test.ts`) | PNG/JPG/WEBP/TIFF đa trang |
| 37 | `convert.xps2pdf` | `tools-convert` | `beta` | `sample_vietnamese.xps/.oxps`, `malicious_zipslip_*.xps` | PASS (`convert.golden.test.ts`) | Chặn Zip Slip `/` & `\` |
| 38 | `convert.txt2pdf` | `tools-convert` | `beta` | `sample_vietnamese_bom.txt` | PASS (`convert.golden.test.ts`) | UTF-8 + BOM |
| 39 | `convert.md2pdf` | `tools-convert` | `beta` | `sample_vietnamese.md` | PASS (`convert.golden.test.ts`) | Bảng GFM, code Courier |
| 40 | `security.protect` | `tools-security` | `beta` | `sample_vietnamese_redact.pdf` | PASS (`protect.golden.test.ts`) | AES-256 R=6, 7 quyền |
| 41 | `security.unlock` | `tools-security` | `beta` | `sample_encrypted_aes256.pdf` | PASS (`security.golden.test.ts`) | `qpdf-wasm` giải mã cục bộ |
| 42 | `security.password-gen` | `tools-security` | `beta` | Zero-input generator | PASS (`security.golden.test.ts`) | WebCrypto `getRandomValues` |
| 43 | `sign.simple` | `tools-security` | `beta` | `vn_4p_even.pdf`, `signature_sample.png` | PASS (`security.golden.test.ts`) | Vẽ tay/gõ/ảnh PNG |

## Khắc phục Cổng Re-Audit Phase 1 (2026-12-24)

| ID | Mức độ | Khắc phục đã triển khai | Bằng chứng kiểm chứng |
|---|---|---|---|
| **`P0-P1-01`** | **P0** | Lọc bỏ sâu (strip) mọi trường nhạy cảm (`password`, `userPassword`, `ownerPassword`, `wifiPassword`, `passphrase`, `secret`, `token`, `apiKey`, `privateKey`, `pin`, và mọi `field.kind === "password"`) trong cả `ToolWorkspace.tsx` và `PresetStore` (`saveDefault`, `saveNamed`, và tự làm sạch preset cũ trong `load()`). Sửa thêm `ToolWorkspace` key để lưu preset không làm mất state form đang nhập. | `packages/core/src/__tests__/presets.test.ts` (3/3 PASS) + E2E FLOW 9 assert `localStorage` sạch mật khẩu |
| **`P1-P1-02`** | **P1** | Root cause: `tsx/dist/cli.mjs` chạy child process làm mất cờ `--expose-gc` (`globalThis.gc === undefined`). Chuyển `package.json` sang `"bench": "node --expose-gc --import tsx scripts/bench-phase1.ts"`, bắt buộc assert `typeof gc === "function"`, siết ngưỡng **cả Live, Heap và RSS đều `<= +10.00%`**. Bổ sung terminate/reset Worker khi `handleCancel`, dọn output refs & orphan OPFS/`TauriFileStore` khi khởi động/đổi tool/`beforeunload`, và `try/finally` cho `revokeObjectURL`. | **Lần 1:** `Live +0.06% (+0.0 MB) \| Heap +0.10% \| Ext 16.9→16.9 MB \| RSS +1.40%` (**PASS**)<br>**Lần 2:** `Live +0.03% (+0.0 MB) \| Heap +0.06% \| Ext 16.9→16.9 MB \| RSS +1.15%` (**PASS**) |
| **`P1-P1-01`** | **P1** | Tách đúng 2 commit sạch: Commit 1 chỉ `tests/fixtures/phase1/`, Commit 2 mã nguồn Phase 1 + bản sửa P0/P1/P2/P3. | Xem `git log -n 3 --oneline` & `git status` sạch |
| `P2-04` | P2 | Bổ sung đầy đủ văn bản **Luật 12** & mục **Phân tách Vai trò: Builder vs. Auditor** đồng bộ 100% giữa `AGENTS.md` và `CLAUDE.md`. | `AGENTS.md` = `CLAUDE.md` |
| `P2-P1-02` | P2 | `App.tsx` dọn tệp tạm OPFS/`TauriFileStore` khi mount, khi `beforeunload`, khi `handleCancel`, khi chạy job mới và khi chuyển tool/về Home; `OpfsFileStore.clear()` quét cả tệp mồ côi trong thư mục OPFS. | `apps/web/src/App.tsx`, `packages/core/src/file-store.ts` |
| `P2-P1-03` | P2 | Đọc `get_launch_files` trên Desktop khi khởi động và truyền `sourcePathRef.current` vào `saveQuickAtomic` khi bấm `Ctrl+S`. | `apps/web/src/App.tsx` |
| `P2-P1-04` | P2 | Bổ sung chuỗi liền `pdf.merge → pdf.page-numbers (La Mã) → download` kiểm tra magic `%PDF-` và assert `localStorage` sạch mật khẩu sau khi bấm lưu preset trên `security.protect`. | `pnpm test:e2e`: **1 passed (13.8s)**, 0 console errors, 0 external requests |
| `P3-P1-01` | P3 | Cập nhật `plannedCount` nhóm *Edit & Forms* trong `BentoHome.tsx` từ `10` → `22` (không còn `12/10`). | `packages/ui/src/components/BentoHome.tsx` |
| `P3-P1-03` | P3 | Bỏ nhánh `process.cwd()` trong `packages/tools-pdf/src/shared/fonts.ts`, chỉ dùng `import.meta.url`. | `packages/tools-pdf/src/shared/fonts.ts` |

## Phase 2 — Cụm 1: Trình soạn Canvas 60fps, Annotation & Sửa chữ mức 1 (2026-12-28)

| # | Tool ID | Gói | Trạng thái | Spec | Fixtures mới (`tests/fixtures/phase2/`) | Kiểm chứng thật |
|---:|---|---|---|---|---|---|
| 44 | `edit.editor` | `tools-pdf` + `apps/web` | `beta` | `docs/tools/edit.editor.md` | `vn_editor_3p.pdf`, `perf_100pages.pdf`, `fake_editor_invalid.pdf` | Konva 60fps (`72.51 kB` gzip lazy chunk) + `pdfjs-dist` nền + `BeVietnamPro`/`NotoSans` TTF subset (OFL-1.1); 12 loại đối tượng (xoay tự do chữ nhật/tròn/đường/mũi tên/con dấu); Command Pattern Undo/Redo **60/100 bước**; OPFS autosave **10s** + khôi phục sau reload; `qpdf --check`, `pdftotext` (`ặ ữ ỳ ẵ Đ đ ế ộ ử`, `Đã duyệt`), `pixelmatch` **0 diff pixels** trang 2; E2E offline PASS (`phase2-editor-light.png` / `phase2-editor-dark.png`) |
| 45 | `edit.annotate` | `tools-pdf` | `beta` | `docs/tools/edit.annotate.md` | `vn_annotate_contract_2p.pdf` | ISO 32000-1 `/Annot` thật: `/Highlight` (`/QuadPoints`), `/Text`, `/Ink` (`/InkList`), `/Stamp` (`/Name /Approved` + `/AP` stream tiếng Việt); `qpdf --check` & `--json` PASS; `pixelmatch` **0 diff pixels** trang 2 |
| 46 | `edit.text-replace` | `tools-pdf` | `beta` | `docs/tools/edit.text-replace.md` | `vn_text_replace_tinted.pdf` | Tự lấy mẫu màu nền xung quanh (không che trắng mù `#faf3e0`); cảnh báo trung thực chế độ Reflow nằm ở bản nâng cao; `qpdf --check`, `pdftotext` (`12.500.000`), `pixelmatch` **0 diff pixels** trang 2 |

### Kết quả kiểm chứng Phase 2 — Cụm 1 (2026-12-28)
- `pnpm lint`: **PASS** (`0` errors, `0` warnings)
- `pnpm typecheck`: **PASS** (`15/15` packages)
- `pnpm test`: **PASS** (`11/11` files, **`47/47`** unit tests — gồm `editor-model.test.ts` 60 bước Undo/Redo)
- `pnpm test:golden`: **PASS** (`11/11` files, **`68/68`** golden tests — gồm `phase2-cluster1.golden.test.ts` 5/5)
- `pnpm --filter web build`: **PASS** (`5.80s`, Workbox precache `71 entries = 8553.51 KiB`, gồm `BeVietnamPro-Regular/Bold.ttf`)
- `pnpm bundle:check`: **PASS** (**`160.25 KB` gzip** `<= 250.00 KB` gzip — `konva` & `pdfjs-dist` tách lazy chunk)
- `pnpm license:check`: **PASS** (`24` prod deps, `625` transitive `.pnpm`, `390` `Cargo.lock` crates, 0 vi phạm; cập nhật `THIRD_PARTY_NOTICES.txt`)
- `pnpm coverage`: **`46/128`** (`35.9%`), **`46/46 beta`**, **`100.0% Local-First`**
- `pnpm test:e2e`: **PASS** (`2 passed (16.2s)` — `offline.spec.ts` + `phase2-cluster1.spec.ts`, **0 external requests**, **0 console errors**)
- `P3-P1-02` (một phần): Đã i18n hóa toast chụp màn hình trong `apps/web/src/App.tsx`.
- Khóa fixtures Phase 0 & Phase 1 (`git diff 367d879 -- tests/fixtures/manifest.json tests/fixtures/sample_* tests/fixtures/phase1/`): **EMPTY**.

## Phase 2 — Cụm 2–5: Hoàn tất trọn bộ 76/128 Công cụ `beta` (100% Local-First) (2026-12-28)

### Cụm 2 — Biểu mẫu nâng cao, So sánh, Copy Content, Layers, Measure & Reader (10 công cụ + ReaderModal)
| # | Tool ID | Gói | Trạng thái | Kiểm chứng thật |
|---:|---|---|---|---|
| 47 | `forms.fill` | `tools-pdf` | `beta` | Điền text/checkbox/radio/dropdown, 4 Mark Style (`check/cross/circle/square`), flatten; `qpdf --check` PASS |
| 48 | `forms.create` | `tools-pdf` | `beta` | AcroForm + Barcode + định dạng/validation + công thức tự tính `/AA /C`; `form.updateFieldAppearances(regular)` font Việt Be Vietnam Pro; `qpdf --check` & `--json` PASS |
| 49 | `forms.detect` | `tools-pdf` | `beta` | **`Recall = 82.0%` (`41/50`)** trên 10 biểu mẫu phẳng (`flat_form_01..10.pdf`, mục tiêu `>= 80%`) |
| 50 | `pdf.compare` | `tools-pdf` + `web` | `beta` | Diff văn bản + pixel (`pixelmatch`) kèm `CompareSlider.tsx` 60fps GPU; E2E offline PASS |
| 51 | `pdf.copy-content` | `tools-pdf` | `beta` | Xuất DOCX/XLSX (magic `PK`), CSV, JSON, Markdown từ PDF bảng tiếng Việt |
| 52 | `pdf.layers` | `tools-pdf` | `beta` | Đủ 5 thao tác OCG: `list`, `toggle`, `reorder`, `print-state`, `flatten` (xóa `/OCProperties`) |
| 53 | `pdf.measure` | `tools-pdf` | `beta` | Đo khoảng cách/chu vi/diện tích kèm tỷ lệ `scaleRatio` & lưới Grids/Guides |
| 54 | `pdf.to-markdown` | `tools-pdf` | `beta` | Bảo toàn tiêu đề, danh sách, bảng GFM, tiếng Việt |
| 55 | `pdf.extract-text` | `tools-pdf` | `beta` | Trích xuất văn bản UTF-8 phân trang |
| 56 | `pdf.extract-tables` | `tools-pdf` | `beta` | Xuất CSV/JSON/XLSX (`PK` magic) |
| — | `PdfReaderModal.tsx` | `apps/web` | `beta` | Lazy chunk `3.54 kB` gzip: **Cuộn dọc / Cuộn ngang / Trình chiếu (Presentation) / Liquid Mode** (+ mục lục tự động); E2E offline PASS |

### Cụm 3 — Bảo mật Pháp lý (K8 = 0% Leak), Smart Redact & Ký số PKCS#7 (5 công cụ + Rust Store)
| # | Tool ID | Gói | Trạng thái | Kiểm chứng thật |
|---:|---|---|---|---|
| 57 | `security.redact` | `tools-security` | `beta` | **`pnpm test:redaction` (K8): `21/21` kịch bản PASSED (0% leak)** qua **cả 3 công cụ** (`pdf.js`, `pdftotext`, `qpdf --qdf`) gồm chữ thường, tiếng Việt, CCCD/STK/MST/Visa/IBAN/SSN/Email, hình chữ nhật, Freehand, metadata Info/XMP, AcroForm `/Parent`, Annotation (`PDFName`/`PDFString`/`PDFHexString`), incremental trailer và **hủy pixel ảnh nhúng** (mean lum `< 15`, 0 red px) |
| 58 | `security.smart-redact` | `tools-security` | `beta` | Bộ benchmark KYC có nhãn: **`TP=11, GT=11, Pred=11` → Recall = `100.0%` (`>= 95%`), Precision = `100.0%` (`>= 85%`)**; preset `"kyc-vn"`, gắn nhãn `PRO` công khai trên UI (Luật 10) |
| 59 | `security.sanitize` | `tools-security` | `beta` | Xóa `/JavaScript`, `/EmbeddedFiles`, `/OpenAction`, metadata, annotation, flatten form; kiểm qua `qpdf --qdf` |
| 60 | `sign.digital` | `tools-security` + `desktop` | `beta` | Ký PKCS#7 detached `.p12`/`.pfx` trong RAM (`node-forge`), không ghi khóa riêng ra đĩa/log; Rust `list_windows_certificates` đọc metadata store `"MY"` (chỉ đọc) |
| 61 | `sign.verify` | `tools-security` | `beta` | Hợp lệ: `signed=true, valid=true, documentModified=false, digestMatch=true, signatureCryptValid=true, revocationStatus=skipped-offline`; sửa 1 byte: `valid=false, documentModified=true`. *(Ghi chú trung thực: Windows Poppler bundle trên máy không có `pdfsig`, xác minh bằng `node-forge` + `qpdf --check`/`--json`)* |

### Cụm 4 — OCR Đa ngôn ngữ (K4), Scan Tools, Nén Thông minh (K5) & Tối ưu (5 công cụ + Rust WIA)
| # | Tool ID | Gói | Trạng thái | Kiểm chứng thật |
|---:|---|---|---|---|
| 62 | `ocr.searchable` | `tools-ocr` | `beta` | **`pnpm test:ocr` (K4, `tesseract.js` `vie+eng` thật): Clean scan CER = `0.00%` (`<= 5%`), Skewed/noisy scan CER = `4.94%` (`<= 12%`)**; Force OCR + tự phát hiện sai ngôn ngữ; sửa `ﬁ→fi`, `ﬂ→fl`, `ſ→s`, `ı→i` |
| 63 | `ocr.scan-tools` | `tools-ocr` + `desktop` | `beta` | Deskew, auto-crop, tăng tương phản; Rust `list_wia_scanners` liệt kê máy quét WIA/WSD Windows |
| 64 | `optimize.compress` | `tools-optimize` | `beta` | **K5 trên `heavy_scan_for_compress.pdf` (`7.39 MB`)**: Extreme **`0.07 MB (-99.0%)` trong `629 ms`**, Recommended **`0.15 MB (-98.0%)`**, Target `1.0 MB` → **`0.15 MB`** |
| 65 | `optimize.space-audit` | `tools-optimize` + `web` | `beta` | Biểu đồ thanh dung lượng (`data-testid="space-audit-chart"`) + `unembedUnusedFonts`; E2E offline PASS |
| 66 | `optimize.linearize` | `tools-optimize` | `beta` | Fast Web View xác minh bằng `qpdf --check-linearization` PASS |

### Cụm 5 — Trọn bộ iLoveIMG Cục bộ (10 công cụ — `sharp` động `libvips` LGPL-3.0)
| # | Tool ID | Gói | Trạng thái | Kiểm chứng thật |
|---:|---|---|---|---|
| 67 | `img.compress` | `tools-media` | `beta` | WEBP/JPEG/PNG/AVIF + `CompareSlider` trước/sau; E2E offline PASS |
| 68 | `img.resize` | `tools-media` | `beta` | Theo px / % (`800 → 320px`) |
| 69 | `img.crop` | `tools-media` | `beta` | Custom & presets (`300×200`) |
| 70 | `img.smart-rotate` | `tools-media` | `beta` | `landscape-only` xoay ngang `800×500 → 500×800`, giữ nguyên dọc `500×800` |
| 71 | `img.watermark` | `tools-media` | `beta` | Overlay watermark tiếng Việt |
| 72 | `img.blur-privacy` | `tools-media` | `beta` | Tự phát hiện vùng da mặt / biển số xe + mosaic phá hủy pixel |
| 73 | `img.meme` | `tools-media` | `beta` | Meme viền đen trên/dưới |
| 74 | `img.photo-editor` | `tools-media` | `beta` | Filter màu, sáng/tương phản, khung viền `#D97757`, sticker |
| 75 | `img.jpg2gif` | `tools-media` | `beta` | GIF89a động thật (`gifenc` MIT) |
| 76 | `img.ai-cleanup` | `tools-media` | `beta` | Remove Background (RGBA alpha) & Upscale 2x/4x cục bộ |

### Kết quả kiểm chứng cuối Phase 2 (2026-12-28)
- `pnpm typecheck`: **PASS (`15/15` packages)**
- `pnpm lint`: **PASS (`0` errors, `0` warnings)**
- `pnpm test` (unit): **PASS (`11/11` files, `47/47` tests)**
- `pnpm test:redaction` (**K8**): **PASS (`21/21` scenarios, `0%` leak across `pdf.js` + `pdftotext` + `qpdf --qdf`)**
- `pnpm test:ocr` (**K4**): **PASS (`6/6` tests — Clean CER `0.00%`, Skewed CER `4.94%`)**
- `pnpm test:golden`: **PASS (`17/17` files, `120/120` tests)**
- `pnpm coverage`: **`76/128` (`59.4%`), `76/76 beta`, `100.0% Local-First`**
- `pnpm --filter web build`: **PASS (`6.53s`, Workbox precache `77 entries = 9046.31 KiB`)**
- `pnpm bundle:check`: **PASS (`169.15 KB` gzip `<= 250.00 KB` gzip — tách `img-meta.ts` engine-free)**
- `pnpm license:check`: **PASS (`28` prod deps, `641` transitive `.pnpm`, `390` `Cargo.lock` crates, `0` vi phạm; cập nhật `THIRD_PARTY_NOTICES.txt`)**
- `cargo test` (`apps/desktop/src-tauri`): **PASS (`5/5`, `0` warnings)** — gồm `list_windows_certificates` & `list_wia_scanners`
- `pnpm test:e2e`: **PASS (`3/3` specs — `offline.spec.ts` `15.4s`, `phase2-cluster1.spec.ts` `8.3s`, `phase2-full.spec.ts` `9.0s`, `0` external requests, `0` console errors)**
- Ảnh chụp Playwright Light/Dark (`docs/audit/screenshots/`): `phase2-editor-light/dark.png`, `phase2-reader-liquid-light.png`, `phase2-reader-presentation-dark.png`, `phase2-space-audit-light/dark.png`, `phase2-compare-slider-light/dark.png`
- Khóa fixtures Phase 0 & Phase 1 (`git diff 367d879 -- tests/fixtures/manifest.json tests/fixtures/sample_* tests/fixtures/phase1/`): **EMPTY**

## Khắc phục Cổng Re-Audit Phase 2 — Lần 3 (2026-12-29)

| ID | Mức độ | Khắc phục đã triển khai | Bằng chứng kiểm chứng |
|---|---|---|---|
| **`P0-P2-02` (A)** | **P0** | Mở rộng `SENSITIVE_OPTION_KEY_REGEX` trong `packages/core/src/presets.ts` chặn `p12\|pfx\|pkcs12\|privatekey\|private_key\|cert\|certificate\|passphrase\|password\|passwd\|passcode\|secret\|token\|apikey\|api_key\|^pin$` (không phân biệt hoa/thường, chặn `p12Base64`). Tự làm sạch cả preset cũ khi `new PresetStore()`. | `packages/core/src/__tests__/presets.test.ts` (**4/4**, tổng unit **`48/48` PASS**): `saveDefault("sign.digital", { p12Base64: "FAKE_SECRET_P12", password: "123", reason: "Test" })` chỉ lưu `{ reason: "Test" }`, `localStorage` sạch `p12Base64` / `password`. |
| **`P0-P2-02` (B)** | **P0** | Sửa `packages/tools-security/src/sign-verify.ts:56` gọi `forge.asn1.fromDer(derBytes, { parseAllBytes: false })` đúng chữ ký `node-forge@1.4.6` để bỏ qua zero-padding cuối slot `/Contents`. | `pnpm test:golden`: **`17/17` files, `121/121` tests PASS** — cả `test_signer_rsa2048.p12` (`notAfter: 2035-01-01`) và `test_signer.p12` (`notAfter: 2027-12-28`) đều trả `valid: true, digestMatch: true, signatureCryptValid: true`; sửa 1 byte trả `valid: false, documentModified: true`. |
| **`P0-P2-03`** | **P0** | Đóng gói cục bộ Tesseract v7 vào `apps/web/public/tesseract/` (`worker.min.js`, `tesseract-core-lstm.wasm.js`, `tesseract-core-simd-lstm.wasm.js`, `tesseract-core-relaxedsimd-lstm.wasm.js`, `vie.traineddata.gz` `1.42 MB`, `eng.traineddata.gz` `2.95 MB`, gzip magic `1F 8B`). Cấu hình Workbox `globIgnores: ["tesseract/**"]` + `runtimeCaching` (`CacheFirst`, `filedit-tesseract-offline-v1`). Trong `ocr-searchable.ts`: trình duyệt truyền rõ `workerPath`, `workerBlobURL: false`, `corePath`, `langPath`, `gzip: true` trỏ `/tesseract/...` (**0 CDN**); dùng `Blob` thay `Buffer` trong Web Worker; trên Node ưu tiên đọc cục bộ `apps/web/public/tesseract`. | `pnpm test:e2e` (`phase2-full.spec.ts` Flow 6): chạy `ocr.searchable` 100% offline trên Chromium (`0` external requests, tải `%PDF-` hợp lệ); `pnpm bundle:check`: **`169.21 KB` gzip** (`<= 250.00 KB`). |
| `P2-P2-01` | P2 | Chuyển `SCREENSHOT_DIR` trong `tests/e2e/offline.spec.ts`, `phase2-cluster1.spec.ts`, `phase2-full.spec.ts` sang `test-results/screenshots/` (không ghi vào `docs/audit/screenshots/`). | Không chạm/xóa/revert bất kỳ file nào trong `docs/audit/**` hoặc `docs/AUDIT_LEDGER.md`. |
| `P2-P2-02` | P2 | Thêm prop `hideOptionsForm?: boolean` vào `ToolWorkspace.tsx` (thu về lưới `1fr` khi ẩn form); `App.tsx` truyền `hideOptionsForm={activeTool.manifest.id === "edit.editor" && files.length > 0}` để ẩn form JSON thô dưới `<PdfCanvasEditor>`. | `phase2-cluster1.spec.ts` PASS (`13.4s`). |
| `P2-P2-03` | P2 | Siết assertion trong `packages/tools-ocr/src/__tests__/ocr.k4.test.ts`: `expect(wrongLanguageDetected).toBe(true)` và assert text Force OCR khôi phục không còn `"Ã¦"` / `"GARBLED WRONG LANG"` và `length > 10`. | `pnpm test:ocr`: **`6/6` PASS** (`CLEAN CER=0.00%`, `SKEWED CER=4.94%`). |
| `P3-P2-01` | P3 | Đổi màu mặc định Underline từ `#2563EB` → `#D97757` (`editor-model.ts`, `PdfCanvasEditor.tsx`) và cập nhật `footerMeta` / `activeToolsHeading` sang `v0.6.0 • Phase 2` (`packages/i18n/src/index.ts`). | `pnpm lint` (`0` lỗi) + `pnpm test:e2e` (`3/3` PASS). |
| `P2-P1-01` | P2 | Giữ nguyên khai báo `<desktop5:Verb>` trong `AppxManifest.xml` (không bịa COM DLL giả) — hoãn sang bước đóng gói MSIX thật khi biên dịch `IExplorerCommand` DLL theo Luật 8. | Đã ghi nhận minh bạch. |

### Kết quả kiểm chứng sau sửa Phase 2 — Lần 3 (2026-12-29)
- `pnpm lint`: **EXIT 0** (đã thêm `apps/web/public/tesseract/**` vào `eslint.config.mjs` ignores, khớp quy ước `wasm/**` & `pdfjs/**`)
- `pnpm typecheck`: **EXIT 0** (`15/15` packages)
- `pnpm test`: **EXIT 0** (`11/11` files, **`48/48`** unit tests)
- `pnpm test:redaction`: **EXIT 0** (`21/21` K8 kịch bản, `22/22` tests, `0%` leak)
- `pnpm test:ocr`: **EXIT 0** (`6/6` tests — `CLEAN CER=0.00%`, `SKEWED CER=4.94%`)
- `pnpm test:golden`: **EXIT 0** (`17/17` files, **`121/121`** tests)
- `pnpm --filter web build`: **EXIT 0** (`precache 77 entries = 9046.96 KiB`, `tesseract/**` cache động `CacheFirst`)
- `pnpm bundle:check`: **EXIT 0** (**`169.21 KB` gzip** `<= 250.00 KB`)
- `pnpm license:check`: **EXIT 0** (`28` prod deps, `641` `.pnpm`, `390` crates)
- `pnpm coverage`: **EXIT 0** (**`76/128` (`59.4%`) `beta`, `100.0%` Local-First**)
- `cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml`: **EXIT 0** (`5/5` passed)
- `pnpm test:e2e`: **EXIT 0** (`3 passed (31.1s)` — `phase2-cluster1.spec.ts` `13.4s`, `phase2-full.spec.ts` `22.9s` gồm `ocr.searchable` offline `0` external requests, `offline.spec.ts` `25.8s`)

## Phase 2 Final Hotfix — Chốt 100% Trước Phase 3 (2026-12-30)

| Hạng mục | Tệp chính | Khắc phục & Bằng chứng |
|---|---|---|
| Smart Redact STK (`bank_account`) | `packages/tools-security/src/shared/pii-detector.ts`, `phase2-cluster3.golden.test.ts` | Mở rộng regex STK ngân hàng VN bắt `"Số tài khoản:"`, `"Số tài khoản giả:"`, `"STK:"`, `"Tài khoản:"` + 8–19 chữ số. Test `kyc-vn` trên `sample_vietnamese_redact.pdf` trả đủ 3 finding (`001099000123`, `0901234567`, `19030000111222`), `0` leak trên `pdftotext` + `qpdf --qdf`, và xác nhận pixel đen trên ảnh raster trang 1. |
| Form Designer (WinAnsi & Auto-Calc 2 tầng) | `packages/tools-pdf/src/forms-create.ts`, `forms-create.test.ts` | Truyền `font: regular` (Be Vietnam Pro) vào `tf.addToPage(...)` & `sigField.addToPage(...)`. Tính dây chuyền `numericDefaults` lặp fixed-point trước khi dựng widget (`total = PRD(3, 349000) = 1047000` → `grandTotal = SUM(total, 30000) = 1077000`). Unit test mới phủ `"Nguyễn Văn Ặ Ữ Ỳ Ẵ Đ đ"` + công thức 2 tầng (`pnpm test`: `49/49`). |
| `P3-P2-03` | `apps/web/src/App.tsx` | Đổi `f.type` → `f.category` khớp schema finding của `security.smart-redact`. |
| `P3-P1-02` | `packages/i18n/src/index.ts`, `apps/web/src/desktop-bridge.ts`, `apps/web/src/App.tsx` | Đưa 3 thông báo toast clipboard (`clipboardCopiedWindows`, `clipboardCopiedWeb`, `clipboardDesktopOnly`) vào `packages/i18n` đủ `vi`/`en` và truyền `locale` từ `App.tsx`. |
| Camera Scan cục bộ (`ocr.scan-tools`) | `apps/web/src/components/CameraScanPanel.tsx`, `apps/web/src/App.tsx` | Tích hợp `navigator.mediaDevices.getUserMedia` (lazy chunk **`3.32 kB` gzip**, zero-dep JPEG→PDF-1.4 wrapper, xử lý thân thiện `NotAllowedError`/`NotFoundError`, tự giải phóng camera track). **Ghi chú kiến trúc:** Tính năng **QR Handoff LAN** được gộp triển khai chung hạ tầng local HTTP/WebRTC LAN với `transfer.lan-wifi` ở **Phase 3** để không lặp kiến trúc. |
| Đồng bộ cấu hình Cloudflare & Desktop | `.node-version`, `apps/desktop/src-tauri/tauri.conf.json` | Tạo `.node-version` (`22.19.0`) khớp Node >= 22.13 cho `pdfjs-dist` & Lighthouse trên Cloudflare Pages; nâng `tauri.conf.json` lên `"version": "0.6.0"`. |

### Kết quả kiểm chứng Phase 2 Final Hotfix (2026-12-30)
- `pnpm lint`: **EXIT 0** (`0` errors, `0` warnings)
- `pnpm typecheck`: **EXIT 0** (`15/15` packages)
- `pnpm test`: **EXIT 0** (`12/12` files, **`49/49`** unit tests)
- `pnpm test:redaction`: **EXIT 0** (`21/21` K8 kịch bản, `22/22` tests, `0%` leak)
- `pnpm test:ocr`: **EXIT 0** (`6/6` tests — `CLEAN CER=0.00%`, `SKEWED CER=4.94%`)
- `pnpm test:golden`: **EXIT 0** (`17/17` files, **`122/122`** tests)
- `pnpm --filter web build`: **EXIT 0** (`precache 78 entries = 9055.35 KiB`, `CameraScanPanel` lazy `3.32 kB` gzip)
- `pnpm bundle:check`: **EXIT 0** (**`169.38 KB` gzip** `<= 250.00 KB`)
- `pnpm license:check`: **EXIT 0** (`28` prod deps, `641` `.pnpm`, `390` crates)
- `pnpm coverage`: **EXIT 0** (**`76/128` (`59.4%`) `beta`, `100.0%` Local-First**)
- `cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml`: **EXIT 0** (`5/5` passed)
- `pnpm test:e2e`: **EXIT 0** (`3 passed (36.3s)` — `phase2-cluster1` `16.0s`, `phase2-full` `30.9s`, `offline` `31.1s`)
- Tái xuất mẫu kiểm tra tay: `test-results/manual-check/form_autocalc.pdf` (`customerName="Nguyễn Văn Ặ Ữ Ỳ Ẵ Đ đ"`, `total="1047000"`, `grandTotal="1077000"`) & `test-results/manual-check/redacted_out.pdf` (`0` leak cho `001099000123`, `0901234567`, `19030000111222`).

## Ghi nhận Kỹ thuật & Phát hiện cho Phase Tiếp theo
1. **`pdf-lib` + `NotoSans-Regular.ttf` (`dotbelow` GSUB):** `NotoSans-Regular.ttf` phân rã `ọ/ụ/ị` thành glyph gốc (`o/u/i`) + dấu chấm dưới (`0A88`), khiến bảng `ToUnicode` của `pdf-lib` đôi khi ánh xạ ngược `o → ọ` khi trích xuất `pdftotext`. Đã khắc phục code block trong `convert.md2pdf` bằng `Courier` chuẩn; nên bổ sung bản `.ttf` precomposed hoặc bản vá `ToUnicode` trong Phase 2A (`edit.editor`).
2. **Audit Phase 1 độc lập (Luật 7):** Cần chạy phiên Auditor chỉ đọc (`read-only`) kiểm toán 6 lớp `L1–L6` và cập nhật `docs/AUDIT_LEDGER.md` trước khi phát hành v0.5 lên Microsoft Store & Cloudflare Pages.
3. **Thao tác tay ngoài repo:** Gắn `git remote`, triển khai `apps/web/dist` lên Cloudflare Pages (kiểm tra header `_headers` COOP/COEP), cấu hình key ECDSA public key thật trong `DEFAULT_LICENSE_PUBLIC_JWK`, và đóng gói nháp `.msix` v0.5 trên Partner Center khi chủ dự án yêu cầu rõ (Luật 8).
