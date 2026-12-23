# Báo cáo Kiểm toán Độc lập — CỔNG PHASE 0 (Re-Audit)

- **Ngày kiểm toán lần 1:** 2026-12-23 (`UNCOMMITTED (0 commits)` → **KHÔNG QUA CỔNG**, 88.33%)
- **Ngày Re-Audit lần 2:** 2026-12-23
- **Commit mốc 0 (khóa fixtures):** `a4b9be3` (`chore: bootstrap FILEdit phase 0 docs, assets, agents rules, and fixtures`)
- **Commit HEAD kiểm toán:** `55d9689` (`55d96896f6568aeb670c23bb8d4a9cc49dc9208e` — `fix(phase-0): enforce plugin-only registry dispatch and wire JobRunner/LicenseManager`)
- **Thống kê lỗi mở còn lại:** **0 P0 | 0 P1 | 2 P2 | 1 P3** (đã đóng 8/11 lỗi ở `55d9689`; `P2-04` đóng một phần)
- **Điểm 6 lớp (L1–L6):** L1 **98%** | L2 **97%** | L3 **93%** | L4 **95%** | L5 **98%** | L6 **96%** → **Tổng trung bình: 96.17%**
- **Kết luận dứt khoát:** **QUA CỔNG (PASS — ĐỦ ĐIỀU KIỆN CHUYỂN SANG PHASE 1)**

> Đạt đầy đủ điều kiện qua cổng (`PLAN.md` Mục 6.1): **0 P0**, **0 P1**, tổng trung bình 6 lớp **96.17%** (≥ 90%), và lớp thấp nhất **L3 = 93%** (≥ 80%).

---

## 1. Bảng điểm 6 lớp (L1–L6) — So sánh Lần 1 vs Re-Audit (`55d9689`)

| Lớp | Tiêu chí | Lần 1 (`UNCOMMITTED`) | Re-Audit (`55d9689`) | Ngưỡng | Căn cứ chấm điểm thực tế |
|---|---|---:|---:|---:|---|
| **L1** | Bảo mật & Thực thi an toàn | 92% | **98%** | ≥ 80% | Đóng `P2-05` (test hồi quy `.txt` giả `.pdf` ASCII/UTF-8 Việt & test trực tiếp `initSafeSentry()` với `sendDefaultPii: false` + `beforeSend`) và đóng `P3-04` (Rust `storage.rs` chặn tên thiết bị NTFS `CON`, `PRN`, `AUX`, `NUL`, `COM1–9`, `LPT1–9` và trailing dot/space). |
| **L2** | Quyền riêng tư & Giấy phép (License Gate) | 90% | **97%** | ≥ 80% | Đóng `P2-01`: `scripts/license-check.mjs` duyệt thật **522 gói transitive** trong `node_modules/.pnpm` và **378 crates** trong `Cargo.lock`; `THIRD_PARTY_NOTICES.txt` khớp SHA-256 trước/sau khi chạy. |
| **L3** | Độ đúng chức năng & Fixture/Golden | 85% | **93%** | ≥ 80% | Đóng `P1-01`: `git diff a4b9be3..HEAD -- tests/fixtures/` và `**/*.golden.*` đều **EMPTY**; `pnpm test` 26/26 pass, `pnpm test:golden` 17/17 pass, `cargo test` 2/2 pass. Còn mở theo dõi: `P2-02` (11/≥30 fixtures) và `P3-03` (ngưỡng RAM lỏng trong `merge.golden.test.ts`). |
| **L4** | Hiệu năng, Bundle & Offline | 95% | **95%** | ≥ 80% | Bundle trang chủ **102.60 KB gzip** (≤ 250.00 KB K6); `qpdf.wasm` nạp lười trong Worker; Playwright E2E offline pass (0 console error, 0 external request). Chưa đo Lighthouse CI & `docker build` ADR-003 (mục *Việc chưa thể kiểm chứng*). |
| **L5** | Trợ năng, Design System & UI/UX | 92% | **98%** | ≥ 80% | Đóng `P3-01` (token `--text-on-accent: #ffffff`, quét `#FFFFFF`/`#2563EB` ngoài `tokens.css` trả về **0 kết quả**) và đóng `P3-02` (Việt hóa chuỗi qua `packages/i18n/src/index.ts`). 4 ảnh chụp offline đã kiểm tra trực quan đạt chuẩn. |
| **L6** | Chất lượng mã & Kiến trúc | 76% | **96%** | ≥ 80% | Đóng `P1-02` (xóa `catalog.ts`, dùng chung `ToolDescriptor`, worker dispatch động qua `workerRegistry.resolve()`, nối `PluginRegistry`/`JobRunner`/`LicenseManager` vào `App.tsx`) và đóng `P2-03` (CI job `rust-check`, sửa filter `web` trong `check-bundle-size.mjs`). Đóng một phần `P2-04` (xóa 2 file rác root & sửa link `PLAN.md`; còn thiếu `CLAUDE.md` và đồng bộ 12 Luật). |
| **Tổng** | **Trung bình 6 lớp** | 88.33% | **96.17%** | **≥ 90%** | **PASS (0 P0, 0 P1, tổng ≥ 90%, không lớp nào < 80%)** |

