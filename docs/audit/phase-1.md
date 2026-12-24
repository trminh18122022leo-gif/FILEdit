# Báo cáo Kiểm toán Độc lập — CỔNG PHASE 1 (Lõi Local-First 43 công cụ, Windows 11 Native & Gói Free/Pro v0.5)

- **Ngày kiểm toán:** 2026-12-23
- **Mốc Phase 0 đã duyệt:** `db74525` (`f8d3102` bổ sung `CLAUDE.md` và báo cáo Phase 0 Final)
- **Commit SHA hiện tại:** `UNCOMMITTED (working tree trên nền f8d3102)` — `HEAD = f8d3102f0e21a633ba1e6d69dea0a9a74b96692e`; **toàn bộ thay đổi Phase 1 (37 file modified + 130+ file untracked) chưa được commit**
- **Thống kê lỗi mở:** **1 P0 | 2 P1 | 5 P2 | 4 P3**
- **Điểm 6 lớp (L1–L6):** L1 **72%** | L2 **98%** | L3 **88%** | L4 **76%** | L5 **95%** | L6 **84%** → **Tổng trung bình: 85.50%**
- **Kết luận dứt khoát:** **KHÔNG QUA CỔNG (FAIL)**

> Vi phạm điều kiện qua cổng (`PLAN.md` Mục 6.1): (1) Tồn tại **1 lỗi P0** (`P0-P1-01`); (2) Tồn tại **2 lỗi P1** (`P1-P1-01`, `P1-P1-02`); (3) Điểm tổng **85.50%** (< 90%); (4) Hai lớp **L1 = 72%** và **L4 = 76%** dưới ngưỡng tối thiểu 80%.

---

## 1. Bảng điểm 6 lớp (L1–L6)

| Lớp | Tiêu chí | Điểm | Ngưỡng | Căn cứ chấm điểm thực tế |
|---|---|---:|---:|---|
| **L1** | Bảo mật & Thực thi an toàn | **72%** | ≥ 80% | **Không đạt (< 80%).** Trừ nặng `-25%` do **`P0-P1-01`** (lưu mật khẩu plaintext vào `localStorage["filedit.presets.v1"]` qua `ToolWorkspace.tsx:848` → `App.tsx:502` → `presets.ts:56-86`). Trừ `-3%` do `P3-P1-03` (`process.cwd()` trong nhánh Node của `tools-pdf/src/shared/fonts.ts:42` chỉ đọc font). Điểm cộng: log/Sentry/URL/TaskHistory sạch mật khẩu; `xps2pdf` chặn Zip Slip cả `/` lẫn `\`; `win_native.rs` chặn ghi đè thư mục hệ thống Windows. |
| **L2** | Quyền riêng tư & Giấy phép (License Gate) | **98%** | ≥ 80% | `pnpm license:check` PASS: **22** prod deps, **623** transitive `.pnpm`, **390** crates `Cargo.lock`, **0 AGPL/Ghostscript/MuPDF/GPL**, `THIRD_PARTY_NOTICES.txt` khớp SHA-256. **43/43** công cụ Local-First (`100.0%`). Zero Dark Pattern, 0 nút thanh toán giả/sandbox, giá khớp đúng 3 chu kỳ (`$4.99`/49k, `$12.99`/129k, `$35.99`/349k). |
| **L3** | Độ đúng chức năng & Fixture/Golden | **88%** | ≥ 80% | **43/43** công cụ Phase 0–1 trong Phụ lục A đủ & hợp lệ (`vi`/`en`/`parity`/`beta`), **0 "test kịch"**, **32/32** unit, **63/63** golden, **5/5** cargo test pass; 11 fixture Phase 0 nguyên vẹn + 50 fixture mới (`tests/fixtures/phase1/`). Trừ `-6%` `P1-P1-01` (uncommitted), `-4%` `P2-P1-03` & `P2-P1-04`, `-2%` `P3-03`. |
| **L4** | Hiệu năng, Bundle & Offline | **76%** | ≥ 80% | **Không đạt (< 80%).** Tốc độ K5 xuất sắc (`merge` 100p **123.9–126.1 ms**, `split` 300p **96.1–111.5 ms**, `watermark` 100p **115.5–135.6 ms**); bundle **125.54 KB gzip** (≤ 250 KB K6); Lighthouse tự chạy thật **Perf 100 / A11y 95 / BP 100 / SEO 92 / PWA 100 / 0 external reqs**; E2E 12 flows offline PASS. **Trừ nặng `-18%`** do **`P1-P1-02`** (`pnpm bench` FAIL 2/2 lần ở bài lặp 20× run+cancel: `+26.85%` / `+39.60%` Live Heap) và `-6%` do `P2-P1-02` (`App.tsx` chưa dọn tệp tạm trong OPFS/`TauriFileStore`). |
| **L5** | Trợ năng, Design System & UI/UX | **95%** | ≥ 80% | 0 CDN, 0 `#2563EB`, 100% `lucide-react` `strokeWidth={1.75}`, Lighthouse A11y **95**, 3 ảnh `phase1-*.png` sắc nét & dấu tiếng Việt chuẩn. Trừ `-3%` `P3-P1-01` (bộ đếm `12/10` trên thẻ *Edit & Forms* ở trang chủ) và `-2%` `P3-P1-02` (toast tiếng Việt hardcode trong `App.tsx` / `desktop-bridge.ts`). |
| **L6** | Chất lượng mã & Kiến trúc | **84%** | ≥ 80% | `pnpm lint` EXIT=0, `turbo typecheck --force` 15/15 pass, **0 hardcode tool ID** trong `packages/core` (tuân thủ Luật 1). Trừ `-6%` `P1-P1-01` (uncommitted), `-6%` `P2-P1-01` (`AppxManifest.xml` khai báo `<desktop5:Verb Clsid=...>` nhưng thiếu `<com:ComServer>` & COM DLL `IExplorerCommand`), `-4%` `P2-04` (chưa cập nhật văn bản Luật 12 vào `AGENTS.md`/`CLAUDE.md`). |
| **Tổng** | **Trung bình 6 lớp** | **85.50%** | **≥ 90%** | **FAIL (1 P0, 2 P1, tổng < 90%, L1 & L4 < 80%)** |

