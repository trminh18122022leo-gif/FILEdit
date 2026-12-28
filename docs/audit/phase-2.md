# Báo cáo Kiểm toán Độc lập — CỔNG PHASE 2 (Lần 1)

- **Ngày kiểm toán:** 2026-12-28
- **Mốc Phase 1 đã duyệt:** `42038756dbdb469468a81da0e2cc610036343517` (ghi nhận tại `bc8a036`; sau đó có commit `367d879e0718b2fe268b8ea81b95df31987ca0f5` `phase 1 done`, `GPG=G`)
- **Trạng thái kho mã nguồn kiểm toán:** `UNCOMMITTED (working tree trên nền 367d879)` — 16 file modified + 18+ file/thư mục untracked (**mới triển khai Phase 2A Cụm 1: 3 công cụ `edit.editor`, `edit.annotate`, `edit.text-replace`**; thiếu toàn bộ các cụm còn lại của Phase 2A và Phase 2B)
- **Thống kê lỗi mở:** **2 P0 | 4 P1 | 4 P2 | 3 P3**
- **Điểm 6 lớp (L1–L6):** L1 **35%** | L2 **95%** | L3 **38%** | L4 **84%** | L5 **88%** | L6 **72%** → **Tổng trung bình: 68.67%**
- **Kết luận dứt khoát:** **KHÔNG QUA CỔNG (FAIL)**

