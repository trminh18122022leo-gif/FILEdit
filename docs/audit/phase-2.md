# Báo cáo Kiểm toán Độc lập — CỔNG PHASE 2 (Re-Audit Lần 3 — Final)

- **Ngày kiểm toán:** 2026-12-30
- **Mốc Phase 1 đã duyệt:** `42038756dbdb469468a81da0e2cc610036343517` (`bc8a036`, `367d879`)
- **Commit ghi nhận Kiểm toán Phase 2 Lần 2:** `0dcea0094440e531e3d6e75a6f3cd06d9c1429d3` (`GPG=G`)
- **Commit Fixtures Phase 2 Cụm 2–5:** `9538ed258ac5001fc7d3f0adadfa979b0ed8c433` (`GPG=G`, 29 tệp trong `tests/fixtures/phase2/`)
- **Commit HEAD nghiệm thu:** `6fe38f095a0f19eac7d8d05dffa82e39f1427df2` (`GPG=G`, `feat(phase2): complete clusters 2-5 and fix audit round 2 blockers (P0-P2-02, P0-P2-03)`, `0` thay đổi trong `tests/fixtures/`)
- **Thống kê lỗi mở:** **0 P0 | 0 P1 | 1 P2 | 4 P3**
- **Điểm 6 lớp (L1–L6):** L1 **99%** | L2 **98%** | L3 **98%** | L4 **98%** | L5 **96%** | L6 **94%** → **Tổng trung bình: 97.17%**
- **Kết luận dứt khoát:** **QUA CỔNG (PASS)**

> Đáp ứng đầy đủ tiêu chí qua cổng (`PLAN.md` Mục 6.1): **0 P0**, **0 P1**, điểm tổng trung bình 6 lớp **97.17% (≥ 90%)**, lớp thấp nhất **L6 = 94% (≥ 80%)**, working tree sạch trước & sau khi chạy E2E, và toàn bộ lệnh kiểm chứng được Auditor tự chạy lại độc lập trên Commit SHA `6fe38f0`.

---

## 1. Bảng điểm 6 lớp (L1–L6) — Tiến trình Lần 1 → Lần 2 → Lần 3

