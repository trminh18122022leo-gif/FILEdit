# Báo cáo Kiểm toán Độc lập — CỔNG PHASE 1 (Re-Audit Final)

- **Ngày kiểm toán:** 2026-12-24
- **Mốc Phase 0 đã duyệt:** `db74525` (`f8d3102` bổ sung `CLAUDE.md` và báo cáo Phase 0 Final)
- **Commit 1 (Fixtures Phase 1):** `1de63b1075115d29e7395fd95cb27ea741b64f26` (`test(fixtures): add phase 1`, chữ ký `GPG=G`, 51 file thêm mới: 50 fixtures + `manifest.json` trong `tests/fixtures/phase1/`)
- **Commit 2 (HEAD nghiệm thu):** `42038756dbdb469468a81da0e2cc610036343517` (`feat`, chữ ký `GPG=G`, `0` thay đổi trong `tests/fixtures/`)
- **Thống kê lỗi mở:** **0 P0 | 0 P1 | 1 P2 | 2 P3**
- **Điểm 6 lớp (L1–L6):** L1 **99%** | L2 **98%** | L3 **97%** | L4 **98%** | L5 **97%** | L6 **94%** → **Tổng trung bình: 97.17%**
- **Kết luận dứt khoát:** **QUA CỔNG (PASS)**

> Đáp ứng đầy đủ tiêu chí qua cổng (`PLAN.md` Mục 6.1): **0 P0**, **0 P1**, điểm trung bình 6 lớp **97.17% (≥ 90%)**, lớp thấp nhất **L6 = 94% (≥ 80%)**, và toàn bộ lệnh kiểm chứng được Auditor tự chạy lại độc lập trực tiếp trên ổ cứng tươi tại Commit SHA `4203875`.

---

## 1. Bảng điểm 6 lớp (L1–L6) — So sánh Lần 1 vs Re-Audit

| Lớp | Tiêu chí | Lần 1 | Re-Audit | Biến động | Ngưỡng | Căn cứ chấm điểm thực tế tại `4203875` |
|---|---|---:|---:|---:|---:|---|
| **L1** | Bảo mật & Thực thi an toàn | 72% | **99%** | `+27%` | ≥ 80% | Đóng dứt điểm **`P0-P1-01`**: `PresetStore` lọc khóa nhạy cảm cả khi lưu lẫn khi nạp (kèm ghi đè bản cũ) và `ToolWorkspace.tsx` lọc thêm khóa `kind === "password"`; unit test `presets.test.ts` (3/3) + E2E FLOW 9 assert `localStorage` sạch mật khẩu. Đóng `P3-P1-03`: `fonts.ts` dùng `import.meta.url`, quét tĩnh toàn mã nguồn `0` lời gọi `process.cwd()` thực thi (chỉ còn 2 dòng comment). |
| **L2** | Quyền riêng tư & Giấy phép (License Gate) | 98% | **98%** | `0%` | ≥ 80% | `pnpm license:check` PASS: **22** prod deps, **623** transitive `.pnpm`, **390** crates `Cargo.lock`, **0 AGPL/Ghostscript/MuPDF/GPL**, `THIRD_PARTY_NOTICES.txt` SHA-256 không đổi (`NOTICES_UNCHANGED=True`). **43/43** công cụ Local-First (`100.0%`). Zero Dark Pattern, 0 nút thanh toán giả/sandbox. |
| **L3** | Độ đúng chức năng & Fixture/Golden | 88% | **97%** | `+9%` | ≥ 80% | Đóng **`P1-P1-01`** (2 commit tách biệt ký `GPG=G`, `0` fixture Phase 0 bị sửa), **`P2-P1-03`** (`App.tsx` truyền `sourcePathRef.current` từ `get_launch_files` vào `saveQuickAtomic`), và **`P2-P1-04`** (E2E FLOW 5 nối chuỗi `pdf.merge → pdf.page-numbers (roman-upper) → download` xác minh `%PDF-`). `35/35` unit, `63/63` golden, `5/5` cargo test PASS. Chỉ trừ `-3%` `P3-03` (ngưỡng RAM cũ trong `merge.golden.test.ts` giữ nguyên do khóa Luật 5). |
| **L4** | Hiệu năng, Bundle & Offline | 76% | **98%** | `+22%` | ≥ 80% | Đóng dứt điểm **`P1-P1-02`**: `pnpm bench` PASS **2/2 lần chạy độc lập** (`Live +0.07% / +0.02%`, `Heap +0.11% / +0.04%`, `RSS +1.58% / +1.99%`, tất cả `<= +10.00%`). Đóng **`P2-P1-02`**: `App.tsx` dọn outputs khi đổi tool/chạy mới/hủy/về trang chủ + `clear()` lúc khởi động & `beforeunload`, `OpfsFileStore.clear()` quét sạch file mồ côi. Bundle `126.20 KB gzip` (`<= 250 KB`). Lighthouse **Perf 100 / A11y 95 / BP 100 / SEO 92 / PWA 100 / 0 external reqs**. |
| **L5** | Trợ năng, Design System & UI/UX | 95% | **97%** | `+2%` | ≥ 80% | Đóng **`P3-P1-01`**: `BentoHome.tsx:105` cập nhật `plannedCount: 22` (*Edit & Forms* hiển thị `12/22`, xác minh bằng script và ảnh chụp tươi `phase1-home-light.png`). `CDN_HEX_HITS=0`, Lighthouse A11y **95**. Trừ `-3%` còn lại cho `P3-P1-02` (một vài chuỗi toast tiếng Việt hardcode trong `App.tsx:610`, `desktop-bridge.ts:25,45,59`). |
| **L6** | Chất lượng mã & Kiến trúc | 84% | **94%** | `+10%` | ≥ 80% | Đóng **`P1-P1-01`** (working tree sạch, 2 commit ký `GPG=G`) và **`P2-04`** (`AGENTS.md` & `CLAUDE.md` khớp 100% SHA-256, đủ 12 Luật cứng + phân tách Builder/Auditor). `pnpm lint` EXIT=0, `turbo typecheck --force` 15/15 PASS, `CORE_TOOL_ID_HITS=0`. Trừ `-6%` cho `P2-P1-01` (`AppxManifest.xml` còn thiếu `<com:ComServer>` & COM DLL `IExplorerCommand` khi đóng gói MSIX). |
| **Tổng** | **Trung bình 6 lớp** | 85.50% | **97.17%** | `+11.67%` | **≥ 90%** | **QUA CỔNG (0 P0, 0 P1, tổng ≥ 90%, mọi lớp ≥ 80%)** |