> Vi phạm nghiêm trọng điều kiện qua cổng (`PLAN.md` Mục 6.1): (1) Tồn tại **2 lỗi P0** (`P0-P2-01` thiếu Redact/Smart Redact & `pnpm test:redaction`; `P0-P2-02` thiếu Ký số PKCS#7 `sign.digital`/`sign.verify` & `test_signer.p12`); (2) Tồn tại **4 lỗi P1** (thiếu toàn bộ Biểu mẫu/So sánh/Layers/Measure, thiếu OCR K4 & `pnpm test:ocr`, thiếu Nén thông minh & bộ iLoveIMG cục bộ, và working tree Phase 2 Cụm 1 chưa commit); (3) Điểm tổng **68.67%** (< 90%) và **3 lớp dưới 80%** (`L1 = 35%`, `L3 = 38%`, `L6 = 72%`).

---

## 1. Bảng điểm 6 lớp (L1–L6)

| Lớp | Tiêu chí | Điểm | Ngưỡng | Căn cứ chấm điểm thực tế |
|---|---|---:|---:|---|
| **L1** | Bảo mật & Thực thi an toàn | **35%** | ≥ 80% | **Không đạt (< 80%).** Thiếu hoàn toàn **`P0-P2-01`** (`security.redact`, `security.smart-redact`, `security.sanitize`, `pnpm test:redaction` → `EXIT=1`) và **`P0-P2-02`** (`sign.digital`, `sign.verify`, `tests/fixtures/test_signer.p12`). Điểm giữ lại: 0 lời gọi `process.cwd()` thực thi (chỉ còn 4 dòng comment), `0` CDN URL ngoài, `security.protect`/AES-256 & `presets.test.ts` không hồi quy, Paddle billing bị khóa sau `isInternalBillingEnabled` (`config.ts:94-95`). |
| **L2** | Quyền riêng tư & Giấy phép (License Gate) | **95%** | ≥ 80% | `pnpm license:check` PASS: **24** prod deps, **625** transitive `.pnpm`, **390** crates `Cargo.lock`, **0** AGPL/GPL. `THIRD_PARTY_NOTICES.txt` ghi rõ `sharp@0.35.6` (Apache-2.0, liên kết động `libvips` LGPL-3.0-or-later) & `Be Vietnam Pro` / `Noto Sans` (OFL-1.1). **46/46** công cụ hiện có là Local-First (`100.0%`). Trừ `-5%` do chưa có module `img.blur-privacy` / `img.ai-cleanup` để kiểm chứng mạng thực tế. |
| **L3** | Độ đúng chức năng & Fixture/Golden | **38%** | ≥ 80% | **Không đạt (< 80%).** Cụm 1 (`edit.editor`, `edit.annotate`, `edit.text-replace`) có chất lượng rất tốt: `phase2-cluster1.golden.test.ts` **5/5 PASS** (0 diff pixels trang 2 bằng `pixelmatch`, `pdftotext` trích xuất nguyên vẹn `"ặ ữ ỳ ẵ Đ đ ế ộ ử"` & `"Đã duyệt"`, `qpdf --check`/`--json` PASS), `editor-model.test.ts` **5/5 PASS** (60 bước Undo/Redo). **Nhưng** thiếu toàn bộ `P0-P2-01`, `P0-P2-02`, `P1-P2-01` (Forms/Compare/Layers/Measure), `P1-P2-02` (OCR K4), `P1-P2-03` (Compress/Space-Audit/iLoveIMG), `P1-P2-04` (chưa commit), và còn `P3-03` (`merge.golden.test.ts`). |
| **L4** | Hiệu năng, Bundle & Offline | **84%** | ≥ 80% | `pnpm --filter web build` PASS (`precache 71 entries = 8553.51 KiB`, `PdfCanvasEditor` lazy chunk `72.51 kB` gzip, `pdfjs-dist` lazy chunk `155.32 kB` gzip). `pnpm bundle:check` PASS (`160.25 KB` gzip ≤ `250 KB`). `pnpm test:e2e` **2/2 PASS** (chặn mạng ngoài, `0` console error, mở PDF 100 trang `perf_100pages.pdf` + auto-save khôi phục nháp). `pnpm bench` PASS (`Live -1.96%`, `Heap -3.22%`, `RSS +7.58%`). Trừ `-16%` do chưa đo được hiệu năng OCR K4, Nén PDF 20 MB (`K5`) và Slider so sánh 60fps (`pdf.compare`). |
| **L5** | Trợ năng, Design System & UI/UX | **88%** | ≥ 80% | Giao diện `edit.editor` (Light & Dark tại `phase2-editor-light.png` / `phase2-editor-dark.png`) sạch sẽ, đúng palette `#FAF9F6` / `#141312` / `#D97757`, font tiếng Việt sắc nét. Trừ `-6%` do **`P2-P2-02`** (render chồng `ToolWorkspace` JSON thô phía dưới `<PdfCanvasEditor>`), `-3%` do `P3-P1-02` (toast tiếng Việt hardcode còn trong `desktop-bridge.ts:25,45,59`), `-3%` do `P3-P2-01` (còn mã màu cũ `#2563EB` ở `PdfCanvasEditor.tsx:439` & `editor-model.ts:90`; thanh footer vẫn ghi `v0.5.0 • Phase 1`). |
| **L6** | Chất lượng mã & Kiến trúc | **72%** | ≥ 80% | **Không đạt (< 80%).** `pnpm lint` EXIT=0, `turbo typecheck --force` 15/15 PASS, `cargo test` 5/5 PASS, `CORE_TOOL_ID_HITS=0`. Trừ `-10%` **`P1-P2-04`** (uncommitted working tree), `-8%` **`P2-04` REOPENED** (`367d879` làm lệch `AGENTS.md` ≠ `CLAUDE.md` và thêm 2 file trùng lặp lỗi thời ở gốc repo: `AUDIT_LEADER.md` & `PROGRESS.md`), `-6%` **`P2-P1-01`** (`AppxManifest.xml` thiếu `<com:ComServer>` & COM DLL), `-4%` **`P2-P2-01`** (test E2E của Builder ghi đè trực tiếp vào `docs/audit/screenshots/`). |
| **Tổng** | **Trung bình 6 lớp** | **68.67%** | **≥ 90%** | **FAIL (2 P0, 4 P1, tổng < 90%, L1/L3/L6 < 80%)** |

---

## 2. Hồi quy Lỗi cũ & Kiểm toán Commit trung gian `367d879`

### 2.1 Kiểm tra Hồi quy Phase 0–1
| ID | Mức độ | Trạng thái tại Phase 2 Lần 1 | Bằng chứng |
|---|---|---|---|
| `P2-04` *(Phase 0)* | P2 | **`REOPENED (367d879)`** | SHA-256 `AGENTS.md` (`A8209E9A...`) ≠ `CLAUDE.md` (`63AD9F6B...`), `MATCH=False`. Commit `367d879` sửa `AGENTS.md` mà không đồng bộ `CLAUDE.md`, đồng thời tạo thêm 2 file trùng lặp lỗi thời ở gốc repo: `AUDIT_LEADER.md` (sai chính tả tên file) và `PROGRESS.md` (ghi *"Phase 0 Chưa bắt đầu"*). |
| `P2-P1-01` *(Phase 1)* | P2 | **`OPEN` (chưa sửa)** | `apps/desktop/src-tauri/msix/AppxManifest.xml:70-83` vẫn thiếu `<com:ComServer>` & COM DLL (`IExplorerCommand`). |
| `P3-03` *(Phase 0)* | P3 | **`OPEN` (khóa Luật 5)** | `merge.golden.test.ts:131-133` giữ nguyên; phép đo strict `--expose-gc` trong `pnpm bench` vẫn PASS (`Live -1.96%`). |
| `P3-P1-02` *(Phase 1)* | P3 | **`OPEN` (thu hẹp)** | `apps/web/src/App.tsx:911-915` đã i18n hóa toast chụp màn hình. Còn lại `apps/web/src/desktop-bridge.ts:25,45,59` vẫn hardcode tiếng Việt. |

### 2.2 Đánh giá nhanh Commit `367d879` (`phase 1 done` — sau Phase 1 SHA `4203875`)
- **Paddle Billing & Auth (`apps/web/src/lib/billing/*`, `auth/session.ts`, `AuthDialog.tsx`, `WelcomeView.tsx`, `PricingView.tsx`):**
  - **Đạt Luật 3 (Zero fake/sandbox checkout on prod):** `isInternalBillingEnabled` (`config.ts:94-95`) chỉ bật khi `import.meta.env.DEV` hoặc `VITE_ENABLE_INTERNAL_BILLING === "true"`. Khi tắt, `/pricing` giữ nguyên giao diện minh bạch không có nút thanh toán giả.
  - **An toàn mở khóa Pro:** `session.ts:99-149` và `WelcomeView.tsx:112-113` tuyệt đối **không** mở khóa Pro từ `?checkout=success` hay event `checkout.completed` phía client.
  - **COOP/COEP boundary (`apps/web/public/_headers`):** Tắt COOP/COEP chỉ riêng cho `/pricing*` và `/welcome*` và thực hiện full navigation khi chuyển vùng isolation (`App.tsx:254-268`), không phá `crossOriginIsolated` của vùng công cụ WASM.
  - **Unit test:** `apps/web/src/lib/billing/__tests__/paddle.test.ts` **7/7 PASS**.
- **Vi phạm quản trị tại `367d879`:** xem `P2-04 (REOPENED)` ở trên (lệch `AGENTS.md` ≠ `CLAUDE.md` và thêm 2 file rác `AUDIT_LEADER.md`, `PROGRESS.md`).

### 2.3 Khóa Fixtures & Golden (Luật 5)
- `git diff --name-status a4b9be3..HEAD -- tests/fixtures/` (khác `A`): **rỗng** (`0` fixture Phase 0/1 bị sửa/xóa).
- `git diff --name-status 4203875..HEAD | Select-String "golden"` (khác `A`): **rỗng** (`0` golden test Phase 0/1 bị sửa).
- Working tree thêm 5 fixture tổng hợp mới + `manifest.json` tại `tests/fixtures/phase2/` (SHA-256 hợp lệ, **chưa commit** → `P1-P2-04`).

---

## 3. Kết quả Kiểm chứng Trực tiếp theo 4 Trụ cột Phase 2

### 3.1 Bảo mật Đỏ — Redaction K8 = 0% Rò rỉ & Smart Redact → **FAIL (`P0-P2-01`)**
- Chạy `pnpm test:redaction` → `ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL: Command "test:redaction" not found` (`REDACTION_EXIT=1`).
- Kiểm kê toàn bộ `packages/tools-security/src/`: chỉ có 4 công cụ Phase 0–1 (`password-gen`, `protect`, `sign-simple`, `unlock`). **Chưa tồn tại** `security.redact`, `security.smart-redact`, hay `security.sanitize`.
- Kiểm chứng fixture gốc `tests/fixtures/sample_vietnamese_redact.pdf` qua `pdftotext` xác nhận dữ liệu kiểm thử vẫn sẵn sàng chứa đủ 3 mẫu: `001099000123` (CCCD), `0901234567` (SĐT), `19030000111222` (STK) — nhưng chưa thể chạy tấn công `pdftotext`/`qpdf --qdf` vì chưa có plugin redact.
- Chưa có bộ đo recall/precision của `security.smart-redact` (yêu cầu recall ≥ 95%, precision ≥ 85%).

### 3.2 Bảo mật Đỏ — Ký số PKCS#7 & Khóa riêng → **FAIL (`P0-P2-02`)**
- **Chưa tồn tại** `sign.digital` (`.p12` / Windows Certificate Store) hay `sign.verify` (offline-by-default CRL/OCSP + báo cáo PDF) trong `packages/tools-security/src/`.
- **Chưa tồn tại** fixture `tests/fixtures/test_signer.p12` (quét `Get-ChildItem -Filter "*.p12"` trả rỗng).
- **Ghi nhận môi trường Audit:** lệnh `pdfsig` **chưa được cài đặt** trong `PATH` máy Audit (`pdfsig = NOT_FOUND`; trong khi `qpdf 12.4.0`, `pdftotext`, `pdftoppm` có sẵn) — cần ghi vào *"Việc chưa thể kiểm chứng"* hoặc dùng verifier độc lập + Poppler `pdfsig` trong Docker/CI khi `sign.digital` hoàn tất.

### 3.3 Editor Canvas, Biểu mẫu, So sánh & Độ nguyên vẹn Tiếng Việt → **ĐẠT CỤM 1 / THIẾU CỤM 2–3 (`P1-P2-01`)**
- **Cụm 1 đã kiểm chứng ĐẠT (chưa commit — `P1-P2-04`):**
  - `edit.editor` (`packages/tools-pdf/src/edit-editor.ts` + `apps/web/src/components/PdfCanvasEditor.tsx`):
    - Render Konva 60fps (lazy chunk `72.51 kB` gzip) + `pdfjs-dist` nền lazy; hỗ trợ 12 loại đối tượng (chữ, ảnh, hình chữ nhật, tròn, đường, mũi tên, vẽ tay, highlight, gạch chân, gạch ngang, ghi chú, con dấu).
    - **Golden test thật (`phase2-cluster1.golden.test.ts` 5/5 PASS):** `qpdf --check`, `pdftotext` trích xuất nguyên vẹn `"ặ ữ ỳ ẵ Đ đ ế ộ ử"` và `"Đã duyệt"`, **`pixelmatch` xác nhận `0` diff pixels trên trang 2 không chỉnh sửa**.
    - **Unit test (`editor-model.test.ts` 5/5 PASS):** Undo/Redo Command Pattern **60/100 bước**, snap guides, round-trip Zod.
    - **E2E Offline (`phase2-cluster1.spec.ts` PASS 7.3s):** mở `perf_100pages.pdf` (`1 / 100`), xoay hình khối, Undo/Redo, lưu nháp OPFS (`editor-draft-store.ts`), reload trang và khôi phục bản nháp thành công, xuất PDF `%PDF-`, `0` request ngoài, `0` lỗi console.
    - **Ảnh bằng chứng tươi:** đã kiểm tra trực tiếp [phase2-editor-light.png](./screenshots/phase2-editor-light.png) và [phase2-editor-dark.png](./screenshots/phase2-editor-dark.png) — phát hiện lỗi UX **`P2-P2-02`**: form thô `ToolWorkspace` (`JSON danh sách đối tượng chỉnh sửa: []` + nút `"Bắt đầu xử lý"` thứ hai) vẫn render ngay bên dưới `<PdfCanvasEditor>`, gây khó hiểu cho người dùng cuối.
  - `edit.annotate`: ISO `/Highlight` (`/QuadPoints`), `/Text`, `/Ink` (`/InkList`), `/Stamp` (`/AP` tiếng Việt), trang 2 không chỉnh sửa `0` diff pixels.
  - `edit.text-replace`: tự lấy mẫu màu nền xung quanh (không che trắng mù `#faf3e0`), cảnh báo trung thực về chế độ Reflow, `pdftotext` thấy `12.500.000`, trang 2 `0` diff pixels.
- **Phần còn thiếu của Phase 2A (`P1-P2-01`):** `forms.fill` (Mark Style), `forms.create` (auto-calc, validation, Barcode), `forms.detect` (OpenCV.js ≥ 80% recall), `pdf.compare` (text diff + pixel slider 60fps), `pdf.copy-content`, `pdf.layers`, `pdf.measure`, Presentation Mode & Liquid Mode.

### 3.4 OCR (K4), Nén thông minh, iLoveIMG Cục bộ & License Gate → **License PASS / Công cụ MISSING (`P1-P2-02`, `P1-P2-03`)**
- Chạy `pnpm test:ocr` → `ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL: Command "test:ocr" not found` (`OCR_EXIT=1`).
- `packages/tools-ocr/src/index.ts` chỉ là stub rỗng (`export const ocrPlugins = []`). Chưa có `ocr.searchable` (Tesseract `vie+eng`, Force OCR, phát hiện sai ngôn ngữ, sửa Fraktur/`i`/`ı`) hay `ocr.scan-tools`.
- `packages/tools-optimize/src/` chỉ có 5 công cụ Phase 1 (`bw-1bit`, `grayscale`, `invert`, `page-color`, `repair`). Chưa có `optimize.compress` (3 mức + mục tiêu X MB), `optimize.space-audit` (+ Unembed fonts), `optimize.linearize`.
- `packages/tools-media/src/index.ts` chỉ là stub rỗng (`export const mediaPlugins = []`). Chưa có bộ iLoveIMG cục bộ (`img.compress`, `resize`, `crop`, `smart-rotate`, `watermark`, `blur-privacy`, `meme`, `photo-editor`, `jpg2gif`, `ai-cleanup`).
- **License Gate (Luật 9) — ĐẠT:**
  - `pnpm license:check` (`EXIT=0`): **24** prod deps, **625** transitive `.pnpm`, **390** crates `Cargo.lock`, **0** AGPL/Ghostscript/MuPDF/GPL; `THIRD_PARTY_NOTICES.txt` khớp SHA-256 (`NOTICES_UNCHANGED=True`) và ghi rõ `sharp@0.35.6` — `Apache-2.0 (dynamically linked libvips: LGPL-3.0-or-later)`.

---

## 4. Bảng Tổng hợp Toàn bộ Lệnh Kiểm chứng (Chạy thật ngày 2026-12-28)

| Lệnh kiểm chứng | Kết quả thật | Exit |
|---|---|---:|
| `pnpm test:redaction` | `ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL: Command "test:redaction" not found` | **`1`** |
| `pnpm test:ocr` | `ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL: Command "test:ocr" not found` | **`1`** |
| `pnpm lint` | `$ eslint .` (0 lỗi) | `0` |
| `pnpm exec turbo run typecheck --force` | `Tasks: 15 successful, 15 total \| Cached: 0 cached \| Time: 14.717s` | `0` |
| `pnpm test` | `Test Files 11 passed (11) \| Tests 47 passed (47) \| Duration 818ms` | `0` |
| `pnpm test:golden` | `Test Files 11 passed (11) \| Tests 68 passed (68) \| Duration 6.13s` | `0` |
| `pnpm coverage` | `Target: 128 \| Registered: 46 (35.9%) \| Beta+: 46 (35.9%) \| Local-First (K2): 100.0% (46/46)` | `0` |
| `pnpm --filter web build` | `2016 modules transformed \| built in 5.78s \| precache 71 entries (8553.51 KiB)` | `0` |
| `pnpm bundle:check` | `assets/index-C9S8M_iv.js 160.13 KB gzip + registerSW.js 0.12 KB gzip = 160.25 KB gzip (<= 250.00 KB)` | `0` |
| `pnpm license:check` | `Prod: 24 \| Transitive .pnpm: 625 \| Cargo.lock: 390 \| PASS \| NOTICES_UNCHANGED=True` | `0` |
| `cargo test` (`apps/desktop/src-tauri`) | `test result: ok. 5 passed; 0 failed` | `0` |
| `pnpm test:e2e` | `2 passed (16.3s)` (`offline.spec.ts` 13.8s + `phase2-cluster1.spec.ts` 7.3s) | `0` |
| `pnpm bench` | `merge 125.3 ms \| split 94.0 ms \| watermark 153.4 ms \| 20x cancel: Live -1.96% \| Heap -3.22% \| RSS +7.58%` | `0` |
| Quét tĩnh `apps/` + `packages/` | `PROCESS_CWD_HITS=4` (chỉ comment) \| `CDN_HEX_HITS=2` (`#2563EB` default underline) \| `CORE_TOOL_ID_HITS=0` | `0` |
| Đối chiếu `AGENTS.md` vs `CLAUDE.md` | `MATCH=False` (`A8209E9A...` vs `63AD9F6B...`) | — |
| CLI môi trường | `qpdf 12.4.0` OK \| `pdftotext` OK \| `pdftoppm` OK \| **`pdfsig = NOT_FOUND`** | — |

---

## 5. Danh sách Lỗi Mở (2 P0 | 4 P1 | 4 P2 | 3 P3)

### P0 — Chặn tuyệt đối (2 lỗi)
| ID | Luật / Lớp | Vị trí | Bằng chứng | Yêu cầu khắc phục |
|---|---|---|---|---|
| **`P0-P2-01`** | Luật 6, K8 / **L1, L3** | `packages/tools-security/src/`, `package.json` | Thiếu hoàn toàn `security.redact`, `security.smart-redact`, `security.sanitize` và script `pnpm test:redaction` (`EXIT=1`). Không thể kiểm chứng tấn công 0% rò rỉ trên `sample_vietnamese_redact.pdf` (`001099000123`, `0901234567`, `19030000111222`). | Triển khai xóa thật content stream/ảnh/annot/form/metadata (chữ nhật + Freehand) và Smart Redact (VN + Quốc tế, recall ≥ 95%, precision ≥ 85%); bổ sung `pnpm test:redaction` kiểm chứng bằng `pdftotext` + `qpdf --qdf`. |
| **`P0-P2-02`** | Luật 6, R5 / **L1, L3** | `packages/tools-security/src/`, `tests/fixtures/` | Thiếu hoàn toàn `sign.digital` (PKCS#7 `.p12` + Windows Cert Store), `sign.verify` (CRL/OCSP mặc định offline + báo cáo PDF) và fixture `tests/fixtures/test_signer.p12`. | Triển khai ký/xác thực PKCS#7 đảm bảo khóa riêng không ghi ra đĩa/localStorage/OPFS/log/Sentry, phát hiện sửa 1 byte, mặc định không gửi mạng CRL/OCSP, kèm `test_signer.p12` tự ký. |

### P1 — Cao / Cấm qua cổng (4 lỗi)
| ID | Luật / Lớp | Vị trí | Bằng chứng | Yêu cầu khắc phục |
|---|---|---|---|---|
| **`P1-P2-01`** | PLAN 5, K1 / **L3, L5** | `packages/tools-pdf/src/` | Mới hoàn tất 3 công cụ Cụm 1 (`edit.editor`, `edit.annotate`, `edit.text-replace`). Thiếu `forms.fill`, `forms.create` (auto-calc, Mark Style, Barcode), `forms.detect` (OpenCV.js ≥ 80% recall), `pdf.compare` (text + pixel slider 60fps), `pdf.copy-content`, `pdf.layers`, `pdf.measure`, Presentation/Liquid Mode. | Hoàn tất các cụm còn lại của Phase 2A kèm golden test, số liệu recall `forms.detect`, và E2E `pdf.compare` (Light/Dark offline). |
| **`P1-P2-02`** | PLAN 5, K4 / **L3, L4** | `packages/tools-ocr/src/index.ts`, `package.json` | `tools-ocr` là stub rỗng (`ocrPlugins = []`); `pnpm test:ocr` báo `Command not found` (`EXIT=1`). | Triển khai `ocr.searchable` (`vie+eng`, Force OCR, phát hiện sai ngôn ngữ, sửa Fraktur/`i`/`ı`), `ocr.scan-tools` và `pnpm test:ocr` đạt CER ≤ 5% (sạch) / ≤ 12% (khó). |
| **`P1-P2-03`** | PLAN 5, K1, K2 / **L2, L3, L4** | `packages/tools-optimize/src/`, `packages/tools-media/src/index.ts` | Thiếu `optimize.compress` (3 mức + mục tiêu X MB, ≥ 50% scan), `optimize.space-audit`, `optimize.linearize`, `pdf.to-markdown`/`extract-text`/`extract-tables` và toàn bộ bộ iLoveIMG cục bộ (`img.compress`..`img.ai-cleanup`, `img.blur-privacy`). | Hoàn tất toàn bộ công cụ Phase 2B kèm golden test và E2E chặn mạng xác nhận `img.blur-privacy`/`ai-cleanup` 100% cục bộ. |
| **`P1-P2-04`** | Luật 5, 12, R9 / **L3, L6** | Git working tree | Toàn bộ Phase 2 Cụm 1 (16 file modified + 18+ file untracked gồm `tests/fixtures/phase2/`) đang uncommitted trên nền `367d879`. | Tách commit fixture `tests/fixtures/phase2/**` riêng và commit mã nguồn từng Milestone sạch theo Luật 12 trước mỗi lần Re-Audit. |

### P2 — Trung bình / Theo dõi hồi quy (4 lỗi)
| ID | Luật / Lớp | Vị trí | Bằng chứng | Yêu cầu khắc phục |
|---|---|---|---|---|
| `P2-04` *(REOPENED)* | Quản trị / **L6** | `AGENTS.md`, `CLAUDE.md`, `AUDIT_LEADER.md`, `PROGRESS.md` | `367d879` sửa `AGENTS.md` nhưng không đồng bộ `CLAUDE.md` (`MATCH=False`) và thêm 2 file trùng lặp lỗi thời ở gốc repo (`AUDIT_LEADER.md`, `PROGRESS.md`). | Đồng bộ lại `CLAUDE.md` với `AGENTS.md` và xóa 2 file rác ở gốc repo (chỉ giữ `docs/AUDIT_LEDGER.md` & `docs/PROGRESS.md`). |
| `P2-P1-01` *(Phase 1)* | Windows 11 / **L6** | `apps/desktop/src-tauri/msix/AppxManifest.xml:70-83` | Khai báo `<desktop5:Verb Clsid=...>` nhưng thiếu `<com:ComServer>` & COM DLL (`IExplorerCommand`). | Đóng trước khi đóng gói MSIX v0.8. |
| `P2-P2-01` | AGENTS.md §2 / **L6** | `tests/e2e/offline.spec.ts`, `tests/e2e/phase2-cluster1.spec.ts` | Test E2E của Builder ghi đè ảnh thẳng vào `docs/audit/screenshots/` (vùng chỉ Auditor được ghi). | Chuyển thư mục xuất ảnh E2E sang `test-results/screenshots/` hoặc `docs/e2e-screenshots/` (ngoài `docs/audit/**`). |
| `P2-P2-02` | UX / **L5** | `apps/web/src/App.tsx:830-878` | Ở `edit.editor`, ảnh `phase2-editor-light.png` / `dark.png` cho thấy form thô `ToolWorkspace` (`JSON danh sách đối tượng chỉnh sửa: []` + nút `"Bắt đầu xử lý"` thứ hai) vẫn hiện dưới `<PdfCanvasEditor>`. | Ẩn hoặc thu gọn phần cấu hình JSON thô khi đã mở Canvas Editor trực quan (chỉ giữ phần tải tệp/kết quả đầu ra). |

### P3 — Thấp (3 lỗi)
| ID | Luật / Lớp | Vị trí | Bằng chứng | Yêu cầu khắc phục |
|---|---|---|---|---|
| `P3-03` *(Phase 0)* | Test / **L3** | `packages/tools-pdf/src/__tests__/merge.golden.test.ts:131-133` | Ngưỡng RAM hơi lỏng (giữ nguyên do khóa golden Luật 5; đã phủ strict bởi `bench-phase1.ts`). | Ghi chú theo dõi. |
| `P3-P1-02` *(Phase 1)* | i18n / **L5** | `apps/web/src/desktop-bridge.ts:25,45,59` | `App.tsx` đã sửa; còn 3 thông báo toast/fallback tiếng Việt hardcode trong `desktop-bridge.ts`. | Chuyển sang `packages/i18n`. |
| `P3-P2-01` | Luật 11 / **L5** | `apps/web/src/components/PdfCanvasEditor.tsx:439`, `packages/tools-pdf/src/shared/editor-model.ts:90` | Còn mã màu cũ `#2563EB` làm màu mặc định công cụ Underline; thanh footer vẫn hiển thị `v0.5.0 • Phase 1`. | Thay bằng màu token/accent hoặc màu mực chuẩn thiết kế và cập nhật nhãn phase/version. |

---

## 6. Việc chưa thể kiểm chứng độc lập

1. **Redaction (`K8`), Smart Redact, PKCS#7 Signing (`sign.digital`/`sign.verify`), Biểu mẫu (`forms.*`), So sánh (`pdf.compare`), OCR (`K4`), Nén thông minh (`optimize.compress`) và iLoveIMG cục bộ:** chưa thể kiểm chứng vì chưa được triển khai trong mã nguồn tại thời điểm kiểm toán.
2. **Xác thực chữ ký bằng công cụ ngoài `pdfsig`:** máy Audit hiện **chưa cài đặt `pdfsig`** (`pdfsig = NOT_FOUND` trong `PATH`). Khi kiểm toán Phase 2B cần cài Poppler `pdfsig` (hoặc chạy trong Docker/CI Linux) kết hợp kiểm thử mở file đã ký trên Adobe Acrobat Reader.
3. **Các mục máy thật chuyển tiếp từ Phase 1:** Menu chuột phải gốc Windows 11 trên MSIX thật (`P2-P1-01`), test GUI Desktop Tauri v2 khi tắt Wi-Fi vật lý (`capture_screen`, `CF_HDROP`, `Ctrl+S`), thanh toán MS Store IAP sandbox, đo SSIM Office → PDF (`K3` ở Phase 3), và GitHub remote Branch Protection.