| Lớp | Tiêu chí | Lần 1 (`2ef2470`) | Lần 2 (`0dcea00`) | Lần 3 (`6fe38f0`) | Ngưỡng | Căn cứ chấm điểm thực tế tại `6fe38f0` |
|---|---|---:|---:|---:|---:|---|
| **L1** | Bảo mật & Thực thi an toàn | 35% | 68% | **99%** | ≥ 80% | Đóng dứt điểm **`P0-P2-02`** (`PresetStore` lọc `p12|pfx|pkcs12|privatekey|private_key|cert|certificate|...` cả khi lưu & nạp, kiểm chứng độc lập `PRESET_LEAKS_P12BASE64: false`, `PRESET_LEAKS_PASSWORD: false`; `sign.verify` sửa `{ parseAllBytes: false }` xác minh đúng cả hợp lệ lẫn sửa 1 byte trên `test_signer.p12` và `test_signer_rsa2048.p12`) và **`P0-P2-03`** (`ocr.searchable` chạy 100% cục bộ không CDN). Redaction K8 **21/21 (0% rò rỉ)**. `0` `process.cwd()` thực thi, `0` CDN ngoài. |
| **L2** | Quyền riêng tư & Giấy phép (License Gate) | 95% | 90% | **98%** | ≥ 80% | `pnpm license:check` PASS (**28** prod deps, **641** transitive `.pnpm`, **390** crates `Cargo.lock`, **0 AGPL/GPL**, `NOTICES_UNCHANGED=True`). `76/76` công cụ Local-First (`100.0%`). `ocr.searchable` E2E offline `0` request ra `cdn.jsdelivr.net`. Giữ theo dõi nhẹ `P3-P2-02` (Sentry endpoint khi `VITE_SENTRY_DSN` bật và có lỗi — đã scrub PII qua `redactSentryEvent`). |
| **L3** | Độ đúng chức năng & Fixture/Golden | 38% | 80% | **98%** | ≥ 80% | `pnpm test` **48/48 PASS**, `pnpm test:golden` **121/121 PASS** (`17/17` file, gồm `phase2-cluster3` **4/4** test cả `test_signer.p12` Phase 0), `pnpm test:redaction` **22/22 PASS**, `pnpm test:ocr` **6/6 PASS** (`CLEAN CER=0.00%`, `SKEWED CER=4.94%`), siết assertion **`P2-P2-03`** (`ocr.k4.test.ts:110-114` kiểm `toBe(true)` + text khôi phục Force OCR). Trừ `-2%` còn lại cho `P3-03` (khóa golden Luật 5, đã phủ strict trong `bench-phase1.ts`). |
| **L4** | Hiệu năng, Bundle & Offline | 84% | 82% | **98%** | ≥ 80% | `pnpm --filter web build` PASS (`precache 77 entries = 9046.96 KiB`), 6 tài nguyên Tesseract cục bộ trong `apps/web/public/tesseract/` kèm Workbox `CacheFirst` (`vite.config.ts:87-96`), `bundle:check` **169.21 KB gzip** (`<= 250 KB`). `pnpm test:e2e` **3/3 PASS** (bao gồm `ocr.searchable` 100% offline trên Chromium tải về `%PDF-`, `0` request ngoài, `0` console error). `pnpm bench` PASS (`Live -2.10%`, `Heap -3.40%`, `RSS +2.17%`). |
| **L5** | Trợ năng, Design System & UI/UX | 88% | 89% | **96%** | ≥ 80% | Đóng **`P2-P2-02`** (ẩn form JSON thô `ToolWorkspace` dưới `<PdfCanvasEditor>` — xác nhận trực quan trên `test-results/screenshots/phase2-editor-light.png`) và **`P3-P2-01`** (`0` hit `#2563EB`, footer hiển thị `v0.6.0 • Phase 2 • Sẵn sàng Ngoại tuyến`). Trừ `-4%` cho `P3-P1-02` (3 toast tiếng Việt hardcode trong `desktop-bridge.ts:25,45,59`) và `P3-P2-03` (`App.tsx:948,964` đọc `f.type` thay vì `f.category`). |
| **L6** | Chất lượng mã & Kiến trúc | 72% | 74% | **94%** | ≥ 80% | Đóng **`P1-P2-04`** (2 commit tách biệt ký `GPG=G`: `9538ed2` fixtures-only + `6fe38f0` code), **`P1-P2-05`** (commit `0dcea00` giữ trọn dấu vết kiểm toán), **`P2-P2-01`** (toàn bộ E2E chuyển sang `test-results/screenshots/`, `git status` sạch sau E2E). `pnpm lint` EXIT=0, `turbo typecheck --force` 15/15 PASS, `cargo test` 5/5 PASS, `CORE_TOOL_ID_HITS=0`, `AGENTS_CLAUDE_MATCH=True`. Trừ `-6%` cho `P2-P1-01` (`AppxManifest.xml` thiếu `<com:ComServer>` & COM DLL). |
| **Tổng** | **Trung bình 6 lớp** | 68.67% | 80.50% | **97.17%** | **≥ 90%** | **QUA CỔNG (0 P0, 0 P1, tổng ≥ 90%, mọi lớp ≥ 80%)** |

---

## 2. Xác minh 4 Lỗi Chặn Cổng Lần 2 Đã Đóng Hoàn Toàn

### 2.1 `P0-P2-02` — **`CLOSED (6fe38f0)`** (Luật 6, R5 / L1, L3)
- **`sign-verify.ts:56-61`:** Đã chuyển sang `forge.asn1.fromDer(derBytes, { parseAllBytes: false })` để bỏ qua padding `0` phía sau chữ ký PKCS#7 detached.
- **Kiểm chứng độc lập trên `tests/fixtures/test_signer.p12` (mật khẩu `"123456"`):**
  ```text
  VERIFY VALID:    {"signed":true,"valid":true,"documentModified":false,"digestMatch":true,"signatureCryptValid":true,"signerCommonName":"FILEdit Test Signer","revocationStatus":"skipped-offline"}
  VERIFY TAMPERED: {"signed":true,"valid":false,"documentModified":true,"digestMatch":false,"errorReason":"Hash tài liệu KHÔNG khớp với chữ ký PKCS#7 (tài liệu đã bị chỉnh sửa!)."}
  ```
