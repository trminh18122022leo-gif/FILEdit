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

## Ghi nhận Kỹ thuật & Phát hiện cho Phase Tiếp theo
1. **`pdf-lib` + `NotoSans-Regular.ttf` (`dotbelow` GSUB):** `NotoSans-Regular.ttf` phân rã `ọ/ụ/ị` thành glyph gốc (`o/u/i`) + dấu chấm dưới (`0A88`), khiến bảng `ToUnicode` của `pdf-lib` đôi khi ánh xạ ngược `o → ọ` khi trích xuất `pdftotext`. Đã khắc phục code block trong `convert.md2pdf` bằng `Courier` chuẩn; nên bổ sung bản `.ttf` precomposed hoặc bản vá `ToUnicode` trong Phase 2A (`edit.editor`).
2. **Audit Phase 1 độc lập (Luật 7):** Cần chạy phiên Auditor chỉ đọc (`read-only`) kiểm toán 6 lớp `L1–L6` và cập nhật `docs/AUDIT_LEDGER.md` trước khi phát hành v0.5 lên Microsoft Store & Cloudflare Pages.
3. **Thao tác tay ngoài repo:** Gắn `git remote`, triển khai `apps/web/dist` lên Cloudflare Pages (kiểm tra header `_headers` COOP/COEP), cấu hình key ECDSA public key thật trong `DEFAULT_LICENSE_PUBLIC_JWK`, và đóng gói nháp `.msix` v0.5 trên Partner Center khi chủ dự án yêu cầu rõ (Luật 8).