---

## 2. Xác minh 3 Lỗi Chặn Cổng (P0 / P1)

### 2.1 `P0-P1-01` — **`CLOSED (4203875)`** (Luật 6 / L1)
- **Kiểm tra mã nguồn:**
  - `packages/core/src/presets.ts`: định nghĩa `SENSITIVE_OPTION_KEY_REGEX` và hàm đệ quy `stripSensitiveOptions(options, extraSensitiveKeys)`.
    - `PresetStore.load()` (L74–105) tự động lọc mọi bản ghi cũ bị ô nhiễm và ghi đè lại `localStorage` ngay khi phát hiện khóa nhạy cảm (`needsRewrite`).
    - `PresetStore.saveDefault()` (L125–144) và `PresetStore.saveNamed()` (L146–166) đều chạy `stripSensitiveOptions` trước khi lưu.
  - `packages/ui/src/components/ToolWorkspace.tsx` (L848–856): thu thập thêm `passwordKeys` từ `fields.filter(f => f.kind === "password")` và lọc trước khi gọi `onSaveDefaultPreset(sanitized)`.
- **Kiểm chứng thực tế:**
  - `packages/core/src/__tests__/presets.test.ts`: **3/3 tests PASS** (kiểm tra lọc `userPassword`, `ownerPassword`, `password`, `wifiPassword`, `secret`, `passphrase`, `nested.apiKey`, tự dọn dữ liệu legacy trên `load()`, và tôn trọng `extraSensitiveKeys`).
  - `tests/e2e/offline.spec.ts` FLOW 9 (L147–163): điền `opt-userPassword = "OfflineTest!2026"`, bấm lưu preset mặc định, quét toàn bộ `window.localStorage` → **0 rò rỉ**.

### 2.2 `P1-P1-01` — **`CLOSED (1de63b1 + 4203875)`** (Luật 5, R9 / L3, L6)
- **Lịch sử commit sạch, tách biệt và đã ký GPG (`G`):**
  - `1de63b1075115d29e7395fd95cb27ea741b64f26 | GPG=G | test(fixtures): add phase 1` — đúng **51 tệp thêm mới** (`tests/fixtures/phase1/` gồm 50 fixtures + `manifest.json`).
  - `42038756dbdb469468a81da0e2cc610036343517 | GPG=G | feat` — mã nguồn Phase 1, **0 thay đổi** trong `tests/fixtures/`.