---

## 2. Đối chiếu Hồi quy Lỗi Mở từ Phase 0

| ID | Mức độ | Trạng thái sau Phase 1 | Bằng chứng kiểm chứng |
|---|---|---|---|
| `P2-02` | P2 | **`CLOSED`** | 11 fixture Phase 0 nguyên vẹn (`git diff --name-status a4b9be3..HEAD -- tests/fixtures/` rỗng; 0 fixture cũ bị sửa) + bổ sung **50 fixture mới** trong `tests/fixtures/phase1/` (tổng **61 tệp**, ≥ 60 mục tiêu Phase 1; `phase1-fixtures.golden.test.ts` pass SHA-256). |
| `P2-04` | P2 | **`OPEN` (thu hẹp)** | `CLAUDE.md` đã được tạo tại commit `f8d3102` và **khớp 100% nội dung với `AGENTS.md`** (23 dòng). **Phần còn thiếu:** cả 2 tệp vẫn mới ghi **11 Luật cứng** (chưa cập nhật văn bản Luật 12). |
| `P3-03` | P3 | **`OPEN`** | `merge.golden.test.ts` pass trong đợt golden này, nhưng phép đo bộ nhớ 20× run+cancel trong `pnpm bench` fail lặp lại 2/2 lần (`P1-P1-02`). |

---

## 3. Kết quả Kiểm chứng Trực tiếp theo 3 Hạng mục

### 3.1 Độ phủ 43 Công cụ & Chống "Test kịch" (Luật 1, 4, 5)
- **Khóa fixtures & golden:**
  - `git diff --name-status db74525..HEAD -- tests/fixtures/` → **rỗng**
  - `git diff --name-status a4b9be3..HEAD -- tests/fixtures/` → **rỗng**
  - `git diff --name-status db74525..HEAD | Select-String 'golden'` → **rỗng**
  - `Phase 0 fixtures: 11` | `Phase 1 fixtures: 50` (tổng 61 tệp).
