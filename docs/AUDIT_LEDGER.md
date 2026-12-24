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
| Phase 2A | — | — | — | — | — | — | — | — | — | — | Chưa kiểm toán | — |
| Phase 2B | — | — | — | — | — | — | — | — | — | — | Chưa kiểm toán | — |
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
| `P2-04` | Phase 0 | **P2** | `CLOSED (4203875)` | Quản trị / L6 | `AGENTS.md`, `CLAUDE.md` | `AGENTS.md` và `CLAUDE.md` khớp 100% SHA-256 (`EXACT_MATCH=True`), đủ 12 Luật cứng và mục phân tách Builder vs. Auditor. | Đã đóng |
| `P2-05` | Phase 0 | **P2** | `CLOSED (55d9689)` | Test / L1 | `packages/core/src/__tests__/security.test.ts`, `sentry.test.ts` | Đã bổ sung test `.txt` giả `.pdf` và test gọi trực tiếp `initSafeSentry()`. | Đã đóng |
| `P3-01` | Phase 0 | **P3** | `CLOSED (55d9689)` | Luật 11 / L5 | `packages/ui/src/styles/tokens.css`, `BentoHome.tsx`, `ToolWorkspace.tsx` | Dùng `--text-on-accent`; 0 hardcode `#FFFFFF` ngoài `tokens.css`. | Đã đóng |
| `P3-02` | Phase 0 | **P3** | `CLOSED (55d9689)` | i18n / L5 | `packages/i18n/src/index.ts`, `BentoHome.tsx`, `AppShell.tsx` | Chuyển `activeToolsHeading` & `footerMeta` sang `packages/i18n`. | Đã đóng |
| `P3-03` | Phase 0 | **P3** | `OPEN` | Test / L3 | `packages/tools-pdf/src/__tests__/merge.golden.test.ts:131-133` | Ngưỡng kiểm tra RAM hơi lỏng; đã phủ strict `--expose-gc` trong `scripts/bench-phase1.ts`. | Khóa theo Luật 5 (đã phủ bởi `bench-phase1.ts`) |
| `P3-04` | Phase 0 | **P3** | `CLOSED (55d9689)` | Windows FS / L1 | `apps/desktop/src-tauri/src/storage.rs` | Đã chặn tên thiết bị NTFS & trailing dot/space. | Đã đóng |
| **`P0-P1-01`** | Phase 1 | **P0** | `CLOSED (4203875)` | Luật 6 / **L1** | `packages/core/src/presets.ts`, `ToolWorkspace.tsx:848-856`, `presets.test.ts` | `stripSensitiveOptions` lọc sạch khóa nhạy cảm cả khi lưu lẫn nạp (kèm ghi đè dữ liệu legacy) và lọc thêm field `kind === "password"`; unit + E2E PASS. | Đã đóng |
| **`P1-P1-01`** | Phase 1 | **P1** | `CLOSED (1de63b1 + 4203875)` | Luật 5, R9 / **L3, L6** | Git repository | 2 commit tách biệt ký `GPG=G` (`1de63b1` fixtures-only, `4203875` code), working tree sạch, 0 sửa fixtures/golden Phase 0. | Đã đóng |
| **`P1-P1-02`** | Phase 1 | **P1** | `CLOSED (4203875)` | DoD 3.2, K5 / **L4** | `package.json:22`, `scripts/bench-phase1.ts` | Chạy `node --expose-gc --import tsx`; PASS 2/2 lần chạy độc lập (`Live +0.07% / +0.02%`, `Heap +0.11% / +0.04%`, `RSS +1.58% / +1.99%`, `<= +10.00%`). | Đã đóng |
| `P2-P1-01` | Phase 1 | **P2** | `OPEN` | Windows 11 / L6 | `apps/desktop/src-tauri/msix/AppxManifest.xml:70-83` | Khai báo `<desktop5:Verb Clsid=...>` nhưng thiếu `<com:ComServer>` và COM DLL (`IExplorerCommand`). | Trước đóng gói MSIX / Phase 2A |
| `P2-P1-02` | Phase 1 | **P2** | `CLOSED (4203875)` | DoD, Luật 2 / L4 | `apps/web/src/App.tsx:142,160`, `packages/core/src/file-store.ts:108-126` | Dọn outputs khi đổi tool/chạy mới/hủy/về trang chủ, `clear()` lúc khởi động & `beforeunload`, `OpfsFileStore.clear()` quét sạch file mồ côi. | Đã đóng |
| `P2-P1-03` | Phase 1 | **P2** | `CLOSED (4203875)` | Windows Native / L3 | `apps/web/src/App.tsx:104,144-155,431` | Lưu đường dẫn từ Tauri `get_launch_files` vào `sourcePathRef.current` và truyền vào `saveQuickAtomic`. | Đã đóng |
| `P2-P1-04` | Phase 1 | **P2** | `CLOSED (4203875)` | Test / L3 | `tests/e2e/offline.spec.ts` | FLOW 5 nối chuỗi `pdf.merge → pdf.page-numbers (roman-upper) → download` (`%PDF-`) & FLOW 9 assert `localStorage` sạch mật khẩu. | Đã đóng |
| `P3-P1-01` | Phase 1 | **P3** | `CLOSED (4203875)` | UI / L5 | `packages/ui/src/components/BentoHome.tsx:105` | Cập nhật `plannedCount: 22` cho nhóm *Edit & Forms* (`12/22`); xác minh trên `phase1-home-light.png`. | Đã đóng |
| `P3-P1-02` | Phase 1 | **P3** | `OPEN` | i18n / L5 | `apps/web/src/App.tsx:610`, `desktop-bridge.ts:25,45,59` | Một số toast hardcode tiếng Việt khi ở chế độ `en`. | Phase 2A |
| `P3-P1-03` | Phase 1 | **P3** | `CLOSED (4203875)` | Luật 2 / L1 | `packages/tools-pdf/src/shared/fonts.ts:39-40` | Chuyển sang `import.meta.url`; quét tĩnh 0 lời gọi `process.cwd()` thực thi. | Đã đóng |