---

## 2. Kết quả kiểm chứng Re-Audit (`a4b9be3..55d9689`)

### 2.1 Khóa Fixtures & Golden (`P1-01`)
```text
=== GIT LOG ===
55d9689 fix(phase-0): enforce plugin-only registry dispatch and wire JobRunner/LicenseManager
a4b9be3 chore: bootstrap FILEdit phase 0 docs, assets, agents rules, and fixtures
=== HEAD SHA ===
55d96896f6568aeb670c23bb8d4a9cc49dc9208e
=== DIFF tests/fixtures/ ===
EMPTY
=== DIFF golden files ===
EMPTY
```

### 2.2 Kiến trúc Plugin-Only (`P1-02` — Luật 1)
- `apps/web/src/catalog.ts`: **Đã xóa** (`exists=False`).
- `packages/plugin-sdk/src/index.ts`: bổ sung `ToolDescriptor<O>` và `defineToolDescriptor<O>()`; `ToolPlugin<O> extends ToolDescriptor<O>`.
- `packages/tools-pdf` (`src/merge.meta.ts`, `src/rotate.meta.ts`, `src/manifests.ts`, `package.json` exports `"./manifests"`) và `packages/tools-security` (`src/protect.meta.ts`, `src/manifests.ts`, `package.json` exports `"./manifests"`): dùng chung duy nhất **1 `ToolDescriptor`**, `merge.ts`/`rotate.ts`/`protect.ts` spread `...*ToolDescriptor`, giữ `pdf-lib` và `qpdf-wasm` tải lười trong Worker.
- `apps/web/src/workers/tool.worker.ts`: **0 nhánh `if (toolId === ...)`**; sử dụng `workerRegistry.registerPackage(...)` và `await workerRegistry.resolve(msg.toolId)`.
- `apps/web/src/registry.ts`, `apps/web/src/App.tsx`, `packages/ui/src/components/ToolWorkspace.tsx`: nối thật `appRegistry` (`PluginRegistry`), `jobRunner` (`JobRunner` với `AbortSignal`, progress và `handleCancel`), và `licenseManager` (`LicenseManager` kiểm tra `canExecute()` **trước khi chạy**, hiển thị `license-gate-banner` gắn nhãn `PRO` & vô hiệu hóa nút Run khi chọn > 5 tệp ở chế độ Free, không chặn tải file sau khi xử lý).
- `tests/e2e/offline.spec.ts`: đã xác minh tự động kịch bản thả 6 tệp PDF → hiện banner `PRO` + disable nút Run → xóa còn 2 tệp → nút Run bật lại và ghép thành công offline.

### 2.3 Kiểm tra P2/P3 & 4 ảnh chụp offline
- **`P2-01` (CLOSED):** `scripts/license-check.mjs` duyệt thật **522** gói transitive trong `node_modules/.pnpm` và **378** crates trong `apps/desktop/src-tauri/Cargo.lock`.
- **`P2-03` (CLOSED):** `.github/workflows/ci.yml` thêm job `rust-check` (`windows-latest`, `cargo check` & `cargo test`); `scripts/check-bundle-size.mjs:10` sửa filter thành `pnpm --filter web build`.
- **`P2-04` (Đóng một phần — vẫn mở `P2`):** Đã xóa `AUDIT_LEADER.md` và `PROGRESS.md` (0 byte) tại thư mục gốc (`exists=False`), đã sửa `AGENTS.md:4` trỏ về `PLAN.md`. **Phần còn thiếu:** `CLAUDE.md` chưa tồn tại (`exists=False`) và `AGENTS.md` vẫn giữ bản **11 Luật cứng** (chưa đồng bộ bản 12 Luật / mục phân tách Builder vs Auditor).
- **`P2-05` (CLOSED):** `packages/core/src/__tests__/security.test.ts` thêm test chặn `.txt` đổi đuôi `.pdf` (cả ASCII và UTF-8 tiếng Việt); `packages/core/src/__tests__/sentry.test.ts` test trực tiếp `initSafeSentry()` (`sendDefaultPii: false` + `beforeSend` scrub `[REDACTED_PATH]` và xóa `user`).
- **`P3-01` (CLOSED):** Thêm `--text-on-accent: #ffffff` trong `packages/ui/src/styles/tokens.css`; quét `#FFFFFF` và `#2563EB` ngoài `tokens.css` trả về **0 kết quả**.
- **`P3-02` (CLOSED):** Chuyển `activeToolsHeading` (`Phase 0 • Công cụ sẵn sàng`) và `footerMeta` (`v0.1.0 • Phase 0 • Sẵn sàng Ngoại tuyến`) sang `packages/i18n/src/index.ts`.
- **`P3-04` (CLOSED):** `apps/desktop/src-tauri/src/storage.rs` chặn tên thiết bị dành riêng NTFS (`CON`, `PRN`, `AUX`, `NUL`, `COM1–9`, `LPT1–9`) và trailing dot/space, kèm 6 case mới trong `rejects_traversal_and_invalid_filenames`.
- **Kiểm tra trực quan 4 ảnh `docs/audit/screenshots/*.png`:**
  - `home-light.png` & `home-dark.png`: thay đổi duy nhất là 2 chuỗi Việt hóa mới (`Phase 0 • Công cụ sẵn sàng`, `v0.1.0 • Phase 0 • Sẵn sàng Ngoại tuyến`); bố cục, màu sắc và dấu tiếng Việt giữ nguyên chuẩn.
  - `command-palette.png`: hộp `Ctrl+K` với `"ghep pdf"` hiển thị `Ghép PDF` / `pdf.merge`.
  - `font-check.png`: `/dev/font-check` xác nhận `External font CDN stylesheets: 0 (must be 0)`, hiển thị chuẩn `Tiếng Việt: ặ ữ ỳ ẵ Đ đ` với 6 offline font faces.