- **Đối chiếu độc lập `PLAN.md` Phụ lục A & `packages/core`:**
  ```text
  Expected Phase 0-1 tools: 43
  Found .meta.ts tools    : 43
  Missing from Appendix A : NONE
  Invalid vi/en/parity/beta: NONE
  Hardcoded tool IDs in packages/core: NONE
  ```
- **Đọc trực tiếp code + test của 8 công cụ cốt lõi (cộng `optimize.grayscale` & `security.unlock`):** **0 logic giả/mock, 0 "test kịch"**:

| Công cụ | Tệp mã nguồn & test đã đọc | Kết quả xác minh thực chất |
|---|---|---|
| `pdf.split` | `packages/tools-pdf/src/split.ts`, `cluster1.golden.test.ts` | Triển khai thật đủ 4 chế độ: `range`, `bookmark` (đọc outline cấp 1), `blank` (render pixel + ngưỡng `whiteRatio`), `size` (đóng gói từng chunk kiểm soát `<= maxSizeMB`). |
| `pdf.nup` | `packages/tools-pdf/src/nup.ts`, `cluster1.golden.test.ts` | `combineFilesFirst: true` ghép nhiều PDF rồi dàn 4-up lên 1 tờ (`expectPageCount(out, 1)`). |
| `pdf.bookmarks` | `packages/tools-pdf/src/bookmarks.ts`, `shared/outlines.ts`, `cluster2-3.golden.test.ts` | Ghi `/Outlines` UTF-16BE (`FEFF`) và chèn trang Mục lục với annotation `/Subtype /Link` thật (kiểm bằng `getPdfJson`). |
| `optimize.bw-1bit` vs `grayscale` | `packages/tools-optimize/src/bw-1bit.ts`, `grayscale.ts`, `shared/image-utils.ts`, `optimize.golden.test.ts` | `bw-1bit` đóng gói bit MSB-first (threshold / Floyd-Steinberg / Atkinson) thành XObject `/DeviceGray /BitsPerComponent 1`, khác hẳn `grayscale` `/BitsPerComponent 8` (kiểm bằng `qpdf --json`). |
| `optimize.repair` | `packages/tools-optimize/src/repair.ts`, `optimize.golden.test.ts` | 3 tầng: `qpdf-wasm` → `rebuildTruncatedPdf` (quét indirect objects + dựng lại xref/Catalog/Pages) → `pdf-lib` fallback; khôi phục thật `sample_corrupted_xref.pdf` thành 3 trang pass `qpdf --check`. |
| `convert.xps2pdf` | `packages/tools-convert/src/xps2pdf.ts`, `convert.golden.test.ts` | Giải nén `fflate`, chạy `assertSafePath` chống Zip Slip cả `/` lẫn `\` trên mọi entry (đã test 2 payload độc hại), parse `FixedDocSeq`/`FixedPage` XML render `Path`/`ImageBrush`/`Glyphs` tiếng Việt. |
| `pdf.search-multi` | `packages/tools-pdf/src/search-multi.ts`, `cluster2-3.golden.test.ts` | Case-sensitive, whole-word (`(?<![\p{L}\p{N}_])`), tìm tiếng Việt không dấu (`stripDiacritics`), xuất JSON/CSV. |
| `pdf.card-maker` | `packages/tools-pdf/src/card-maker.ts`, `cluster2-3.golden.test.ts` | Mail-merge CSV thật (`{{name}}`, `{{code}}`, `{{role}}`), chữ cong `drawCurvedText`, bleed & cut marks 4 góc. |

### 3.2 Hiệu năng, Rò rỉ bộ nhớ, Bundle & Offline (K2, K5, K6, K7)
- **`pnpm bench` (2 lần chạy độc lập — cả 2 đều FAIL mục 4):**
  ```text
  Lần 1 (song song):
  | pdf.merge (100 trang = 2×50p)                   | 126.1 ms (100p)  | <= 2000 ms | PASS |
  | pdf.split (300 trang → 10 tệp)                  | 111.5 ms (10 tệp)| <= 3000 ms | PASS |
  | pdf.watermark (100 trang + {name}/{date})       | 135.6 ms (100p)  | <= 3000 ms | PASS |
  | 20x run + cancel giữa chừng (Live Heap+Ext/RSS) | Live +26.85% (+26.7 MB) | Heap +34.97% | Ext 35.2→39.4 MB | RSS +25.43% | <= +10.00% | FAIL |
  BENCH_EXIT=1

  Lần 2 (cô lập):
  | pdf.merge (100 trang = 2×50p)                   | 123.9 ms (100p)  | <= 2000 ms | PASS |
  | pdf.split (300 trang → 10 tệp)                  |  96.1 ms (10 tệp)| <= 3000 ms | PASS |
  | pdf.watermark (100 trang + {name}/{date})       | 115.5 ms (100p)  | <= 3000 ms | PASS |
  | 20x run + cancel giữa chừng (Live Heap+Ext/RSS) | Live +39.60% (+30.2 MB) | Heap +46.65% | Ext 23.0→28.4 MB | RSS +18.16% | <= +10.00% | FAIL |
  BENCH2_EXIT=1
  ```
- **Kiểm tra dọn tệp tạm mồ côi:** `tool.worker.ts:132` gọi `store.clear()` trong `finally`, nhưng `apps/web/src/App.tsx` chưa gọi `store.delete()` / `store.clear()` trên `OpfsFileStore` hoặc `TauriFileStore` (**`P2-P1-02`**).
- **`pnpm bundle:check`:**
  ```text
  assets/index-DdEc6b3r.js   raw= 439.23 KB  gzip= 125.42 KB
  registerSW.js              raw=   0.13 KB  gzip=   0.12 KB
  TOTAL INITIAL JS           raw= 439.36 KB  gzip= 125.54 KB  (<= 250.00 KB — PASS)
  ```
  (`pdf-lib`, `pdfjs`, `fontkit` 1.15 MB, `qpdf.wasm` đều tải lười trong Worker.)
- **`node scripts/run-lighthouse.mjs` (Auditor tự chạy thật):**
  ```json
  {
    "performance": 100,
    "accessibility": 95,
    "bestPractices": 100,
    "seo": 92,
    "pwaReadiness": 100,
    "totalRequests": 26,
    "externalRequests": 0,
    "metrics": { "fcp": "0.9 s", "lcp": "0.9 s", "cls": "0", "tbt": "10 ms" }
  }
  LIGHTHOUSE_EXIT=0
  ```
- **`pnpm test:e2e` (12 flows offline chặn 100% domain ngoài localhost):** `1 passed (15.8s)`, `0` console error, `0` external request (`E2E_EXIT=0`). Ghi nhận **`P2-P1-04`**: `offline.spec.ts` chạy `pdf.merge → pdf.watermark` và `pdf.page-numbers` riêng, chưa nối liền 1 chuỗi `pdf.merge → pdf.page-numbers (La Mã) → download`, và chưa assert `localStorage` sạch mật khẩu.

### 3.3 Bảo mật, Windows 11 Native, Zero Dark Pattern & License Gate (Luật 2, 3, 6, 9, 10, 11)
- **`P0-P1-01` — Rò rỉ mật khẩu plaintext vào `localStorage`:**
  - Đường dẫn dữ liệu: `ToolWorkspace.tsx:848` (`onSaveDefaultPreset(options)`) → `App.tsx:502` → `packages/core/src/presets.ts:56-86` (`localStorage.setItem("filedit.presets.v1", JSON.stringify(this.items))`).
  - Mọi khóa nhạy cảm (`userPassword`, `ownerPassword`, `password`, `wifiPassword`) bị ghi nguyên plaintext vào `localStorage` nếu người dùng bấm *"Lưu Preset mặc định"*.
  - Log/Sentry/URL/`TaskHistoryStore` đã kiểm tra: sạch mật khẩu.
- **Windows 11 Native (`apps/desktop/src-tauri/`):**
  - `src/win_native.rs`: `atomic_replace_via_temp` ghi tạm vào `app_data_dir/temp` trước rồi `ReplaceFileW` (tuân thủ Luật 2), chặn ghi đè `C:\Windows\`, `C:\Program Files\`. `cargo test`: **5 passed; 0 failed** (`CARGO_EXIT=0`). `capabilities/default.json` chỉ có `core:default`. Không có updater.
  - **`P2-P1-01`:** `apps/desktop/src-tauri/msix/AppxManifest.xml:70-83` khai báo 3 `<desktop5:Verb Clsid="9A4B2E10-4D31-4F2A-8C11-7E21B5D8010{1,2,3}" />` nhưng thiếu `<com:ComServer>` và chưa có COM DLL (`IExplorerCommand`).
  - **`P2-P1-03`:** `App.tsx:370` gọi `saveQuickAtomic(getStore(), ref)` không truyền `targetPath`, chưa kích hoạt `atomic_save_file` khi bấm `Ctrl+S` trên Desktop.
- **Zero Dark Pattern & Free/Pro (Luật 3, 10):** Đã kiểm chứng qua `PricingView.tsx`, `license.ts`, E2E và 3 ảnh `docs/audit/screenshots/phase1-*.png`: Free ≤ 5 tệp lưu xuống bình thường không watermark, không chặn nút Lưu; > 5 tệp hiện banner `PRO` & disable Run ngay từ đầu; 3 chu kỳ khớp đúng (`$4.99`/49.000 đ, `$12.99`/129.000 đ, `$35.99`/349.000 đ); 0 nút thanh toán giả/sandbox; xác thực Web Key offline bằng WebCrypto ECDSA P-256.
- **License Gate (Luật 9):** `pnpm license:check` — `Production deps: 22 | Transitive .pnpm: 623 | Cargo.lock crates: 390 | PASS | NOTICES_UNCHANGED=True`. **0** AGPL/Ghostscript/MuPDF/GPL.
- **Quét CDN & `#2563EB` trên source:** `CDN / #2563EB hits in src: 0`.

