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
| Phase 1 | — | — | — | — | — | — | — | — | — | — | Chưa kiểm toán | — |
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
| `P1-02` | Phase 0 | **P1** | `CLOSED (55d9689)` | Luật 1 / L6 | `apps/web/src/catalog.ts` (đã xóa), `apps/web/src/workers/tool.worker.ts`, `apps/web/src/App.tsx` | Dùng chung `ToolDescriptor`, dispatch động qua `workerRegistry.resolve()`, nối thật `PluginRegistry`, `JobRunner`, `LicenseManager` (`maxFreeBatch: 5`, không khóa lưu). | Đã đóng |
| `P2-01` | Phase 0 | **P2** | `CLOSED (55d9689)` | Luật 9 / L2 | `scripts/license-check.mjs` | Đã duyệt thật 522 gói transitive `.pnpm` & 378 crates `Cargo.lock`; chặn `@ffmpeg/core@`, `libx264`, `libx265`. | Đã đóng |
| `P2-02` | Phase 0 | **P2** | `OPEN` | PLAN 4.3 / L3 | `tests/fixtures/` | Mới có 11 tệp fixture (mục tiêu Phase 0 là ≥ 30 tệp, thiếu fixture media FFmpeg LGPL & `.p12` tự ký). | Phase 1 |
| `P2-03` | Phase 0 | **P2** | `CLOSED (55d9689)` | CI / L6 | `.github/workflows/ci.yml`, `scripts/check-bundle-size.mjs` | Đã tách job `rust-check` (`windows-latest`, `cargo check`/`cargo test`) và sửa filter `web`. | Đã đóng |
| `P2-04` | Phase 0 | **P2** | `OPEN` (một phần) | Quản trị / L6 | `AGENTS.md`, `CLAUDE.md` | Đã xóa `AUDIT_LEADER.md`, `PROGRESS.md` (0 byte) ở root và sửa link `AGENTS.md:4` → `PLAN.md`. **Còn lại:** chưa có `CLAUDE.md` đồng bộ với `AGENTS.md` và chưa cập nhật bản 12 Luật / mục phân tách Builder vs Auditor. | Phase 1 |
| `P2-05` | Phase 0 | **P2** | `CLOSED (55d9689)` | Test / L1 | `packages/core/src/__tests__/security.test.ts`, `sentry.test.ts` | Đã bổ sung test `.txt` giả `.pdf` (ASCII/UTF-8 Việt) và test gọi trực tiếp `initSafeSentry()`. | Đã đóng |
| `P3-01` | Phase 0 | **P3** | `CLOSED (55d9689)` | Luật 11 / L5 | `packages/ui/src/styles/tokens.css`, `BentoHome.tsx`, `ToolWorkspace.tsx` | Đã thêm `--text-on-accent: #ffffff`; 0 hardcode `#FFFFFF` ngoài `tokens.css`. | Đã đóng |
| `P3-02` | Phase 0 | **P3** | `CLOSED (55d9689)` | i18n / L5 | `packages/i18n/src/index.ts`, `BentoHome.tsx`, `AppShell.tsx` | Đã chuyển `activeToolsHeading` & `footerMeta` sang `packages/i18n`. | Đã đóng |
| `P3-03` | Phase 0 | **P3** | `OPEN` | Test / L3 | `packages/tools-pdf/src/__tests__/merge.golden.test.ts:131-133` | **Flaky quan sát thực tế trên `db74525`:** fail 1 lần khi chạy song song tải Docker, pass 2/2 lần cô lập (mặc định & `--expose-gc`). Cần chạy với `--expose-gc` hoặc ổn định ngưỡng đo RAM. | Phase 1 |
| `P3-04` | Phase 0 | **P3** | `CLOSED (55d9689)` | Windows FS / L1 | `apps/desktop/src-tauri/src/storage.rs` | Đã chặn tên thiết bị NTFS (`CON`, `PRN`, `AUX`, `NUL`, `COM1–9`, `LPT1–9`) và trailing dot/space. | Đã đóng |

---

## 3. Hạng mục chưa thể kiểm chứng độc lập trên máy Audit (sau Phase 0 Final)

> **Đã hoàn tất kiểm chứng trực tiếp tại `db74525`:** Docker build & `AGPL_CLEAN=true` của `filedit-office-worker:phase0` (`ID=1d9c6140210f`, `1.14 GB`), chuyển đổi `.docx`/`.pptx` (`CONVERT_EXIT=0`), và cấu hình GPG signing cục bộ (`commit.gpgsign=true`).

| # | Hạng mục | Lý do chưa kiểm chứng độc lập được | Người chịu trách nhiệm |
|---|---|---|---|
| 1 | Tái lập Lighthouse K7 (PWA ≥ 90 / A11y ≥ 95 / Performance ≥ 85) | Máy Audit không có CLI `lighthouse` (`LH_EXIT=1`) và repo chưa lưu file report JSON/HTML hay script Lighthouse CI (chỉ có số ghi trong `docs/PROGRESS.md`). | Builder + CI ở Phase 1 |
| 2 | Đo SSIM Office → PDF (KPI K3 ≥ 0.90) | `tests/fixtures/` chưa có bản PDF tham chiếu xuất trực tiếp từ Microsoft Office (Luật 5 khóa fixtures); `sample_vietnamese.xlsx` ghi nhận cắt cột B hẹp. | Chủ dự án / Builder ở Phase 3 |
| 3 | Chạy GUI Tauri v2 (`tauri dev`) khi tắt Wi-Fi vật lý & test hộp cát MSIX | Không tự build release `.msix` (Luật 8) và không ngắt Wi-Fi vật lý trong phiên Audit. | Chủ dự án trên máy Windows thật |
| 4 | GitHub remote Branch Protection & required signed commits | `git remote -v` hiện rỗng (chưa gắn remote repository). | Chủ dự án khi đẩy lên GitHub |