### 2.4 Kết quả nguyên văn 10 lệnh kiểm chứng trên `55d9689`
| Lệnh kiểm chứng | Kết quả thật | Exit |
|---|---|---:|
| `pnpm lint` | `$ eslint .` (0 lỗi) | `0` |
| `pnpm exec turbo run typecheck --force` | `Tasks: 15 successful, 15 total \| Cached: 0 cached, 15 total \| Time: 8.412s` | `0` |
| `pnpm test` | `Test Files 6 passed (6) \| Tests 26 passed (26) \| Duration 646ms` | `0` |
| `pnpm test:golden` | `Test Files 4 passed (4) \| Tests 17 passed (17) \| Duration 1.54s` | `0` |
| `pnpm --filter web build` | `1896 modules transformed \| built in 3.33s \| precache 46 entries (4258.47 KiB)` (`assets/index-cVPUDmf3.js` gzip `105.18 kB` theo Vite; `102.48 KB` theo `zlib.gzipSync` level 9) | `0` |
| `pnpm bundle:check` | `assets/index-cVPUDmf3.js (102.48 KB gzip) + registerSW.js (0.12 KB gzip) = TOTAL 102.60 KB gzip (<= 250.00 KB) — PASS` | `0` |
| `pnpm license:check` | `Production deps scanned: 14 \| Transitive .pnpm scanned: 522 \| Cargo.lock crates: 378 \| PASS — Zero AGPL/Ghostscript/MuPDF/GPL runtime violations detected \| NOTICES_UNCHANGED=True` | `0` |
| `pnpm coverage` | `Target tools (Appendix A): 128 \| Registered plugins: 3 (2.3%) \| Beta+ plugins: 3 (2.3%) \| Local-First ratio (K2): 100.0% (3/3)` | `0` |
| `pnpm test:e2e` | `1 passed (5.8s)` — 0 console error, 0 external request, kiểm chứng banner `PRO` cho `maxFreeBatch: 5` & chạy đủ 3 tool offline | `0` |
| `cargo test` (`apps/desktop/src-tauri`) | `test result: ok. 2 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out` | `0` |

---

## 3. Lịch sử & Trạng thái Danh sách Lỗi (P0 / P1 / P2 / P3)

### P0 — Chặn tuyệt đối (0 lỗi)
Không có.

### P1 — Cao / Cấm qua cổng (0 lỗi mở — 2 đã đóng)
| ID | Trạng thái | Luật / Lớp | Bằng chứng đóng |
|---|---|---|---|
| `P1-01` | **`CLOSED (55d9689)`** | Luật 5, R9 / L3 | Đã có Commit mốc 0 `a4b9be3` khóa `tests/fixtures/**` và commit sửa `55d9689`; `git diff a4b9be3..HEAD -- tests/fixtures/` và `**/*.golden.*` đều `EMPTY`. |
| `P1-02` | **`CLOSED (55d9689)`** | Luật 1 / L6 | Đã xóa `apps/web/src/catalog.ts`; tách `ToolDescriptor` dùng chung ở `packages/tools-pdf` và `packages/tools-security`; worker dispatch động qua `workerRegistry.resolve()`; `App.tsx` nối thật `PluginRegistry`, `JobRunner`, `LicenseManager` (`maxFreeBatch: 5`). |