---

## 4. Bảng Tổng hợp Toàn bộ Lệnh Kiểm chứng (Chạy thật)

| Lệnh kiểm chứng | Kết quả thật | Exit |
|---|---|---:|
| `pnpm lint` | `$ eslint .` (0 lỗi) | `0` |
| `pnpm exec turbo run typecheck --force` | `Tasks: 15 successful, 15 total \| Cached: 0 \| Time: 13.34s` | `0` |
| `pnpm test` | `Test Files 8 passed (8) \| Tests 32 passed (32) \| Duration 891ms` | `0` |
| `pnpm test:golden` | `Test Files 10 passed (10) \| Tests 63 passed (63) \| Duration 8.88s` | `0` |
| `pnpm bench` (Lần 1 & Lần 2) | Merge/Split/Watermark PASS; **20× run+cancel FAIL (`+26.85%` / `+39.60%` Live Heap)** | `1` |
| `pnpm coverage` | `43/128 (33.6%) \| Beta+: 43 (33.6%) \| Local-First (K2): 100.0% (43/43)` | `0` |
| `pnpm --filter web build` | `1944 modules transformed \| built in 10.22s \| precache 65 entries (7908.70 KiB)` | `0` |
| `pnpm bundle:check` | `TOTAL INITIAL JS: 125.54 KB gzip (<= 250.00 KB) — PASS` | `0` |
| `pnpm license:check` | `Prod: 22 \| .pnpm: 623 \| Cargo.lock: 390 \| PASS \| NOTICES_UNCHANGED=True` | `0` |
| `cargo test` (`apps/desktop/src-tauri`) | `test result: ok. 5 passed; 0 failed` | `0` |
| `pnpm test:e2e` | `1 passed (15.8s) \| 0 console errors \| 0 external requests` | `0` |
| `node scripts/run-lighthouse.mjs` | `Perf 100 \| A11y 95 \| BP 100 \| SEO 92 \| PWA 100 \| externalRequests: 0` | `0` |