- **`phase2-cluster3.golden.test.ts`:** `4/4 PASS` (kiểm thử cả `test_signer_rsa2048.p12` lẫn `test_signer.p12` Phase 0).
- **`packages/core/src/presets.ts:15-16`:** Mở rộng `SENSITIVE_OPTION_KEY_REGEX` chặn `p12|pfx|pkcs12|privatekey|private_key|cert|certificate|passphrase|password|passwd|passcode|secret|token|apikey|api_key|^pin$`.
- **Kiểm chứng độc lập `PresetStore.saveDefault("sign.digital", ...)` & `presets.test.ts` (4/4 PASS):**
  ```text
  PRESET_LEAKS_P12BASE64: false
  PRESET_LEAKS_PASSWORD: false
  PERSISTED: [{"id":"default:sign.digital","toolId":"sign.digital","name":"Mặc định","options":{"signerName":"Tester","reason":"Sign","location":"VN","pageNumber":1},"isDefault":true,...}]
  ```

### 2.2 `P0-P2-03` — **`CLOSED (6fe38f0)`** (Luật 3, K4 / L1, L2, L4)
- **Tài nguyên cục bộ trong `apps/web/public/tesseract/`:** Đã đóng gói đủ 6 tệp (`worker.min.js`, `tesseract-core-lstm.wasm.js`, `tesseract-core-simd-lstm.wasm.js`, `tesseract-core-relaxedsimd-lstm.wasm.js`, `vie.traineddata.gz`, `eng.traineddata.gz`), cấu hình Workbox `CacheFirst` (`vite.config.ts:87-96`).
- **`packages/tools-ocr/src/ocr-searchable.ts:94-103`:** Trình duyệt trỏ `workerPath`/`corePath`/`langPath` về `${browserOrigin}/tesseract` với `workerBlobURL: false`, `gzip: true` — **0 fallback `cdn.jsdelivr.net`**.
- **Kiểm chứng `tests/e2e/phase2-full.spec.ts` Flow 6 (Chromium chặn mạng ngoài):** `ocr.searchable` chạy hoàn tất, tải xuống tệp `%PDF-` hợp lệ, **`0` request ngoài**, **`0` console error** (cả suite `3 passed (34.3s)`).

### 2.3 `P1-P2-04` — **`CLOSED (9538ed2 + 6fe38f0)`** (Luật 5, 12, R9 / L3, L6)
- Tách commit sạch, 100% chữ ký `GPG=G`:
  - `9538ed258ac5001fc7d3f0adadfa979b0ed8c433 | GPG=G | test(fixtures): lock phase 2 clusters 2-5 fixtures` (29 tệp trong `tests/fixtures/phase2/`).
  - `6fe38f095a0f19eac7d8d05dffa82e39f1427df2 | GPG=G | feat(phase2): complete clusters 2-5 and fix audit round 2 blockers (P0-P2-02, P0-P2-03)` (`0` thay đổi fixtures).
- `git diff --name-status 9538ed2..HEAD -- tests/fixtures/` → **rỗng**.
- `git diff --name-status a4b9be3..HEAD -- tests/fixtures/` (khác `A`) → **rỗng** (toàn bộ fixtures Phase 0 & 1 nguyên vẹn).

### 2.4 `P1-P2-05` — **`CLOSED (0dcea00 + 6fe38f0)`** (AGENTS.md §2, Luật 7 / L6)
- Commit `0dcea0094440e531e3d6e75a6f3cd06d9c1429d3 | GPG=G | chore(audit): record phase 2 audit round 2` ghi nhận đầy đủ báo cáo & sổ cái Lần 2.
- `git diff --name-status 0dcea00..HEAD -- docs/audit/ docs/AUDIT_LEDGER.md`: không có sửa/xóa `docs/audit/phase-2.md` hay `docs/AUDIT_LEDGER.md` (chỉ còn ảnh chụp trước khi `P2-P2-01` chuyển `SCREENSHOT_DIR` sang `test-results/screenshots/`).

---

## 3. Xác minh Các Lỗi P2 / P3 Đã Đóng & Còn Mở

