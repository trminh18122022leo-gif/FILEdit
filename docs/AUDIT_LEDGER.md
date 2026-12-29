# FILEdit — Sổ Kiểm toán Độc lập (AUDIT LEDGER)

> **Quyền ghi:** Chỉ Auditor độc lập được phép tạo/cập nhật file này và `docs/audit/*.md`. Tuyệt đối không sửa mã nguồn, config, test, fixture hoặc golden.
>
> **Điều kiện qua cổng Phase (PLAN.md Mục 6.1):**
> - **0 P0** (Chặn tuyệt đối) và **0 P1** (Cao)
> - Điểm tổng trung bình 6 lớp **L1–L6 ≥ 90%** và **không lớp nào dưới 80%**
> - 100% lệnh kiểm chứng được Auditor tự chạy lại độc lập trên ổ cứng tươi (không tin báo cáo Builder hay `docs/PROGRESS.md`)

---

## 1. Bảng Cổng Nghiệm thu (Phase Gates)

| Phase | Ngày kiểm toán | Commit SHA | L1 | L2 | L3 | L4 | L5 | L6 | Tổng L1–L6 | P0 / P1 / P2 / P3 | Kết luận | Báo cáo |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---|---|---|
| Phase 0 (Lần 1) | 2026-12-23 | `UNCOMMITTED (0 commits)` | 92% | 90% | 85% | 95% | 92% | 76% | 88.33% | `0 / 2 / 5 / 4` | **KHÔNG QUA CỔNG** | [phase-0.md](./audit/phase-0.md) |
| Phase 0 (Lần 2 — Re-Audit) | 2026-12-23 | `55d9689` (mốc `a4b9be3`) | 98% | 97% | 93% | 95% | 98% | 96% | 96.17% | `0 / 0 / 2 / 1` | **QUA CỔNG** | [phase-0.md](./audit/phase-0.md) |
| **Phase 0 (Final)** | 2026-12-23 | `db74525` (mốc `a4b9be3`) | 98% | 99% | 92% | 96% | 98% | 96% | **96.50%** | `0 / 0 / 2 / 1` | **QUA CỔNG** | [phase-0.md](./audit/phase-0.md) |
| **Phase 1 (Lần 1)** | 2026-12-23 | `UNCOMMITTED (trên f8d3102)` | 72% | 98% | 88% | 76% | 95% | 84% | **85.50%** | `1 / 2 / 5 / 4` | **KHÔNG QUA CỔNG** | [phase-1.md](./audit/phase-1.md) |
| **Phase 1 (Re-Audit — Final)** | 2026-12-24 | `4203875` (fixtures `1de63b1`) | 99% | 98% | 97% | 98% | 97% | 94% | **97.17%** | `0 / 0 / 1 / 2` | **QUA CỔNG** | [phase-1.md](./audit/phase-1.md) |
| **Phase 2 (Lần 1)** | 2026-12-28 | `UNCOMMITTED (trên 367d879)` | 35% | 95% | 38% | 84% | 88% | 72% | **68.67%** | `2 / 4 / 4 / 3` | **KHÔNG QUA CỔNG** | [phase-2.md](./audit/phase-2.md) |
| **Phase 2 (Lần 2)** | 2026-12-28 | `UNCOMMITTED (trên a5522fb)` | 68% | 90% | 80% | 82% | 89% | 74% | **80.50%** | `2 / 2 / 4 / 4` | **KHÔNG QUA CỔNG** | [phase-2.md](./audit/phase-2.md) |
| Phase 2 (Re-Audit) | — | — | — | — | — | — | — | — | — | — | Chưa kiểm toán | — |
| Phase 3 | — | — | — | — | — | — | — | — | — | — | Chưa kiểm toán | — |
| Phase 4 | — | — | — | — | — | — | — | — | — | — | Chưa kiểm toán | — |
| Phase 5 (v1.0) | — | — | — | — | — | — | — | — | — | — | Chưa kiểm toán | — |

---

