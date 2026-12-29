# Báo cáo Kiểm toán Độc lập — CỔNG PHASE 2 (Lần 2 — Full Phase 2A + 2B)

- **Ngày kiểm toán:** 2026-12-28
- **Mốc Phase 1 đã duyệt:** `42038756dbdb469468a81da0e2cc610036343517` (`bc8a036`, `367d879`)
- **Commit kiểm toán Phase 2 Lần 1:** `2ef2470f14a68ec19e5baa213ee94bc6720a3195` (`FAIL` `68.67%` — Cụm 1)
- **Commit HEAD hiện tại:** `a5522fbf167dd5781ec0c7c213aa9ca9497da6d5` (`feat(phase2): implement cluster 1 (edit.editor, edit.annotate, edit.text-replace)`, `GPG=G`, sau `91b8de7` fixtures Cụm 1)
- **Trạng thái kho mã nguồn kiểm toán:** `UNCOMMITTED (trên nền a5522fb)` — 36+ tệp modified & >100 tệp untracked (triển khai Cụm 2–5 + 27 fixtures Phase 2 mới + `tests/fixtures/phase2/manifest.json`; đồng thời working tree trước khi Auditor ghi có `D docs/audit/phase-2.md` và `M docs/AUDIT_LEDGER.md` hoàn tác dấu vết kiểm toán Lần 1 — ghi nhận **`P1-P2-05`**)
- **Thống kê lỗi mở:** **2 P0 | 2 P1 | 4 P2 | 4 P3**
- **Điểm 6 lớp (L1–L6):** L1 **68%** | L2 **90%** | L3 **80%** | L4 **82%** | L5 **89%** | L6 **74%** → **Tổng trung bình: 80.50%**
- **Kết luận dứt khoát:** **KHÔNG QUA CỔNG (FAIL)**

> Vi phạm điều kiện qua cổng (`PLAN.md` Mục 6.1): (1) Tồn tại **2 lỗi P0** (`P0-P2-02` rò rỉ `p12Base64` vào `localStorage` + `sign.verify` sập ASN.1 DER; `P0-P2-03` `ocr.searchable` tải `worker.min.js` từ `cdn.jsdelivr.net` làm vỡ chế độ offline); (2) Tồn tại **2 lỗi P1** (`P1-P2-04` Cụm 2–5 chưa commit; `P1-P2-05` working tree xóa/hoàn tác báo cáo & sổ cái kiểm toán `2ef2470`); (3) Điểm tổng **80.50%** (< 90%) và **2 lớp dưới 80%** (`L1 = 68%`, `L6 = 74%`).

---

## 1. Bảng điểm 6 lớp (L1–L6) — So sánh Lần 1 vs Lần 2