---

## 3. Hạng mục chưa thể kiểm chứng độc lập trên máy Audit (sau Phase 1 Re-Audit — `4203875`)

> **Đã hoàn tất kiểm chứng trực tiếp trong Phase 1:** Lighthouse K7 (`node scripts/run-lighthouse.mjs` → Perf **100** / A11y **95** / BP **100** / SEO **92** / PWA **100** / **0 external reqs**), Docker ADR-003 (`AGPL_CLEAN=true`, `1.14 GB`), và GPG cục bộ (`commit.gpgsign=true`).

| # | Hạng mục | Lý do chưa kiểm chứng độc lập được | Người chịu trách nhiệm |
|---|---|---|---|
| 1 | Menu chuột phải gốc Windows 11 trên gói MSIX thật | Chưa build `.msix` (Luật 8) và `AppxManifest.xml` còn thiếu `<com:ComServer>` / COM DLL (`P2-P1-01`). | Chủ dự án + Builder trước phát hành MSIX v0.5 |
| 2 | Test thủ công GUI Desktop Tauri v2 khi tắt Wi-Fi vật lý | Không ngắt Wi-Fi vật lý trong phiên Audit: cần tự thử `capture_screen` (GDI đa màn hình), copy `CF_HDROP` (`Ctrl+V` sang Zalo/Explorer/Email) và `Ctrl+S` lưu ghi đè. | Chủ dự án trên máy Windows thật |
| 3 | Thanh toán Microsoft Store IAP thật (`get_store_license_status`) | Cần thử trên Windows Store sandbox / Partner Center khi đẩy bản nháp MSIX v0.5. | Chủ dự án |
| 4 | Đo SSIM Office → PDF (KPI K3 ≥ 0.90) | `tests/fixtures/` chưa có bản PDF tham chiếu xuất từ Microsoft Office. | Chủ dự án / Builder ở Phase 3 |
| 5 | GitHub remote Branch Protection & required signed commits | `git remote -v` hiện rỗng. | Chủ dự án khi đẩy lên GitHub |