- **Tính toàn vẹn fixtures & golden:**
  - `git diff --name-status a4b9be3..HEAD -- tests/fixtures/` (khác `A`): **rỗng** (0 fixture Phase 0 bị sửa/xóa).
  - `git diff --name-status 1de63b1..HEAD -- tests/fixtures/`: **rỗng**.
  - `git diff --name-status db74525..HEAD | Select-String 'golden'`: chỉ 6 file golden test Phase 1 thêm mới (`A`), **0** file golden test Phase 0 bị sửa.
- Working tree sạch trước khi Auditor chạy lệnh kiểm chứng.

### 2.3 `P1-P1-02` — **`CLOSED (4203875)`** (DoD 3.2, K5 / L4)
- **Nguyên nhân gốc & độ tin cậy bài đo:**
  - `package.json:22` chuyển sang `"bench": "node --expose-gc --import tsx scripts/bench-phase1.ts"` (truyền trực tiếp `--expose-gc` vào tiến trình Node thay vì spawn con làm mất cờ `gc`).
  - `scripts/bench-phase1.ts` **siết chặt điều kiện pass** (`typeof gc === "function"` bắt buộc tồn tại; đồng thời `livePct <= 10 && heapPct <= 10 && rssPct <= 10`).
- **Kết quả 2 lần chạy độc lập do Auditor tự thực thi trên `4203875`:**
  ```text
  Lần 1 (cô lập):
  | pdf.merge (100 trang = 2×50p)                   | 116.4 ms (100p)  | <= 2000 ms | PASS |
  | pdf.split (300 trang → 10 tệp)                  | 109.2 ms (10 tệp)| <= 3000 ms | PASS |
  | pdf.watermark (100 trang + {name}/{date})       |  61.2 ms (100p)  | <= 3000 ms | PASS |
  | 20x run + cancel giữa chừng (Live Heap+Ext/RSS) | Live +0.07% (+0.0 MB) | Heap +0.11% | Ext 16.9→16.9 MB | RSS +1.58% | <= +10.00% Live/Heap/RSS | PASS |
  BENCH_RUN1_EXIT=0

  Lần 2 (cô lập):
  | pdf.merge (100 trang = 2×50p)                   | 122.7 ms (100p)  | <= 2000 ms | PASS |
  | pdf.split (300 trang → 10 tệp)                  |  88.6 ms (10 tệp)| <= 3000 ms | PASS |
  | pdf.watermark (100 trang + {name}/{date})       | 128.6 ms (100p)  | <= 3000 ms | PASS |
  | 20x run + cancel giữa chừng (Live Heap+Ext/RSS) | Live +0.02% (+0.0 MB) | Heap +0.04% | Ext 16.9→16.9 MB | RSS +1.99% | <= +10.00% Live/Heap/RSS | PASS |
  BENCH_RUN2_EXIT=0
  ```

---

## 3. Trạng thái Hồi quy Phase 0 & Các mục P2 / P3 Phase 1

