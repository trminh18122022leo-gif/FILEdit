# FILEdit — Tiến độ Triển khai (`docs/PROGRESS.md`)

> Cập nhật lần cuối: **2026-12-23** | Giai đoạn hiện tại: **ĐÃ SỬA P1-02 & CÁC MỤC P2/P3 AN TOÀN — SẴN SÀNG RE-AUDIT PHASE 0**

## Tổng quan 5 Chặng Phase 0 + Phiên Khắc phục Cổng Audit

| Hạng mục | Nội dung | Trạng thái | Ghi chú kiểm chứng |
|---|---|---|---|
| **Chặng 1–5** | Monorepo `pnpm` + Turborepo, Tauri v2, Hono, 13 `packages/*`, font offline, full PWA/MSIX assets, UI Shell, SDK/Core/Testkit, 3 công cụ lát cắt dọc, CI 6 job (+ `rust-check`), 5 ADR đo số liệu thật | **DONE** | Mốc commit khóa fixtures: `a4b9be3` |
| **Fix P1-02 (Luật 1)** | Tách `ToolDescriptor` + entry `./manifests` không engine trong `packages/tools-pdf` & `packages/tools-security`; xóa `apps/web/src/catalog.ts`; nâng cấp `PluginRegistry` (`registerPackage`, `resolve`); xóa hardcode `if (toolId === ...)` trong `tool.worker.ts`; nối `PluginRegistry`, `JobRunner` (AbortSignal/progress), `LicenseManager` (`maxFreeBatch: 5` upfront, không khóa lưu) vào `App.tsx` & `ToolWorkspace.tsx` | **DONE** | 26/26 unit tests (+ `registry.test.ts`), E2E test kiểm chứng 6 file hiện banner `PRO` & khóa nút Run, xóa về 2 file chạy sạch; bundle vẫn **102.60 KB gzip** |
| **Fix P2-01 (Luật 9)** | Mở rộng `scripts/license-check.mjs` duyệt đệ quy toàn bộ `node_modules/.pnpm` & quét `Cargo.lock` | **DONE** | Đã quét 14 prod deps + **522 transitive `.pnpm`** + **378 crates `Cargo.lock`**, 0 vi phạm |
| **Fix P2-03 (CI)** | Thêm job `rust-check` (`windows-latest`) chạy `cargo check`/`cargo test` vào `.github/workflows/ci.yml`; sửa thông báo filter `@filedit/web` → `web` trong `scripts/check-bundle-size.mjs` | **DONE** | CI tách rõ `lint-type` và `rust-check` |
| **Fix P2-04 (Quản trị)** | Sửa đường dẫn `docs/MASTER_PLAN.md` → `PLAN.md` trong `AGENTS.md`; xóa 2 file rác 0 byte `AUDIT_LEADER.md` và `PROGRESS.md` tại thư mục gốc | **DONE** | Nguồn sự thật thống nhất (`PLAN.md`, `docs/AUDIT_LEDGER.md`, `docs/PROGRESS.md`) |
| **Fix P2-05 (Test L1)** | Bổ sung unit test `.txt` đổi đuôi `.pdf` (ASCII & UTF-8 Việt) trong `security.test.ts` và test gọi trực tiếp `initSafeSentry()` trong `sentry.test.ts` | **DONE** | `security.test.ts` (7/7), `sentry.test.ts` (4/4) PASS |
| **Fix P3-01 (Luật 11)** | Thêm token `--text-on-accent: #ffffff` vào `tokens.css` và thay 3 chỗ hardcode `#FFFFFF` tại `BentoHome.tsx`, `ToolWorkspace.tsx` | **DONE** | Đạt Single Source of Design |
| **Fix P3-02 (i18n)** | Chuyển toàn bộ chuỗi tiếng Anh hardcode (`activeToolsHeading`, `footerMeta`, banner LicenseManager) sang `packages/i18n` (`vi`/`en`) | **DONE** | Không còn chuỗi hardcode tiếng Anh ở locale `vi` |
| **Fix P3-04 (NTFS)** | Chặn tên thiết bị dành riêng NTFS (`CON`, `PRN`, `AUX`, `NUL`, `COM1–9`, `LPT1–9`) và trailing dot/space trong `apps/desktop/src-tauri/src/storage.rs` | **DONE** | `cargo test` PASS (2/2 Rust tests với các case mới) |