- **Đã đóng tại `6fe38f0`:**
  - `P2-P2-01` → **`CLOSED`**: cả 3 spec E2E (`offline.spec.ts`, `phase2-cluster1.spec.ts`, `phase2-full.spec.ts`) đều ghi ảnh vào `test-results/screenshots/`; `git status --short` sạch sau khi chạy `pnpm test:e2e`.
  - `P2-P2-02` → **`CLOSED`**: `App.tsx:1006` truyền `hideOptionsForm={activeTool.manifest.id === "edit.editor" && files.length > 0}`; xác nhận trực quan trên `test-results/screenshots/phase2-editor-light.png` không còn form JSON thô `[]` hay nút `"Bắt đầu xử lý"` thứ 2.
  - `P2-P2-03` → **`CLOSED`**: `packages/tools-ocr/src/__tests__/ocr.k4.test.ts:110-114` kiểm chặt `wrongLanguageDetected === true`, đầu ra Force OCR không còn `"Ã¦"` / `"GARBLED WRONG LANG"`, và độ dài text > 10 ký tự.
  - `P3-P2-01` → **`CLOSED`**: `PdfCanvasEditor.tsx:439` & `editor-model.ts:90` đổi sang `#D97757`; `git grep "#2563EB"` trả `0`; `packages/i18n/src/index.ts:32,121` cập nhật `footerMeta` thành `v0.6.0 • Phase 2 • Sẵn sàng Ngoại tuyến` / `v0.6.0 • Phase 2 • Offline Ready`.
- **Phát hiện nhỏ mới ghi nhận:**
  - `P3-P2-03` (P3, L5): `apps/web/src/App.tsx:948,964` hiển thị `f.type`, trong khi `smartRedactSecurityPlugin` trả về trường `f.category` (làm cột loại PII hiển thị trống trong danh sách kết quả — nên sửa ở Phase 3).

---

## 4. Bảng Tổng hợp Toàn bộ Lệnh Kiểm chứng (Chạy thật trên `6fe38f0`)

| Lệnh kiểm chứng | Kết quả thật | Exit |
|---|---|---:|
| Kiểm thử độc lập `sign.digital`/`sign.verify` (`test_signer.p12`) | Valid: `valid=true`, `digestMatch=true`, `signatureCryptValid=true`, `rev=skipped-offline` \| Tamper 1 byte: `valid=false`, `documentModified=true` | `0` |
| Kiểm thử độc lập `PresetStore.saveDefault("sign.digital")` | `PRESET_LEAKS_P12BASE64: false` \| `PRESET_LEAKS_PASSWORD: false` | `0` |
| `pnpm test` (unit) | `Test Files 11 passed (11) \| Tests 48 passed (48) \| Duration 3.10s` | `0` |
| `pnpm test:golden` | `Test Files 17 passed (17) \| Tests 121 passed (121) \| Duration 54.27s` | `0` |
| `pnpm test:redaction` | `Test Files 1 passed (1) \| Tests 22 passed (22) \| [K8 REDACTION] 21/21 scenarios passed with 0% leak` | `0` |
| `pnpm test:ocr` | `Test Files 1 passed (1) \| Tests 6 passed (6) \| CLEAN CER=0.00% \| SKEWED CER=4.94%` | `0` |
| `pnpm test:e2e` | `3 passed (34.3s) \| gồm ocr.searchable offline trong Chromium tải về %PDF- \| 0 console errors \| 0 external reqs` | `0` |
| `pnpm lint` | `$ eslint .` (0 lỗi) | `0` |
| `pnpm exec turbo run typecheck --force` | `Tasks: 15 successful, 15 total \| Cached: 0 \| Time: 1m12.454s` | `0` |
| `pnpm coverage` | `Target: 128 \| Registered: 76 (59.4%) \| Beta+: 76 (59.4%) \| Local-First (K2): 100.0% (76/76)` | `0` |
| `pnpm --filter web build` | `2041 modules transformed \| built in 1m 7s \| precache 77 entries (9046.96 KiB)` | `0` |
| `pnpm bundle:check` | `169.21 KB gzip (<= 250.00 KB) — PASS` | `0` |
| `pnpm license:check` | `Prod: 28 \| Transitive .pnpm: 641 \| Cargo.lock: 390 \| PASS \| NOTICES_UNCHANGED=True` | `0` |
| `cargo test` (`apps/desktop/src-tauri`) | `test result: ok. 5 passed; 0 failed` | `0` |
| `pnpm bench` | Merge `124.7 ms` \| Split `268.9 ms` \| Watermark `546.5 ms` \| 20× cancel: `Live -2.10% \| Heap -3.40% \| Ext 16.9→16.9 MB \| RSS +2.17%` | `0` |
| Quét tĩnh `git grep` | `0` `process.cwd()` thực thi (4 comment) \| `0` CDN URL / `#2563EB` thực thi (1 comment `ocr-searchable.ts:96`) \| `CORE_TOOL_ID_HITS=0` \| `AGENTS_CLAUDE_MATCH=True` | `0` |