| ID | Mức độ | Trạng thái | Bằng chứng xác minh tại `4203875` |
|---|---|---|---|
| `P2-02` *(Phase 0)* | P2 | **`CLOSED (1de63b1)`** | 11 fixture Phase 0 nguyên vẹn + 50 fixture Phase 1 đã commit riêng tại `1de63b1`. |
| `P2-04` *(Phase 0)* | P2 | **`CLOSED (4203875)`** | `AGENTS.md` và `CLAUDE.md` khớp byte-for-byte (SHA-256 `EXACT_MATCH=True`), đủ 12 Luật cứng + phân tách Builder vs. Auditor. |
| `P3-03` *(Phase 0)* | P3 | **`OPEN`** | `merge.golden.test.ts:131-133` còn ngưỡng RAM lỏng (giữ nguyên do khóa golden theo Luật 5; phép đo strict `--expose-gc` đã được phủ bởi `scripts/bench-phase1.ts`). |
| `P2-P1-01` | P2 | **`OPEN`** | `apps/desktop/src-tauri/msix/AppxManifest.xml:70-83` khai báo `<desktop5:Verb Clsid=...>` nhưng chưa có `<com:ComServer>` & COM DLL (`IExplorerCommand`). |
| `P2-P1-02` | P2 | **`CLOSED (4203875)`** | `apps/web/src/App.tsx` gọi `disposeOutputs()` khi `selectTool`/`handleRun`/`handleCancel`/`onGoHome` và `clear()` khi khởi động (`L142`) + `beforeunload` (`L160`); `OpfsFileStore.clear()` (`packages/core/src/file-store.ts:108-126`) quét sạch file mồ côi qua `dir.keys()`. |
| `P2-P1-03` | P2 | **`CLOSED (4203875)`** | `apps/web/src/App.tsx:104,144-155,431` đọc đường dẫn từ Tauri `get_launch_files` vào `sourcePathRef.current` và truyền vào `saveQuickAtomic(getStore(), ref, sourcePathRef.current)`. |
| `P2-P1-04` | P2 | **`CLOSED (4203875)`** | `tests/e2e/offline.spec.ts` FLOW 5 nối liền `pdf.merge → pdf.page-numbers (roman-upper) → download` (xác minh header `%PDF-`) và FLOW 9 kiểm tra `localStorage` sạch mật khẩu. |
| `P3-P1-01` | P3 | **`CLOSED (4203875)`** | `packages/ui/src/components/BentoHome.tsx:105` cập nhật `plannedCount: 22` (*Edit & Forms* `12/22`); kiểm tra toàn bộ 6 nhóm (`22/27`, `12/22`, `4/13`, `5/16`, `0/21`, `0/15`) khớp trên ảnh `phase1-home-light.png`. |
| `P3-P1-02` | P3 | **`OPEN`** | Còn chuỗi toast hardcode tiếng Việt trong `apps/web/src/App.tsx:610` và `apps/web/src/desktop-bridge.ts:25,45,59`. |
| `P3-P1-03` | P3 | **`CLOSED (4203875)`** | `packages/tools-pdf/src/shared/fonts.ts:39-40` dùng `import.meta.url`. Quét tĩnh `apps/` + `packages/` → `0` lời gọi `process.cwd()` thực thi. |

---

## 4. Bảng Tổng hợp Toàn bộ Lệnh Kiểm chứng (Chạy thật trên `4203875`)

| Lệnh kiểm chứng | Kết quả thật | Exit |
|---|---|---:|
| `pnpm bench` (Lần 1 — cô lập) | Merge `116.4 ms` \| Split `109.2 ms` \| Watermark `61.2 ms` \| 20× cancel: `Live +0.07% \| Heap +0.11% \| Ext 16.9→16.9 MB \| RSS +1.58%` | `0` |
| `pnpm bench` (Lần 2 — cô lập) | Merge `122.7 ms` \| Split `88.6 ms` \| Watermark `128.6 ms` \| 20× cancel: `Live +0.02% \| Heap +0.04% \| Ext 16.9→16.9 MB \| RSS +1.99%` | `0` |
| `pnpm lint` | `$ eslint .` (0 lỗi) | `0` |
| `pnpm exec turbo run typecheck --force` | `Tasks: 15 successful, 15 total \| Cached: 0 cached, 15 total \| Time: 15.096s` | `0` |
| `pnpm test` | `Test Files 9 passed (9) \| Tests 35 passed (35) \| Duration 958ms` | `0` |
| `pnpm test:golden` | `Test Files 10 passed (10) \| Tests 63 passed (63) \| Duration 6.13s` | `0` |
| `pnpm coverage` | `Target: 128 \| Registered: 43 (33.6%) \| Beta+: 43 (33.6%) \| Local-First (K2): 100.0% (43/43)` | `0` |
| `pnpm --filter web build` | `1944 modules transformed \| built in 5.56s \| precache 65 entries (7910.86 KiB)` | `0` |
| `pnpm bundle:check` | `assets/index-Dfh8JW4D.js 126.08 KB gzip + registerSW.js 0.12 KB gzip = 126.20 KB gzip (<= 250.00 KB)` | `0` |
| `pnpm license:check` | `Prod: 22 \| Transitive .pnpm: 623 \| Cargo.lock: 390 \| PASS \| NOTICES_UNCHANGED=True` | `0` |
| `cargo test` (`apps/desktop/src-tauri`) | `test result: ok. 5 passed; 0 failed` | `0` |
| `pnpm test:e2e` | `1 passed (14.1s) \| 12 offline flows \| 0 external requests \| 0 console errors` | `0` |
| `node scripts/run-lighthouse.mjs` | `Perf 100 \| A11y 95 \| BP 100 \| SEO 92 \| PWA 100 \| totalRequests: 26 \| externalRequests: 0 \| fcp 0.9s \| lcp 0.9s \| cls 0 \| tbt 10ms` | `0` |
| Quét tĩnh `apps/` + `packages/` | `PROCESS_CWD_HITS=2` (chỉ comment tại `win_native.rs:62`, `file-store.ts:210`) \| `CDN_HEX_HITS=0` \| `CORE_TOOL_ID_HITS=0` | `0` |
| Đối chiếu `AGENTS.md` vs `CLAUDE.md` | `EXACT_MATCH=True` (12 Luật cứng + Builder/Auditor) | `0` |