### P2 — Trung bình / Theo dõi hồi quy (2 lỗi mở — 3 đã đóng)
| ID | Trạng thái | Luật / Lớp | Vị trí & Ghi chú |
|---|---|---|---|
| `P2-01` | **`CLOSED (55d9689)`** | Luật 9 / L2 | `scripts/license-check.mjs` đã duyệt `522` gói `.pnpm` & `378` crates `Cargo.lock`. |
| `P2-02` | **`OPEN`** | PLAN 4.3 / L3 | `tests/fixtures/` hiện có 11 tệp (mục tiêu Phase 0 là ≥ 30 tệp; bổ sung media FFmpeg LGPL & `.p12` tự ký ở Phase 1). |
| `P2-03` | **`CLOSED (55d9689)`** | CI / L6 | `.github/workflows/ci.yml` thêm job `rust-check`; `scripts/check-bundle-size.mjs:10` sửa filter `web`. |
| `P2-04` | **`OPEN` (một phần)** | Quản trị / L6 | Đã xóa `AUDIT_LEADER.md`, `PROGRESS.md` (0 byte) ở root và sửa link `AGENTS.md:4` → `PLAN.md`. **Còn lại:** tạo `CLAUDE.md` đồng bộ với `AGENTS.md` và cập nhật đủ 12 Luật cứng / mục phân tách Builder vs Auditor (nếu áp dụng). |
| `P2-05` | **`CLOSED (55d9689)`** | Test / L1 | Đã thêm test `.txt` giả `.pdf` trong `security.test.ts` và test `initSafeSentry()` trong `sentry.test.ts`. |

### P3 — Thấp (1 lỗi mở — 3 đã đóng)
| ID | Trạng thái | Luật / Lớp | Vị trí & Ghi chú |
|---|---|---|---|
| `P3-01` | **`CLOSED (55d9689)`** | Luật 11 / L5 | Dùng `--text-on-accent`; 0 hardcode `#FFFFFF` ngoài `tokens.css`. |
| `P3-02` | **`CLOSED (55d9689)`** | i18n / L5 | Chuyển `activeToolsHeading` & `footerMeta` vào `packages/i18n`. |
| `P3-03` | **`OPEN`** | Test / L3 | `packages/tools-pdf/src/__tests__/merge.golden.test.ts:131-132`: ngưỡng RAM `|| rssGrowthMB < 20` / `|| heapGrowthMB < 10` hơi lỏng, nên siết ở Phase 1 khi có fixture lớn. |
| `P3-04` | **`CLOSED (55d9689)`** | Windows FS / L1 | `apps/desktop/src-tauri/src/storage.rs` chặn tên thiết bị NTFS & trailing dot/space. |

---

## 4. Việc chưa thể kiểm chứng (Cần chủ dự án tự kiểm trên máy thật)

1. **Docker build & SSIM của `apps/server/workers/office/Dockerfile` (ADR-003 / KPI K3):** Docker Desktop Linux daemon đang tắt (`//./pipe/dockerDesktopLinuxEngine` không khả dụng). Cần kiểm chứng trên Docker/InstaBox trước Phase 3.
2. **Chạy GUI Desktop Tauri v2 (`tauri dev`) khi tắt Wi-Fi vật lý & kiểm tra MSIX sandbox:** Auditor không tự build release `.msix` (Luật 8) và không ngắt Wi-Fi vật lý trên máy thật.
3. **Đo Lighthouse CI (KPI K7: PWA ≥ 90 / A11y ≥ 95 / Performance ≥ 85):** Chưa tích hợp trong Phase 0.
4. **Cấu hình Branch Protection & GPG signed commits trên GitHub remote:** Chưa kiểm tra được do chưa có kết nối/cấu hình remote.

---

## 5. Lưu trữ chi tiết Lần 1 (tham chiếu truy vết)
Bản kiểm toán Lần 1 (`UNCOMMITTED (0 commits)`, `88.33%`, `0 P0 / 2 P1 / 5 P2 / 4 P3`, **KHÔNG QUA CỔNG**) đã xác minh Visual Assets (`Wide310x150Logo.png` = `310×150px`, `og-image.png` = `1200×630px`, `icon.ico` 6 entries), `qpdf --show-encryption` (`R = 6`, `AESv3`, từ chối mở không mật khẩu `exit=2`), 5 file `docs/ADR/ADR-001..005*.md` (ADR-003 hard guard không Ghostscript/MuPDF, ADR-004 loại bỏ `@ffmpeg/core@0.12.6` GPL), và header COOP/COEP trong `apps/web/public/_headers`. Tất cả các hạng mục này đều không có hồi quy ở commit `55d9689`.