## 2. Sổ Theo dõi Lỗi (Defect Register)

| ID | Phase phát hiện | Mức độ | Trạng thái | Luật / Lớp | Vị trí chính | Tóm tắt lỗi | Mốc đóng dự kiến |
|---|---|---|---|---|---|---|---|
| `P1-01` | Phase 0 | **P1** | `CLOSED (55d9689)` | Luật 5, R9 / L3 | Git repository | Đã có Commit mốc 0 `a4b9be3`; `git diff a4b9be3..db74525` cho fixtures & golden đều `EMPTY`. | Đã đóng |
| `P1-02` | Phase 0 | **P1** | `CLOSED (55d9689)` | Luật 1 / L6 | `apps/web/src/catalog.ts` (đã xóa), `tool.worker.ts`, `App.tsx` | Dùng chung `ToolDescriptor`, dispatch động qua `workerRegistry.resolve()`, nối thật `PluginRegistry`, `JobRunner`, `LicenseManager`. | Đã đóng |
| `P2-01` | Phase 0 | **P2** | `CLOSED (55d9689)` | Luật 9 / L2 | `scripts/license-check.mjs` | Đã duyệt thật 623 gói transitive `.pnpm` & 390 crates `Cargo.lock`; chặn `@ffmpeg/core@`, `libx264`, `libx265`. | Đã đóng |
| `P2-02` | Phase 0 | **P2** | `CLOSED (1de63b1)` | PLAN 4.3 / L3 | `tests/fixtures/` | 11 fixture Phase 0 nguyên vẹn + 50 fixture mới trong `tests/fixtures/phase1/` (tổng 61 tệp ≥ 60, đã commit riêng `1de63b1`, pass SHA-256). | Đã đóng |
| `P2-03` | Phase 0 | **P2** | `CLOSED (55d9689)` | CI / L6 | `.github/workflows/ci.yml`, `scripts/check-bundle-size.mjs` | Đã tách job `rust-check` (`windows-latest`) và sửa filter `web`. | Đã đóng |
| `P2-04` | Phase 0 | **P2** | `CLOSED (2ef2470)` | Quản trị / L6 | `AGENTS.md`, `CLAUDE.md` | `AGENTS.md` và `CLAUDE.md` khớp 100% SHA-256 (`AGENTS_CLAUDE_MATCH=True`), đã xóa 2 file rác trùng ở gốc repo. | Đã đóng |
| `P2-05` | Phase 0 | **P2** | `CLOSED (55d9689)` | Test / L1 | `packages/core/src/__tests__/security.test.ts`, `sentry.test.ts` | Đã bổ sung test `.txt` giả `.pdf` và test gọi trực tiếp `initSafeSentry()`. | Đã đóng |
| `P3-01` | Phase 0 | **P3** | `CLOSED (55d9689)` | Luật 11 / L5 | `packages/ui/src/styles/tokens.css`, `BentoHome.tsx`, `ToolWorkspace.tsx` | Dùng `--text-on-accent`; 0 hardcode `#FFFFFF` ngoài `tokens.css`. | Đã đóng |
| `P3-02` | Phase 0 | **P3** | `CLOSED (55d9689)` | i18n / L5 | `packages/i18n/src/index.ts`, `BentoHome.tsx`, `AppShell.tsx` | Chuyển `activeToolsHeading` & `footerMeta` sang `packages/i18n`. | Đã đóng |
| `P3-03` | Phase 0 | **P3** | `OPEN` | Test / L3 | `packages/tools-pdf/src/__tests__/merge.golden.test.ts:131-133` | Ngưỡng kiểm tra RAM hơi lỏng; đã phủ strict `--expose-gc` trong `scripts/bench-phase1.ts`. | Khóa theo Luật 5 (đã phủ bởi `bench-phase1.ts`) |
| `P3-04` | Phase 0 | **P3** | `CLOSED (55d9689)` | Windows FS / L1 | `apps/desktop/src-tauri/src/storage.rs` | Đã chặn tên thiết bị NTFS & trailing dot/space. | Đã đóng |
| **`P0-P1-01`** | Phase 1 | **P0** | `CLOSED (4203875)` | Luật 6 / **L1** | `packages/core/src/presets.ts`, `ToolWorkspace.tsx:848-856`, `presets.test.ts` | `stripSensitiveOptions` lọc sạch khóa mật khẩu cả khi lưu lẫn nạp; unit + E2E PASS. | Đã đóng |
| **`P1-P1-01`** | Phase 1 | **P1** | `CLOSED (1de63b1 + 4203875)` | Luật 5, R9 / **L3, L6** | Git repository | 2 commit tách biệt ký `GPG=G` (`1de63b1` fixtures-only, `4203875` code), 0 sửa fixtures/golden Phase 0. | Đã đóng |
| **`P1-P1-02`** | Phase 1 | **P1** | `CLOSED (4203875)` | DoD 3.2, K5 / **L4** | `package.json:22`, `scripts/bench-phase1.ts` | Chạy `node --expose-gc --import tsx`; PASS ổn định (`Live +0.02%`, `Heap +0.04%`, `RSS +0.77%`). | Đã đóng |
| `P2-P1-01` | Phase 1 | **P2** | `OPEN` | Windows 11 / L6 | `apps/desktop/src-tauri/msix/AppxManifest.xml:70-83` | Khai báo `<desktop5:Verb Clsid=...>` nhưng thiếu `<com:ComServer>` và COM DLL (`IExplorerCommand`). | Trước đóng gói MSIX |
| `P2-P1-02` | Phase 1 | **P2** | `CLOSED (4203875)` | DoD, Luật 2 / L4 | `apps/web/src/App.tsx:142,160`, `packages/core/src/file-store.ts:108-126` | Dọn outputs & `clear()` lúc khởi động/`beforeunload`; `OpfsFileStore.clear()` quét sạch file mồ côi. | Đã đóng |
| `P2-P1-03` | Phase 1 | **P2** | `CLOSED (4203875)` | Windows Native / L3 | `apps/web/src/App.tsx:104,144-155,431` | Lưu đường dẫn từ Tauri `get_launch_files` vào `sourcePathRef.current` và truyền vào `saveQuickAtomic`. | Đã đóng |
| `P2-P1-04` | Phase 1 | **P2** | `CLOSED (4203875)` | Test / L3 | `tests/e2e/offline.spec.ts` | FLOW 5 nối chuỗi `pdf.merge → pdf.page-numbers (roman-upper) → download` (`%PDF-`) & FLOW 9 assert `localStorage` sạch mật khẩu. | Đã đóng |
| `P3-P1-01` | Phase 1 | **P3** | `CLOSED (4203875)` | UI / L5 | `packages/ui/src/components/BentoHome.tsx:105` | Cập nhật `plannedCount: 22` cho nhóm *Edit & Forms*. | Đã đóng |
| `P3-P1-02` | Phase 1 | **P3** | `OPEN` | i18n / L5 | `apps/web/src/desktop-bridge.ts:25,45,59` | Còn 3 thông báo toast hardcode tiếng Việt khi ở chế độ `en`. | Phase 3 / trước v1.0 |
| `P3-P1-03` | Phase 1 | **P3** | `CLOSED (4203875)` | Luật 2 / L1 | `packages/tools-pdf/src/shared/fonts.ts:39-40` | Chuyển sang `import.meta.url`; quét tĩnh 0 lời gọi `process.cwd()` thực thi. | Đã đóng |
| **`P0-P2-01`** | Phase 2 | **P0** | `CLOSED (Phase 2 Lần 2)` | Luật 6, K8 / **L1, L3** | `packages/tools-security/src/redact.ts`, `smart-redact.ts`, `redaction.k8.test.ts` | `pnpm test:redaction` **21/21 (0% rò rỉ)** qua 3 engine; tấn công độc lập `sample_vietnamese_redact.pdf` trả 0; Smart Redact Recall **100%** / Precision **100%**. | Đã đóng |
| **`P0-P2-02`** | Phase 2 | **P0** | `OPEN` | Luật 6, R5 / **L1, L3** | `packages/tools-security/src/sign-verify.ts:56`, `packages/core/src/presets.ts:15-16`, `sign-digital.meta.ts:5` | `fromDer(derBytes, false)` ném `Unparsed DER bytes remain...` (FAIL `pnpm test:golden` `119/120`); `p12Base64` (private key PKCS#12) **rò rỉ plaintext vào `localStorage["filedit.presets.v1"]`**. | **Bắt buộc đóng trước Re-Audit Phase 2** |
| **`P0-P2-03`** | Phase 2 | **P0** | `OPEN` | Luật 3, K4 / **L1, L2, L4** | `packages/tools-ocr/src/ocr-searchable.ts:74`, `apps/web/public/` | `ocr.searchable` chạy offline trên trình duyệt cố tải `https://cdn.jsdelivr.net/npm/tesseract.js@v7.0.0/dist/worker.min.js` → `Uncaught NetworkError`. | **Bắt buộc đóng trước Re-Audit Phase 2** |
| **`P1-P2-01`** | Phase 2 | **P1** | `CLOSED (Phase 2 Lần 2)` | PLAN 5, K1 / **L3, L5** | `packages/tools-pdf/src/` | Đủ `forms.fill`, `forms.create` (`/AA /C` + Barcode), `forms.detect` (**82.0% recall**), `pdf.compare`, `pdf.copy-content`, `pdf.layers`, `pdf.measure`, Reader Liquid/Presentation. | Đã đóng |
| **`P1-P2-02`** | Phase 2 | **P1** | `CLOSED (Node K4) / xem P0-P2-03` | PLAN 5, K4 / **L3, L4** | `packages/tools-ocr/src/` | `pnpm test:ocr` Node PASS (`CLEAN CER=0.00%`, `SKEWED CER=4.94%`, Fraktur `ſ→s`). Nhánh offline trình duyệt tách thành lỗi chặn **`P0-P2-03`**. | Theo dõi qua `P0-P2-03` |
| **`P1-P2-03`** | Phase 2 | **P1** | `CLOSED (Phase 2 Lần 2)` | PLAN 5, K1, K2 / **L2, L3, L4** | `packages/tools-optimize/src/`, `packages/tools-media/src/` | `optimize.compress` (`-99.0%`), `space-audit`, `linearize`, `pdf.to-markdown`/`extract-*`, và 10 công cụ `tools-media` (100% cục bộ, `0` request ngoài). | Đã đóng |
| **`P1-P2-04`** | Phase 2 | **P1** | `OPEN` | Luật 5, 12, R9 / **L3, L6** | Git working tree | Cụm 2–5 (36+ file modified + >100 file untracked gồm 27 fixtures Phase 2 mới) chưa commit trên `a5522fb`. | **Bắt buộc đóng trước Re-Audit Phase 2** |
| **`P1-P2-05`** | Phase 2 | **P1** | `OPEN` | AGENTS.md §2, Luật 7 / **L6** | `docs/audit/phase-2.md`, `docs/AUDIT_LEDGER.md` | Working tree trước khi Auditor ghi đã xóa `docs/audit/phase-2.md` (`D`) và hoàn tác `docs/AUDIT_LEDGER.md` từ `2ef2470`. | **Bắt buộc đóng trước Re-Audit Phase 2** |
| `P2-P2-01` | Phase 2 | **P2** | `OPEN` | AGENTS.md §2 / L6 | `tests/e2e/offline.spec.ts`, `phase2-cluster1.spec.ts`, `phase2-full.spec.ts` | Test E2E của Builder ghi đè ảnh thẳng vào `docs/audit/screenshots/` (vùng chỉ Auditor được ghi). | Trước Re-Audit Phase 2 |
| `P2-P2-02` | Phase 2 | **P2** | `OPEN` | UX / L5 | `apps/web/src/App.tsx:833-980` | Ở `edit.editor`, form thô `ToolWorkspace` (`[]` + nút `"Bắt đầu xử lý"` thứ 2) vẫn hiển thị dưới `<PdfCanvasEditor>`. | Trước Re-Audit Phase 2 |
| `P2-P2-03` | Phase 2 | **P2** | `OPEN` | Luật 4 / L3 | `packages/tools-ocr/src/__tests__/ocr.k4.test.ts:110` | Assertion yếu `toBeDefined()` cho `wrongLanguageDetected`, chưa kiểm `toBe(true)` và text khôi phục Force OCR. | Trước Re-Audit Phase 2 |
| `P3-P2-01` | Phase 2 | **P3** | `OPEN` | Luật 11 / L5 | `PdfCanvasEditor.tsx:439`, `editor-model.ts:90`, `packages/i18n` | Còn mã màu cũ `#2563EB` mặc định công cụ Underline; thanh footer vẫn ghi `v0.5.0 • Phase 1`. | Trước Re-Audit Phase 2 |
| `P3-P2-02` | Phase 2 | **P3** | `OPEN` | Luật 3 / L2 | Sentry client (`VITE_SENTRY_DSN`) | Playwright probe OCR ghi nhận 1 request bị chặn tới `o4512644630970368.ingest.de.sentry.io` khi gặp lỗi. | Re-Audit Phase 2 |

---

## 3. Hạng mục chưa thể kiểm chứng độc lập trên máy Audit (sau Phase 2 Lần 2)

> **Đã hoàn tất kiểm chứng trực tiếp trong Phase 1–2:** Lighthouse K7 (`Perf 100 / A11y 95 / BP 100 / SEO 92 / PWA 100 / 0 external reqs`), Docker ADR-003 (`AGPL_CLEAN=true`, `1.14 GB`), GPG cục bộ (`commit.gpgsign=true`), Redaction K8 (`21/21` + tấn công độc lập 0% rò rỉ), OCR K4 trên Node (`0.00%` / `4.94%`), Smart Redact (`100%/100%`), `forms.detect` (`82.0%`), và `img.blur-privacy`/`img.ai-cleanup`/`pdf.compare` offline.

| # | Hạng mục | Lý do chưa kiểm chứng độc lập được | Người chịu trách nhiệm |
|---|---|---|---|
| 1 | Xác minh chữ ký PKCS#7 bằng công cụ ngoài `pdfsig` | Máy Audit chưa cài `pdfsig` (`NOT_FOUND` trong `PATH`). | Chủ dự án / CI cài Poppler `pdfsig` sau khi đóng `P0-P2-02` |
| 2 | Ký số thật qua Windows Certificate Store / USB Token | Chưa có chứng thư số thật để kiểm thử CNG/CSP End-to-End (`win_native.rs:514` chỉ đọc metadata). | Chủ dự án trên máy Windows thật |
| 3 | Menu chuột phải gốc Windows 11 trên gói MSIX thật | Chưa build `.msix` (Luật 8) và `AppxManifest.xml` còn thiếu `<com:ComServer>` / COM DLL (`P2-P1-01`). | Chủ dự án + Builder trước phát hành MSIX |
| 4 | Test thủ công GUI Desktop Tauri v2 khi tắt Wi-Fi vật lý | Cần tự thử `capture_screen`, copy `CF_HDROP` (`Ctrl+V`) và `Ctrl+S` lưu ghi đè an toàn. | Chủ dự án trên máy Windows thật |
| 5 | Thanh toán Microsoft Store IAP thật (`get_store_license_status`) & SSIM Office → PDF (K3) | Cần Partner Center / PDF tham chiếu Microsoft Office ở Phase 3. | Chủ dự án / Builder |
| 6 | GitHub remote Branch Protection & required signed commits | `git remote -v` hiện rỗng. | Chủ dự án khi đẩy lên GitHub |