---

## 5. Danh sách Lỗi Mở (P0 / P1 / P2 / P3)

### P0 — Chặn tuyệt đối (1 lỗi)
| ID | Luật / Lớp | Vị trí | Bằng chứng | Yêu cầu khắc phục |
|---|---|---|---|---|
| **`P0-P1-01`** | Luật 6 / **L1** | `packages/core/src/presets.ts:56-86`, `packages/ui/src/components/ToolWorkspace.tsx:848`, `apps/web/src/App.tsx:502` | Khi bấm *"Lưu Preset mặc định"*, toàn bộ object `options` (bao gồm `userPassword`, `ownerPassword`, `password`, `wifiPassword`) bị ghi dạng **plaintext** vào `localStorage["filedit.presets.v1"]`. | Lọc bỏ (redact/strip) mọi trường nhạy cảm (`kind === "password"` hoặc tên khớp `/password|secret|passcode/i`) trước khi lưu trong cả `ToolWorkspace` và `PresetStore` + bổ sung unit test xác nhận `localStorage` không chứa mật khẩu. |

### P1 — Cao / Cấm qua cổng (2 lỗi)
| ID | Luật / Lớp | Vị trí | Bằng chứng | Yêu cầu khắc phục |
|---|---|---|---|---|
| **`P1-P1-01`** | Luật 5, R9 / **L3, L6** | Git working tree | Toàn bộ mã nguồn Phase 1 (37 file modified + >130 file untracked) đang ở trạng thái **uncommitted** trên nền `f8d3102`. | Tách commit fixture Phase 1 (`tests/fixtures/phase1/**`) riêng và commit mã nguồn Phase 1 (sau khi sửa `P0-P1-01` & `P1-P1-02`) để tạo Commit SHA nghiệm thu cho Re-Audit Phase 1. |
| **`P1-P1-02`** | DoD 3.2, K5 / **L4** | `scripts/bench-phase1.ts:120-203` (và/hoặc `packages/tools-pdf/src/merge.ts`) | `pnpm bench` **FAIL 2/2 lần chạy độc lập**: Lần 1 `Live +26.85% (+26.7 MB) \| Heap +34.97% \| RSS +25.43%`; Lần 2 `Live +39.60% (+30.2 MB) \| Heap +46.65% \| RSS +18.16%` (ngưỡng yêu cầu `<= +10.00%`). | Điều tra nguyên nhân giữ bộ nhớ giữa 20 vòng lặp `mergePdfPlugin.run` + cancel (`pdf-lib` context/cache hoặc buffer chưa giải phóng) — sửa code nếu có rò rỉ thật hoặc đo đúng baseline/steady-state thực tế và chứng minh `pnpm bench` pass `EXIT=0` ổn định. |