---

## 5. Danh sách Lỗi Còn Mở (0 P0 | 0 P1 | 1 P2 | 2 P3)

### P2 — Trung bình / Theo dõi hồi quy (1 lỗi)
| ID | Luật / Lớp | Vị trí | Bằng chứng | Mốc đóng dự kiến |
|---|---|---|---|---|
| `P2-P1-01` | Windows 11 / **L6** | `apps/desktop/src-tauri/msix/AppxManifest.xml:70-83` | Khai báo 3 `<desktop5:Verb Clsid=...>` nhưng thiếu `<com:ComServer>` và COM DLL (`IExplorerCommand`). | Trước đóng gói MSIX / Phase 2A |

### P3 — Thấp (2 lỗi)
| ID | Luật / Lớp | Vị trí | Bằng chứng | Mốc đóng dự kiến |
|---|---|---|---|---|
| `P3-03` *(Phase 0)* | Test / **L3** | `packages/tools-pdf/src/__tests__/merge.golden.test.ts:131-133` | Ngưỡng RAM `|| rssGrowthMB < 20` / `|| heapGrowthMB < 10` hơi lỏng. | Khóa theo Luật 5 (đã phủ strict bởi `scripts/bench-phase1.ts`) |
| `P3-P1-02` | i18n / **L5** | `apps/web/src/App.tsx:610`, `apps/web/src/desktop-bridge.ts:25,45,59` | Một số chuỗi toast hardcode tiếng Việt khi ở chế độ `en`. | Phase 2A |

---

## 6. Việc chưa thể kiểm chứng độc lập (Cần chủ dự án tự kiểm trên máy thật)

1. **Menu chuột phải gốc Windows 11 trên gói MSIX thật:** Chưa build `.msix` (Luật 8) và `AppxManifest.xml` còn thiếu `<com:ComServer>` / COM DLL (`P2-P1-01`).
2. **Test thủ công GUI Desktop Tauri v2 khi tắt Wi-Fi vật lý:** Chụp màn hình đa màn hình (`capture_screen` GDI), copy tệp `CF_HDROP` dán bằng `Ctrl+V` sang Zalo/Explorer/Email, và `Ctrl+S` ghi đè an toàn.
3. **Thanh toán Microsoft Store IAP thật (`get_store_license_status`):** Cần kiểm thử trên môi trường Partner Center / MSIX sau khi phát hành bản nháp v0.5.
4. **Đo SSIM Office → PDF (KPI K3 ≥ 0.90):** `tests/fixtures/` chưa có bản PDF tham chiếu xuất từ Microsoft Office (dự kiến Phase 3).
5. **GitHub remote Branch Protection & required signed commits:** `git remote -v` hiện rỗng.

---

## 7. Lưu vết Kiểm toán Lần 1 (2026-12-23 — Đã khắc phục ở Re-Audit)

- **Commit:** `UNCOMMITTED (trên nền f8d3102)`
- **Điểm L1–L6:** L1 `72%` | L2 `98%` | L3 `88%` | L4 `76%` | L5 `95%` | L6 `84%` → **Tổng: 85.50%**
- **Thống kê lỗi:** `1 P0` (`P0-P1-01`) | `2 P1` (`P1-P1-01`, `P1-P1-02`) | `5 P2` (`P2-04`, `P2-P1-01..04`) | `4 P3` (`P3-03`, `P3-P1-01..03`)
- **Kết luận Lần 1:** **KHÔNG QUA CỔNG (FAIL)** — tất cả lỗi chặn cổng (`P0-P1-01`, `P1-P1-01`, `P1-P1-02`) cùng `P2-02`, `P2-04`, `P2-P1-02`, `P2-P1-03`, `P2-P1-04`, `P3-P1-01`, `P3-P1-03` đã được xác minh đóng hoàn toàn tại lần Re-Audit ngày `2026-12-24` trên Commit SHA `4203875`.