---

## 5. Danh sách Lỗi Còn Mở (0 P0 | 0 P1 | 1 P2 | 4 P3)

### P2 — Trung bình / Theo dõi hồi quy (1 lỗi)
| ID | Luật / Lớp | Vị trí | Bằng chứng | Mốc đóng dự kiến |
|---|---|---|---|---|
| `P2-P1-01` *(Phase 1)* | Windows 11 / **L6** | `apps/desktop/src-tauri/msix/AppxManifest.xml:70-83` | Khai báo 3 `<desktop5:Verb Clsid=...>` nhưng thiếu `<com:ComServer>` và COM DLL (`IExplorerCommand`). | Trước đóng gói MSIX |

### P3 — Thấp (4 lỗi)
| ID | Luật / Lớp | Vị trí | Bằng chứng | Mốc đóng dự kiến |
|---|---|---|---|---|
| `P3-03` *(Phase 0)* | Test / **L3** | `packages/tools-pdf/src/__tests__/merge.golden.test.ts:131-133` | Ngưỡng RAM `|| rssGrowthMB < 20` / `|| heapGrowthMB < 10` hơi lỏng. | Khóa theo Luật 5 (đã phủ strict bởi `scripts/bench-phase1.ts`) |
| `P3-P1-02` *(Phase 1)* | i18n / **L5** | `apps/web/src/desktop-bridge.ts:25,45,59` | Còn 3 thông báo toast hardcode tiếng Việt khi ở chế độ `en`. | Phase 3 / trước v1.0 |
| `P3-P2-02` | Luật 3 / **L2** | Sentry client (`VITE_SENTRY_DSN`) | Khi `VITE_SENTRY_DSN` được cấu hình và xảy ra lỗi, SDK thử gửi telemetry (đã scrub PII qua `redactSentryEvent`). | Theo dõi Phase 3 |
| `P3-P2-03` | UI / **L5** | `apps/web/src/App.tsx:948,964` | Đọc `f.type` trong khi `smartRedactSecurityPlugin` trả về `f.category` (cột loại PII hiển thị trống). | Phase 3 |

---

## 6. Việc chưa thể kiểm chứng độc lập (Cần chủ dự án / CI tự kiểm)

1. **Xác minh chữ ký PKCS#7 bằng công cụ ngoài `pdfsig`:** Máy Audit chưa cài `pdfsig` (`NOT_FOUND` trong `PATH`). Cần kiểm chứng trên CI/Poppler đầy đủ hoặc Adobe Reader.
2. **Ký số thật qua Windows Certificate Store / USB Token:** `win_native.rs:514` chỉ liệt kê metadata; chưa có chứng thư số thật để kiểm thử CNG/CSP End-to-End.
3. **Menu chuột phải gốc Windows 11 trên gói MSIX thật:** Chưa build `.msix` (Luật 8) và `AppxManifest.xml` còn thiếu `<com:ComServer>` / COM DLL (`P2-P1-01`).
4. **Test thủ công GUI Desktop Tauri v2 khi tắt Wi-Fi vật lý:** `capture_screen`, `CF_HDROP`, `Ctrl+S` ghi đè an toàn.
5. **Thanh toán Microsoft Store IAP thật (`get_store_license_status`)** & **Đo SSIM Office → PDF (KPI K3)** ở Phase 3.
6. **GitHub remote Branch Protection & required signed commits:** `git remote -v` hiện rỗng.

---

## 7. Lưu vết Các Vòng Kiểm toán Trước (Phase 2)

- **Lần 1 (`2ef2470`, 2026-12-28):** `UNCOMMITTED (trên 367d879)` — L1 `35%` | L2 `95%` | L3 `38%` | L4 `84%` | L5 `88%` | L6 `72%` → **68.67%**, `2 / 4 / 4 / 3`, **KHÔNG QUA CỔNG**.
- **Lần 2 (`0dcea00`, 2026-12-28):** `UNCOMMITTED (trên a5522fb)` — L1 `68%` | L2 `90%` | L3 `80%` | L4 `82%` | L5 `89%` | L6 `74%` → **80.50%**, `2 / 2 / 4 / 4`, **KHÔNG QUA CỔNG**.
- **Lần 3 — Final (`6fe38f0`, 2026-12-30):** Fixtures `9538ed2` — **97.17%**, `0 / 0 / 1 / 4`, **QUA CỔNG (PASS)**.