| Lớp | Tiêu chí | Lần 1 (`2ef2470`) | Lần 2 | Biến động | Ngưỡng | Căn cứ chấm điểm thực tế |
|---|---|---:|---:|---:|---:|---|
| **L1** | Bảo mật & Thực thi an toàn | 35% | **68%** | `+33%` | ≥ 80% | **Không đạt (< 80%).** **Đóng `P0-P2-01`:** Redaction K8 đạt **21/21 (0% rò rỉ)** qua cả 3 engine + tấn công độc lập sạch tuyệt đối. **Còn `P0-P2-02`:** `PresetStore` rò rỉ `p12Base64` (chứa private key PKCS#12) ra `localStorage["filedit.presets.v1"]` và `sign.verify` lỗi giải mã ASN.1 ngay trên tệp hợp lệ. Trừ thêm do `ocr.searchable` vi phạm chính sách 0 CDN (`P0-P2-03`). Điểm cộng: `0` lời gọi `process.cwd()` thực thi, `win_native.rs:514` chỉ đọc metadata Windows Cert Store. |
| **L2** | Quyền riêng tư & Giấy phép (License Gate) | 95% | **90%** | `-5%` | ≥ 80% | `pnpm license:check` PASS (**28** prod deps, **641** transitive `.pnpm`, **390** crates `Cargo.lock`, **0 AGPL/GPL**, `NOTICES_UNCHANGED=True`). `THIRD_PARTY_NOTICES.txt` ghi rõ `sharp@0.35.6` (`Apache-2.0`, liên kết động `libvips` `LGPL-3.0-or-later`), `tesseract.js` (`Apache-2.0`), `node-forge` (`BSD-3-Clause`). `76/76` công cụ Local-First (`100.0%`). **Trừ `-10%`** do `ocr.searchable` gọi ra `cdn.jsdelivr.net` (và Sentry endpoint) khi chạy trên trình duyệt chặn mạng (`P0-P2-03`). |
| **L3** | Độ đúng chức năng & Fixture/Golden | 38% | **80%** | `+42%` | ≥ 80% | **Vừa đạt ngưỡng 80%.** Đã đủ **76/128 công cụ (`59.4%`)**, `test:redaction` **22/22**, `test:ocr` **6/6**, `forms.detect` **82.0% recall**, `smart-redact` **100%/100%**, `edit.editor` **0 diff pixels** trang 2, `optimize.compress` **`-99.0%`**, `tools-media` **10/10**. **Trừ `-20%`** do `pnpm test:golden` **FAIL (`EXIT=1`, 119/120)** vì `sign.verify` sập trên `phase2-cluster3.golden.test.ts` (`P0-P2-02`), assertion yếu `toBeDefined()` trong `ocr.k4.test.ts:110` (`P2-P2-03`), và `P3-03` (`merge.golden.test.ts`). |
| **L4** | Hiệu năng, Bundle & Offline | 84% | **82%** | `-2%` | ≥ 80% | `pnpm --filter web build` PASS (`precache 77 entries = 9046.31 KiB`), `bundle:check` PASS (`169.15 KB gzip <= 250 KB`), `pnpm bench` PASS (`Live +0.02%`, `Heap +0.04%`, `RSS +0.77%`), `pnpm test:e2e` **3/3 PASS**. **Trừ `-18%`** do `ocr.searchable` **hỏng hoàn toàn khi offline trên trình duyệt** (`Uncaught NetworkError ... cdn.jsdelivr.net`, `P0-P2-03`) và chưa precache cục bộ worker/core/traineddata của Tesseract. |
| **L5** | Trợ năng, Design System & UI/UX | 88% | **89%** | `+1%` | ≥ 80% | Light/Dark & font tiếng Việt sắc nét trên 4 ảnh `phase2-editor-*.png` và `phase2-compare-slider-*.png`; kéo thanh trượt `CompareSlider` hoạt động mượt (`inset(0px 75% 0px 0px)` / `inset(0px 20% 0px 0px)`). Còn mở `P2-P2-02` (form JSON thô `ToolWorkspace` dưới `<PdfCanvasEditor>`), `P3-P1-02` (toast tiếng Việt hardcode trong `desktop-bridge.ts:25,45,59`), `P3-P2-01` (`#2563EB` tại `PdfCanvasEditor.tsx:439` & `editor-model.ts:90`; footer còn `v0.5.0 • Phase 1`). |
| **L6** | Chất lượng mã & Kiến trúc | 72% | **74%** | `+2%` | ≥ 80% | **Không đạt (< 80%).** `pnpm lint` EXIT=0, `turbo typecheck --force` 15/15 PASS, `cargo test` 5/5 PASS, `CORE_TOOL_ID_HITS=0`, `AGENTS_CLAUDE_MATCH=True`. **Trừ `-26%`** do: **`P1-P2-04`** (toàn bộ Cụm 2–5 chưa commit trên `a5522fb`), **`P1-P2-05`** (working tree xóa `docs/audit/phase-2.md` & hoàn tác `docs/AUDIT_LEDGER.md` từ `2ef2470`), `P2-P1-01` (`AppxManifest.xml` thiếu `<com:ComServer>` & COM DLL), `P2-P2-01` (E2E Builder ghi ảnh vào `docs/audit/screenshots/`). |
| **Tổng** | **Trung bình 6 lớp** | 68.67% | **80.50%** | `+11.83%` | **≥ 90%** | **KHÔNG QUA CỔNG (2 P0, 2 P1, tổng < 90%, L1 & L6 < 80%)** |

---

## 2. Kết quả Kiểm chứng Trực tiếp theo 4 Trụ cột Phase 2

### 2.1 Redaction K8 = 0% Rò rỉ & Smart Redact — **ĐẠT (`P0-P2-01 CLOSED`)**
- **`pnpm test:redaction` (`REDACTION_EXIT=0`):**
  ```text
  [K8 REDACTION] 21/21 scenarios passed with 0% leak across pdf.js + pdftotext + qpdf --qdf
  Test Files  1 passed (1) | Tests  22 passed (22) | Duration  6.03s
  ```
- **Kiểm tra mã nguồn `packages/tools-security/src/redact.ts`:** Xây dựng `PDFDocument.create()` hoàn toàn mới (`L262`), trang bị ảnh hưởng (cả hình chữ nhật `burnRectBlack` lẫn nét vẽ tự do `burnFreehandBlack`) được render ra RGBA ở DPI cao, đốt đen trực tiếp pixel (`0,0,0,255`) và nhúng lại thành PNG phẳng duy nhất — **xóa sạch** content stream text gốc, embedded image XObject, annotation, AcroForm field, lịch sử incremental update và gọi `wipePdfMetadata` (`L134–144`, `L304–306`).
- **Tấn công độc lập trên `tests/fixtures/sample_vietnamese_redact.pdf`:**
  ```text
  BEFORE contains 001099000123: true | 0901234567: true | 19030000111222: true
  === AFTER REDACT ATTACK (security.redact) ===
  TARGET 001099000123   -> pdftotext=0 | qpdf_qdf=0
  TARGET 0901234567     -> pdftotext=0 | qpdf_qdf=0
  TARGET 19030000111222 -> pdftotext=0 | qpdf_qdf=0
  === AFTER SMART-REDACT (kyc-vn) ON sample_vietnamese_redact.pdf ===
  TARGET 001099000123   -> pdftotext=0 | qpdf_qdf=0
  TARGET 0901234567     -> pdftotext=0 | qpdf_qdf=0
  TARGET 19030000111222 -> pdftotext=0 | qpdf_qdf=0
  ```
  (`qpdf --check` đầu ra PASS.)
- **Benchmark `security.smart-redact` (`phase2-cluster3.golden.test.ts`):**
  ```text
  [SMART REDACT BENCH] TP=11, GT=11, Pred=11, Recall=100.0%, Precision=100.0%
  ```
  (Đạt vượt xa ngưỡng Recall ≥ 95%, Precision ≥ 85%; đối chiếu `smart_redact_ground_truth.json` là tệp mới hợp lệ trong `tests/fixtures/phase2/`).

### 2.2 Ký số PKCS#7 & An toàn Khóa riêng — **KHÔNG ĐẠT (`P0-P2-02 OPEN`)**
- **Lỗi 1 — Sập giải mã ASN.1 trong `sign.verify` (chặn cả test golden):**
  - Thử nghiệm độc lập với `tests/fixtures/test_signer.p12` (mật khẩu `"123456"`) và test golden `tests/fixtures/phase2/test_signer_rsa2048.p12` (`"filedit-test-p12"`):
    ```text
    SIGN METADATA: { kind: "sign.digital", subFilter: "adbe.pkcs7.detached", byteRange: [0, 47614, 55808, 13238], signatureBytes: 1430 }
    VERIFY VALID METADATA: {
      signed: true, valid: false, documentModified: false, digestMatch: false, signatureCryptValid: false,
      revocationStatus: "skipped-offline",
      errorReason: "Lỗi giải mã PKCS#7: Unparsed DER bytes remain after ASN.1 parsing."
    }
    VERIFY TAMPERED METADATA: {
      signed: true, valid: false, documentModified: false,
      errorReason: "Lỗi giải mã PKCS#7: Unparsed DER bytes remain after ASN.1 parsing."
    }
    ```
  - **Nguyên nhân gốc:** `packages/tools-security/src/sign-verify.ts:56` gọi `forge.asn1.fromDer(derBytes, false)`, nhưng trong `node-forge@1.4.6/lib/asn1.js:469` tham số thứ 2 phải là object **`{ parseAllBytes: false }`** để bỏ qua chuỗi byte zero-padding phía sau chữ ký do `sign-digital.ts:251` ghi (`hexSig.padEnd(maxHexLen, "0")`). Vì vậy `sign.verify` trả `valid: false` ngay cả trên chữ ký hợp lệ và **làm FAIL `pnpm test:golden` (`119/120`, `EXIT=1`)**.
- **Lỗi 2 — Rò rỉ `p12Base64` (khóa riêng PKCS#12) vào `localStorage` qua `PresetStore`:**
  - `sign-digital.meta.ts:5` khai báo option `p12Base64`.
  - `packages/core/src/presets.ts:15-16` có `SENSITIVE_OPTION_KEY_REGEX = /password|passwd|secret|passcode|passphrase|token|apikey|api_key|privatekey|^pin$/i` — **không khớp `p12Base64`**.
  - Kiểm chứng trực tiếp:
    ```text
    PRESET_STORE_LEAKS_P12BASE64: true
    PRESET_STORE_LEAKS_PASSWORD: false
    PERSISTED: [{"id":"default:sign.digital",...,"options":{"p12Base64":"MIIK_FAKE_PRIVATE_KEY_PKCS12_PAYLOAD_BASE64",...}}]
    ```
- **Điểm đạt được:** `sign.verify` mặc định offline (`revocationStatus: "skipped-offline"`, không tự gọi CRL/OCSP); `apps/desktop/src-tauri/src/win_native.rs:514` (`list_windows_certificates`) chỉ đọc metadata (`subject`, `issuer`, `thumbprint_hex`, `has_private_key`), không export khóa riêng.

### 2.3 Editor Canvas, Biểu mẫu, Compare & Độ nguyên vẹn Tiếng Việt — **ĐẠT (kèm lỗi UI P2/P3)**
- **`edit.editor` (`phase2-cluster1.golden.test.ts`):** Trang 2 không chỉnh sửa có **`diffPixels === 0`** (`pixelmatch`); trích xuất `pdftotext` giữ nguyên `"ặ ữ ỳ ẵ Đ đ ế ộ ử"` và `"Đã duyệt"`.
- **`forms.create` / `forms.fill` (`phase2-cluster2.golden.test.ts`):** Xác nhận sinh `/AA /C` (`AFSimple_Calculate` `SUM`/`PRD`/`AVG`), Barcode QR và validation; `forms.fill` hỗ trợ cả 4 Mark Style (`check`, `cross`, `circle`, `square`) + `flatten`.
- **`forms.detect`:** `[FORMS.DETECT BENCH] recall=82.0% (41/50)` trên 10 biểu mẫu phẳng `flat_form_01..10.pdf` (đạt ngưỡng ≥ 80%).
- **Kiểm chứng Playwright offline & kéo thanh trượt:**
  - `phase2-cluster1.spec.ts` PASS (mở PDF 100 trang, thêm chữ/hình xoay 30°/con dấu, Undo/Redo, lưu nháp → reload → khôi phục nháp → xuất `%PDF-`).
  - Probe độc lập kéo `input[type="range"]` trên `pdf.compare`: `clip25: "inset(0px 75% 0px 0px)"`, `clip80: "inset(0px 20% 0px 0px)"`, `externalCount: 0`.
  - Ảnh kiểm chứng đã xem trực tiếp: `phase2-editor-light.png`, `phase2-editor-dark.png`, `phase2-compare-slider-light.png`, `phase2-compare-slider-dark.png` (xác nhận giao diện sạch đẹp, dấu tiếng Việt chuẩn; vẫn còn `P2-P2-02` và `P3-P2-01`).

### 2.4 OCR (K4), Nén thông minh, iLoveIMG Cục bộ & License Gate — **KHÔNG ĐẠT (`P0-P2-03 OPEN`)**
- **`pnpm test:ocr` trên Node (`OCR_EXIT=0`):**
  ```text
  [K4 OCR CLEAN]  CER=0.00% (<= 5% — PASS)
  [K4 OCR SKEWED] CER=4.94% (<= 12% — PASS)
  post-processes archaic Fraktur ſ->s and dotless ı->i cleanly: PASS
  ocr.scan-tools (deskew, crop, enhance): PASS
  ```
  *Ghi chú `P2-P2-03`:* `ocr.k4.test.ts:110` chỉ kiểm `expect(...wrongLanguageDetected).toBeDefined()` (nên đổi thành `toBe(true)` và assert nội dung Force OCR khôi phục).
- **LỖI CHẶN CỔNG `P0-P2-03` — `ocr.searchable` vỡ hoàn toàn khi offline trên trình duyệt:**
  - `packages/tools-ocr/src/ocr-searchable.ts:74` gọi `createWorker(langList, 1, cachePath ? { cachePath } : undefined)` mà **không cấu hình `workerPath`/`corePath`/`langPath` cục bộ**; `apps/web/public/` chưa chứa tài nguyên Tesseract.
  - Kết quả Playwright chặn mạng ngoài (Chromium cache):
    ```text
    4. ocr.searchable OFFLINE PROBE: {
      outputVisible: false,
      blockedExternal: [
        "https://cdn.jsdelivr.net/npm/tesseract.js@v7.0.0/dist/worker.min.js",
        "https://o4512644630970368.ingest.de.sentry.io/api/4512678329712720/envelope/..."
      ],
      errBanner: "Uncaught NetworkError: Failed to execute 'importScripts' on 'WorkerGlobalScope': The script at 'https://cdn.jsdelivr.net/npm/tesseract.js@v7.0.0/dist/worker.min.js' failed to load."
    }
    ```
  - Lưu ý bổ sung: mặc định `tesseract.js@7.0.0/src/worker/browser/defaultOptions.js` trỏ thẳng về `https://cdn.jsdelivr.net/npm/tesseract.js@v7.0.0/dist/worker.min.js` (vi phạm Luật 3).
- **Nén thông minh & Space Audit (`phase2-cluster4.golden.test.ts`):**
  - `optimize.compress` Extreme: **`7.39 MB -> 0.07 MB (-99.0%) in 1458 ms`** (≥ 50% — PASS).
  - Recommended: **`7.39 MB -> 0.15 MB (-98.0%)`** (≥ 20% — PASS).
  - Target 1 MB: **`actual=0.15 MB`** — PASS.
  - `optimize.space-audit` & `optimize.linearize` (Fast Web View kiểm bởi `qpdf`): PASS.
- **iLoveIMG Cục bộ (Playwright chặn mạng ngoài):**
  - `img.blur-privacy`: `ok: true, externalCount: 0, summary: "Đã làm mờ vĩnh viễn 1 vùng riêng tư trên 1 ảnh."`
  - `img.ai-cleanup`: `proBannerVisible: true, runDisabled: true, externalCount: 0` (đã đọc source `img-ai-cleanup.ts`: 100% xử lý pixel cục bộ, `0` lời gọi API đám mây).
- **License Gate (Luật 9):** `pnpm license:check` PASS (`Prod: 28 | Transitive .pnpm: 641 | Cargo.lock: 390 | NOTICES_UNCHANGED=True`). `THIRD_PARTY_NOTICES.txt:6,122,141` ghi rõ `sharp@0.35.6 — License: Apache-2.0 (dynamically linked libvips: LGPL-3.0-or-later)`; `0` thư viện AGPL/GPL lọt vào MSIX/Web.

---

## 3. Bảng Tổng hợp Toàn bộ Lệnh Kiểm chứng

| Lệnh kiểm chứng | Kết quả thật | Exit |
|---|---|---:|
| `pnpm test:redaction` | `22 passed (22) \| [K8 REDACTION] 21/21 scenarios passed with 0% leak` | `0` |
| Tấn công độc lập Redact (`sample_vietnamese_redact.pdf`) | `001099000123`, `0901234567`, `19030000111222` → `pdftotext=0 \| qpdf_qdf=0` (cả `redact` & `smart-redact`) | `0` |
| Kiểm thử độc lập `sign.digital`/`sign.verify` (`test_signer.p12`) | `valid=false`, `errorReason="Unparsed DER bytes remain after ASN.1 parsing."` (`P0-P2-02`) | `FAIL` |
| Kiểm thử độc lập `PresetStore.saveDefault("sign.digital")` | `PRESET_STORE_LEAKS_P12BASE64: true`, `PRESET_STORE_LEAKS_PASSWORD: false` (`P0-P2-02`) | `FAIL` |
| `pnpm test:ocr` (Node) | `6 passed (6) \| CLEAN CER=0.00% \| SKEWED CER=4.94%` | `0` |
| Playwright probe `ocr.searchable` (chặn mạng ngoài) | **FAIL:** chặn `cdn.jsdelivr.net/.../tesseract.js@v7.0.0/dist/worker.min.js` (`P0-P2-03`) | `FAIL` |
| `pnpm test` (unit) | `Test Files 11 passed (11) \| Tests 47 passed (47) \| Duration 1.23s` | `0` |
| `pnpm test:golden` | **`1 failed \| 16 passed (17) \| 1 failed \| 119 passed (120)`** (`sign.digital`/`sign.verify` fail) | **`1`** |
| `pnpm lint` | `$ eslint .` (0 lỗi) | `0` |
| `pnpm exec turbo run typecheck --force` | `Tasks: 15 successful, 15 total \| Cached: 0 \| Time: 22.705s` | `0` |
| `pnpm coverage` | `Target: 128 \| Registered: 76 (59.4%) \| Local-First (K2): 100.0% (76/76)` | `0` |
| `pnpm --filter web build` | `2041 modules transformed \| built in 8.25s \| precache 77 entries (9046.31 KiB)` | `0` |
| `pnpm bundle:check` | `169.15 KB gzip (<= 250.00 KB) — PASS` | `0` |
| `pnpm license:check` | `Prod: 28 \| .pnpm: 641 \| Cargo.lock: 390 \| PASS \| NOTICES_UNCHANGED=True` | `0` |
| `cargo test` (`apps/desktop/src-tauri`) | `test result: ok. 5 passed; 0 failed` | `0` |
| `pnpm bench` | Merge `124.4 ms` \| Split `108.2 ms` \| Watermark `87.1 ms` \| 20× cancel: `Live +0.02% \| Heap +0.04% \| RSS +0.77%` | `0` |
| `pnpm test:e2e` | `3 passed (17.2s) \| 0 console errors \| 0 external requests` | `0` |
| Playwright probe `img.*` & `pdf.compare` | `img.blur-privacy` OK (`0 ext`), `img.ai-cleanup` PRO upfront (`0 ext`), `CompareSlider` drag OK (`0 ext`) | `0` |
| Quét tĩnh `apps/` + `packages/` | `PROCESS_CWD_HITS=4` (chỉ comment) \| `CDN_HEX_HITS=2` (`#2563EB`) \| `CORE_TOOL_ID_HITS=0` \| `AGENTS_CLAUDE_MATCH=True` | `0` |

---

## 4. Danh sách Lỗi Mở & Lỗi Đã Đóng

### Lỗi Đã Đóng từ Lần 1 (`2ef2470`)
- **`P0-P2-01` → `CLOSED`:** `security.redact`, `security.smart-redact`, `security.sanitize` & `pnpm test:redaction` (`21/21` K8 0% rò rỉ).
- **`P1-P2-01` → `CLOSED`:** `forms.fill`, `forms.create`, `forms.detect` (82% recall), `pdf.compare`, `pdf.copy-content`, `pdf.layers`, `pdf.measure`, Reader Liquid/Presentation.
- **`P1-P2-03` → `CLOSED`:** `optimize.compress` (`-99.0%`), `optimize.space-audit`, `optimize.linearize`, `pdf.to-markdown`/`extract-*`, và 10 công cụ `tools-media` (iLoveIMG cục bộ).
- **`P2-04` → `CLOSED`:** `AGENTS.md` và `CLAUDE.md` khớp SHA-256 (`AGENTS_CLAUDE_MATCH=True`).

### P0 — Chặn tuyệt đối (2 lỗi)
| ID | Luật / Lớp | Vị trí | Bằng chứng | Yêu cầu khắc phục |
|---|---|---|---|---|
| **`P0-P2-02`** | Luật 6, R5 / **L1, L3** | `packages/tools-security/src/sign-verify.ts:56`, `packages/core/src/presets.ts:15-16`, `packages/tools-security/src/sign-digital.meta.ts:5` | (1) `forge.asn1.fromDer(derBytes, false)` ném `Unparsed DER bytes remain after ASN.1 parsing.` trên chữ ký hợp lệ (`test_signer.p12` & `test_signer_rsa2048.p12`) làm **FAIL `pnpm test:golden` (`119/120`)**; (2) `p12Base64` (chứa private key PKCS#12) **lọt plaintext vào `localStorage["filedit.presets.v1"]`** khi lưu Preset mặc định. | (1) Sửa `sign-verify.ts:56` thành `forge.asn1.fromDer(derBytes, { parseAllBytes: false })` và bổ sung test cho cả `test_signer.p12` & cắt đúng độ dài DER thực; (2) Thêm `p12|pfx|privatekey|certbase64|p12base64` vào `SENSITIVE_OPTION_KEY_REGEX` (`presets.ts`) + unit test xác nhận `localStorage` sạch `p12Base64`. |
| **`P0-P2-03`** | Luật 3, K4 / **L1, L2, L4** | `packages/tools-ocr/src/ocr-searchable.ts:74`, `apps/web/public/` | Khi chạy `ocr.searchable` trên trình duyệt chặn mạng ngoài, Tesseract cố nạp `https://cdn.jsdelivr.net/npm/tesseract.js@v7.0.0/dist/worker.min.js` → `Uncaught NetworkError` (`outputVisible: false`). | Đóng gói cục bộ `worker.min.js`, `tesseract-core*.wasm*` và `vie.traineddata`/`eng.traineddata` trong `apps/web/public/tesseract/` (hoặc nạp offline từ asset nội bộ), truyền `workerPath`/`corePath`/`langPath`/`workerBlobURL: false` vào `createWorker`, và thêm bài test Playwright E2E chạy `ocr.searchable` trong chế độ chặn mạng ngoài (`0` request ngoài). |

### P1 — Cao / Cấm qua cổng (2 lỗi)
| ID | Luật / Lớp | Vị trí | Bằng chứng | Yêu cầu khắc phục |
|---|---|---|---|---|
| **`P1-P2-04`** | Luật 5, 12, R9 / **L3, L6** | Git working tree | Toàn bộ Cụm 2–5 (36+ file modified + >100 file untracked gồm 27 fixtures Phase 2 mới) chưa được commit trên `a5522fb`. | Tách commit fixture (`tests/fixtures/phase2/**`) riêng và commit mã nguồn Phase 2 (sau khi đóng `P0-P2-02` & `P0-P2-03`) với chữ ký GPG `G`. |
| **`P1-P2-05`** | AGENTS.md §2, Luật 7 / **L6** | `docs/audit/phase-2.md`, `docs/AUDIT_LEDGER.md` | Working tree trước khi Auditor ghi đã xóa `docs/audit/phase-2.md` (`D`) và hoàn tác `docs/AUDIT_LEDGER.md` về trước commit `2ef2470`. | Không hoàn tác/xóa các file trong `docs/audit/` và `docs/AUDIT_LEDGER.md` (chỉ Auditor được phép ghi theo AGENTS.md §2). |

### P2 — Trung bình / Theo dõi hồi quy (4 lỗi)
| ID | Luật / Lớp | Vị trí | Bằng chứng | Mốc đóng dự kiến |
|---|---|---|---|---|
| `P2-P1-01` *(Phase 1)* | Windows 11 / L6 | `apps/desktop/src-tauri/msix/AppxManifest.xml:70-83` | Khai báo `<desktop5:Verb Clsid=...>` nhưng thiếu `<com:ComServer>` và COM DLL (`IExplorerCommand`). | Trước đóng gói MSIX |
| `P2-P2-01` *(Lần 1)* | AGENTS.md §2 / L6 | `tests/e2e/offline.spec.ts`, `phase2-cluster1.spec.ts`, `phase2-full.spec.ts` | Test E2E của Builder ghi đè ảnh thẳng vào `docs/audit/screenshots/` (vùng chỉ Auditor được ghi). | Chuyển sang `test-results/screenshots/` trước Re-Audit |
| `P2-P2-02` *(Lần 1)* | UX / L5 | `apps/web/src/App.tsx:833-980` | Ở `edit.editor`, form JSON thô `ToolWorkspace` (`[]` + nút `"Bắt đầu xử lý"` thứ 2) vẫn render phía dưới `<PdfCanvasEditor>`. | Ẩn hoặc thu gọn nâng cao trước Re-Audit |
| `P2-P2-03` | Luật 4 / L3 | `packages/tools-ocr/src/__tests__/ocr.k4.test.ts:110` | Test `ocr_wrong_lang_pdf.pdf` chỉ dùng `expect(...wrongLanguageDetected).toBeDefined()` (không kiểm `toBe(true)` và chưa kiểm text Force OCR). | Siết assertion trước Re-Audit |

### P3 — Thấp (4 lỗi)
| ID | Luật / Lớp | Vị trí | Bằng chứng | Mốc đóng dự kiến |
|---|---|---|---|---|
| `P3-03` *(Phase 0)* | Test / L3 | `packages/tools-pdf/src/__tests__/merge.golden.test.ts:131-133` | Ngưỡng RAM hơi lỏng (khóa theo Luật 5; đã phủ strict trong `scripts/bench-phase1.ts`). | Đã phủ bởi `bench-phase1.ts` |
| `P3-P1-02` *(Phase 1)* | i18n / L5 | `apps/web/src/desktop-bridge.ts:25,45,59` | Còn 3 thông báo toast hardcode tiếng Việt khi ở chế độ `en`. | Phase 3 / trước v1.0 |
| `P3-P2-01` *(Lần 1)* | Luật 11 / L5 | `PdfCanvasEditor.tsx:439`, `editor-model.ts:90`, `packages/i18n` | Còn mã màu cũ `#2563EB` mặc định công cụ Underline; footer vẫn hiển thị `v0.5.0 • Phase 1`. | Trước Re-Audit Phase 2 |
| `P3-P2-02` | Luật 3 / L2 | `tests/e2e/` / `sentry.ts` | Trong Playwright probe offline của OCR có 1 request bị chặn tới `o4512644630970368.ingest.de.sentry.io` do `VITE_SENTRY_DSN` đang bật khi lỗi xảy ra (đảm bảo scrubbing và không fail khi offline). | Kiểm tra lại ở Re-Audit Phase 2 |

---

## 5. Việc chưa thể kiểm chứng độc lập (Cần chủ dự án / CI tự kiểm)

1. **Xác minh chữ ký PKCS#7 bằng công cụ ngoài `pdfsig`:** Máy Audit hiện không có `pdfsig` trong `PATH` (`NOT_FOUND`). Cần cài Poppler đầy đủ (hoặc kiểm trên CI/Adobe Reader) sau khi đóng `P0-P2-02`.
2. **Ký số thật qua Windows Certificate Store / USB Token:** `win_native.rs:514` chỉ liệt kê metadata; chưa có chứng thư số thật để kiểm ký CNG/CSP End-to-End.
3. **Menu chuột phải gốc Windows 11 trên gói MSIX thật:** Chưa build `.msix` (Luật 8) và `AppxManifest.xml` còn thiếu `<com:ComServer>` / COM DLL (`P2-P1-01`).
4. **Test thủ công GUI Desktop Tauri v2 khi tắt Wi-Fi vật lý:** `capture_screen`, `CF_HDROP`, `Ctrl+S` ghi đè nguyên tử.
5. **Thanh toán Microsoft Store IAP thật (`get_store_license_status`)** & **Đo SSIM Office → PDF (KPI K3)** ở Phase 3.
6. **GitHub remote Branch Protection & required signed commits:** `git remote -v` hiện rỗng.

---

## 6. Lưu vết Kiểm toán Phase 2 Lần 1 (`2ef2470`, 2026-12-28)

- **Commit:** `UNCOMMITTED (trên nền 367d879)` — chỉ mới có Phase 2A Cụm 1 (`edit.editor`, `edit.annotate`, `edit.text-replace`).
- **Điểm L1–L6:** L1 `35%` | L2 `95%` | L3 `38%` | L4 `84%` | L5 `88%` | L6 `72%` → **Tổng: 68.67%**
- **Thống kê lỗi:** `2 P0` (`P0-P2-01`, `P0-P2-02`) | `4 P1` (`P1-P2-01..04`) | `4 P2` (`P2-04`, `P2-P1-01`, `P2-P2-01`, `P2-P2-02`) | `3 P3` (`P3-03`, `P3-P1-02`, `P3-P2-01`)
- **Kết luận Lần 1:** **KHÔNG QUA CỔNG (FAIL)**. Sang Lần 2 đã đóng `P0-P2-01`, `P1-P2-01`, `P1-P2-03`, `P2-04`, nhưng phát sinh `P0-P2-03` (OCR offline CDN) và `P1-P2-05` (mất dấu vết `docs/audit/`), còn `P0-P2-02` & `P1-P2-04` chưa xong.