### P2 — Trung bình / Theo dõi hồi quy (5 lỗi — gồm `P2-04` cũ)
| ID | Luật / Lớp | Vị trí | Bằng chứng | Yêu cầu khắc phục |
|---|---|---|---|---|
| `P2-04` *(Phase 0)* | Quản trị / **L6** | `AGENTS.md`, `CLAUDE.md` | `CLAUDE.md` đã tồn tại và khớp 100% với `AGENTS.md` (tại `f8d3102`), nhưng cả 2 file vẫn mới có **11 Luật cứng** (chưa bổ sung văn bản Luật 12). | Đồng bộ văn bản Luật 12 (và mục phân tách Builder vs Auditor) vào cả `AGENTS.md` & `CLAUDE.md`. |
| `P2-P1-01` | Windows 11 / **L6** | `apps/desktop/src-tauri/msix/AppxManifest.xml:70-83` | Khai báo 3 `<desktop5:Verb Clsid="...0101/0102/0103" />` nhưng thiếu `<com:ComServer>` và chưa có COM DLL (`IExplorerCommand`). | Bổ sung `<com:ComServer>` + COM surrogate/DLL triển khai `IExplorerCommand` (hoặc ghi chú rõ mốc triển khai khi đóng gói MSIX). |
| `P2-P1-02` | DoD, Luật 2 / **L4** | `apps/web/src/App.tsx` | `tool.worker.ts:132` có gọi `store.clear()`, nhưng `App.tsx` không gọi `store.delete()`/`store.clear()` khi đổi tool hoặc thoát phiên trên `OpfsFileStore` / `TauriFileStore`. | Gọi dọn dẹp output cũ / nút dọn cache tạm trong `App.tsx` và cleanup khi `beforeunload` / chuyển tool. |
| `P2-P1-03` | Windows Native / **L3** | `apps/web/src/App.tsx:370`, `desktop-bridge.ts:105` | `App.tsx:370` gọi `saveQuickAtomic(getStore(), ref)` không truyền `targetPath` nên nhánh `atomic_save_file` của Tauri (`Ctrl+S` ghi đè nguyên tử) chưa được kích hoạt. | Lưu `sourcePath` khi mở tệp qua `get_launch_files` / file picker Desktop và truyền vào `saveQuickAtomic` khi nhấn `Ctrl+S`. |
| `P2-P1-04` | Test / **L3** | `tests/e2e/offline.spec.ts` | Chưa có 1 luồng nối tiếp hoàn chỉnh `pdf.merge → pdf.page-numbers (La Mã) → download` và chưa assert `localStorage` không chứa mật khẩu sau khi chạy `security.protect` / `security.unlock`. | Mở rộng `tests/e2e/offline.spec.ts` kiểm tra cả chuỗi này và assert `Object.values(localStorage)` sạch mật khẩu. |