> **Các mục cố ý chưa đụng trong phiên này (giữ nguyên rule khóa file):**
> - `P1-01`: Đã có commit mốc 0 `a4b9be3` trước phiên này (`git diff a4b9be3 -- tests/fixtures/` rỗng 100%).
> - `P2-02` (mở rộng `tests/fixtures/**` từ 11 → ≥ 30 tệp) và `P3-03` (chỉnh ngưỡng RAM trong `merge.golden.test.ts`): Giữ nguyên theo yêu cầu không sửa `tests/fixtures/**` hay `**/*.golden.*`.
> - `docs/audit/**` và `docs/AUDIT_LEDGER.md`: Giữ nguyên không chỉnh sửa (chỉ Auditor độc lập được phép ghi).

## Kết quả Lệnh Kiểm chứng Thật (2026-12-23)

- `pnpm lint`: **PASS** (0 errors, 0 warnings)
- `pnpm typecheck`: **PASS** (15/15 packages)
- `pnpm test`: **PASS** (6/6 files, 26/26 unit tests)
- `pnpm test:golden`: **PASS** (4/4 files, 17/17 golden tests trên `qpdf 12.4.0`, `pdftotext`, `pixelmatch`)
- `pnpm --filter web build`: **PASS** (`3.79s`, Workbox precache 46 entries = `4258.47 KiB`)
- `pnpm bundle:check`: **PASS** (**`102.60 KB` gzip** ≤ `250.00 KB` gzip)
- `pnpm license:check`: **PASS** (14 declared deps, **522 transitive `.pnpm`**, **378 `Cargo.lock` crates**, 0 vi phạm AGPL/Ghostscript/MuPDF/GPL)
- `pnpm coverage`: **3/128** công cụ Appendix A (`2.3%`, 3/3 `beta`, **100.0% Local-First**)
- `pnpm test:e2e`: **PASS** (`1 passed (6.3s)`, 100% offline, 0 external requests, 0 console errors, kiểm chứng banner `PRO` khi quá `maxFreeBatch: 5` + chạy `pdf.merge` → `pdf.rotate` → `security.protect` AES-256)
- `cargo check` & `cargo test` (`apps/desktop/src-tauri`): **PASS** (`2 passed; 0 failed`)

## Tóm tắt Kết luận 5 ADR (`docs/ADR/`)
- **ADR-001 (`qpdf-wasm`):** `Chấp nhận` (`439.1 KB` gzip, AES-256 avg `48.63 ms`, Apache-2.0 / ISC)
- **ADR-002 (`pdf.js` vs `PDFium-WASM`):** `Chấp nhận` (`pdf.js` mặc định `725.9 KB` gzip, sai số `0.00 pt`; `PDFium` tải lười Phase 2/5)
- **ADR-003 (Office Docker không AGPL):** `Chấp nhận` (`LibreOffice` + `qpdf` + `LittleCMS2` + `pdfcpu` + `veraPDF`; chờ xác minh `docker build` khi bật Docker daemon / InstaBox)
- **ADR-004 (`ffmpeg.wasm` LGPL):** `Thay thế` (phát hiện `@ffmpeg/core@0.12.6` chứa `--enable-gpl`/`libx264`/`libx265` dù ghi `MIT`; đã chặn cứng trong `license-check.mjs`)
- **ADR-005 (`tesseract.js` `vie`+`eng`):** `Chấp nhận` (`vie` `1.59 MB`; cần deskew + 300 DPI + `vie_best` ở Phase 2B để đạt K4)
