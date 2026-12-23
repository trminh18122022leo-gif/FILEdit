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
| **Phase 0** | 2026-12-23 | `UNCOMMITTED (0 commits)` | 92% | 90% | 85% | 95% | 92% | 76% | **88.33%** | `0 / 2 / 5 / 4` | **KHÔNG QUA CỔNG** | [phase-0.md](./audit/phase-0.md) |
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
| `P1-01` | Phase 0 | **P1** | `OPEN` | Luật 5, R9 / L3 | Git repository | Chưa có commit nào (`No commits yet`), thiếu Commit mốc 0 khóa `tests/fixtures/**` và Commit SHA Phase 0 để chạy `git diff`. | Trước Re-Audit Phase 0 |
| `P1-02` | Phase 0 | **P1** | `OPEN` | Luật 1 / L6 | `apps/web/src/catalog.ts:15-140`, `apps/web/src/workers/tool.worker.ts:36-50`, `apps/web/src/App.tsx` | Nhân bản thủ công manifest/Zod trong `catalog.ts`, hardcode `if (toolId === ...)` trong worker; `PluginRegistry`, `JobRunner`, `LicenseManager` chưa nối vào `App.tsx`. | Trước Re-Audit Phase 0 |
| `P2-01` | Phase 0 | **P2** | `OPEN` | Luật 9 / L2 | `scripts/license-check.mjs:71-82` | Chưa thực sự duyệt transitive packages trong `node_modules/.pnpm` và chưa quét `apps/desktop/src-tauri/Cargo.lock`. | Phase 1 (hoặc Re-Audit Phase 0) |
| `P2-02` | Phase 0 | **P2** | `OPEN` | PLAN 4.3 / L3 | `tests/fixtures/` | Mới có 11 tệp fixture (mục tiêu Phase 0 là ≥ 30 tệp, thiếu fixture media FFmpeg LGPL & `.p12` tự ký). | Phase 1 |
| `P2-03` | Phase 0 | **P2** | `OPEN` | CI / L6 | `.github/workflows/ci.yml:14-28`, `scripts/check-bundle-size.mjs:10` | Job CI tên `(+ Rust Check)` chưa chạy `cargo test`; `check-bundle-size.mjs:10` ghi sai filter `@filedit/web` (tên thật: `web`). | Phase 1 |
| `P2-04` | Phase 0 | **P2** | `OPEN` | Quản trị / L6 | `AGENTS.md`, `AUDIT_LEADER.md`, `PROGRESS.md` | `AGENTS.md` mới có 11 Luật cứng và trỏ `docs/MASTER_PLAN.md` (thực tế: `PLAN.md`); tồn tại 2 file rác 0 byte ở root. | Trước Re-Audit Phase 0 |
| `P2-05` | Phase 0 | **P2** | `OPEN` | Test / L1 | `packages/core/src/__tests__/security.test.ts`, `sentry.test.ts` | Thiếu unit test hồi quy cho `.txt` đổi đuôi `.pdf` và test gọi trực tiếp `initSafeSentry()`. | Phase 1 |
| `P3-01` | Phase 0 | **P3** | `OPEN` | Luật 11 / L5 | `packages/ui/src/components/BentoHome.tsx:217`, `ToolWorkspace.tsx:400,554` | Hardcode `#FFFFFF` ngoài `tokens.css`. | Phase 1 |
| `P3-02` | Phase 0 | **P3** | `OPEN` | i18n / L5 | `packages/ui/src/components/BentoHome.tsx:335`, `AppShell.tsx:309` | Chuỗi tiếng Anh hardcode ở giao diện `vi`. | Phase 1 |
| `P3-03` | Phase 0 | **P3** | `OPEN` | Test / L3 | `packages/tools-pdf/src/__tests__/merge.golden.test.ts:131-132` | Ngưỡng kiểm tra RAM `|| rssGrowthMB < 20` / `|| heapGrowthMB < 10` hơi lỏng. | Phase 1 |
| `P3-04` | Phase 0 | **P3** | `OPEN` | Windows FS / L1 | `apps/desktop/src-tauri/src/storage.rs` | Chưa chặn tên thiết bị dành riêng NTFS (`CON`, `PRN`, `AUX`, `NUL`, `COM1–9`, `LPT1–9`) và trailing dot/space. | Phase 1 |

---

## 3. Hạng mục chưa thể kiểm chứng trên máy Audit (Phase 0)

| # | Hạng mục | Lý do chưa kiểm chứng được | Người chịu trách nhiệm |
|---|---|---|---|
| 1 | `docker build` `apps/server/workers/office/Dockerfile` & đo SSIM Office → PDF (ADR-003 / K3) | Docker Desktop Linux daemon đang tắt (`//./pipe/dockerDesktopLinuxEngine` không tồn tại). | Chủ dự án (Docker / InstaBox) trước Phase 3 |
| 2 | Chạy GUI Tauri v2 (`tauri dev`) khi tắt Wi-Fi vật lý & test hộp cát MSIX | Không tự build release `.msix` (Luật 8) và không ngắt Wi-Fi vật lý trong phiên Audit. | Chủ dự án trên máy Windows thật |
| 3 | Đo Lighthouse CI (KPI K7: PWA ≥ 90 / A11y ≥ 95 / Performance ≥ 85) | Chưa cấu hình Lighthouse CI trong Phase 0. | Builder + CI trước Phase 1 release |
| 4 | GitHub Branch Protection & GPG signed commits | Chưa có commit / remote history để kiểm tra. | Chủ dự án khi đẩy lên GitHub |