### P3 — Thấp (4 lỗi — gồm `P3-03` cũ)
| ID | Luật / Lớp | Vị trí | Bằng chứng | Đề xuất cải thiện |
|---|---|---|---|---|
| `P3-03` *(Phase 0)* | Test / **L3** | `packages/tools-pdf/src/__tests__/merge.golden.test.ts:131-133` | Ngưỡng RAM `|| rssGrowthMB < 20` / `|| heapGrowthMB < 10` hơi lỏng, từng flaky dưới tải Docker. | Siết phép đo RAM kèm `--expose-gc` sau khi xử lý xong `P1-P1-02`. |
| `P3-P1-01` | UI / **L5** | `packages/ui/src/components/BentoHome.tsx` (ảnh `phase1-home-light.png`) | Thẻ **Edit & Forms** hiển thị bộ đếm **`12/10`** (số công cụ thực tế lớn hơn `plannedCount: 10`). | Cập nhật `plannedCount` khớp số công cụ thực tế trên từng nhóm Bento. |
| `P3-P1-02` | i18n / **L5** | `apps/web/src/App.tsx:543`, `apps/web/src/desktop-bridge.ts:25,45,59` | Một số chuỗi toast hardcode tiếng Việt khi ở chế độ `en`. | Chuyển toàn bộ chuỗi sang `packages/i18n`. |
| `P3-P1-03` | Luật 2 / **L1** | `packages/tools-pdf/src/shared/fonts.ts:42` | Dùng `process.cwd()` trong nhánh fallback Node (chỉ đọc font `NotoSans-*.ttf`, không ghi). | Ưu tiên giải đường dẫn tương đối theo `import.meta.url` giống các package khác. |

---

## 6. Việc chưa thể kiểm chứng độc lập (Cần chủ dự án tự kiểm trên máy thật)

1. **Menu chuột phải gốc Windows 11 trên gói MSIX thật:** Chưa build `.msix` (Luật 8) và `AppxManifest.xml` còn thiếu `<com:ComServer>` / COM DLL (`P2-P1-01`).
2. **Test thủ công GUI Desktop Tauri v2 khi tắt Wi-Fi vật lý:** Chụp màn hình đa màn hình (`capture_screen` GDI), copy tệp `CF_HDROP` dán bằng `Ctrl+V` sang Zalo/Explorer/Email, và `Ctrl+S` ghi đè an toàn.
3. **Thanh toán Microsoft Store IAP thật (`get_store_license_status`):** Cần kiểm thử trên môi trường Partner Center / MSIX sau khi phát hành bản nháp v0.5.
4. **GitHub remote Branch Protection** & **SSIM Office → PDF (KPI K3)** ở Phase 3.
