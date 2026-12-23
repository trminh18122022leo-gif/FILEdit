# Báo cáo Kiểm toán Độc lập — CỔNG PHASE 0

- **Ngày kiểm toán:** 2026-12-23
- **Phạm vi:** Phase 0 — Nền móng Song song (Web + Tauri v2), Visual Assets, Giao diện Offline, Lõi/Bảo mật, 3 Công cụ Lát cắt dọc (`pdf.merge`, `pdf.rotate`, `security.protect`) & 5 ADR
- **Commit SHA hiện tại:** `UNCOMMITTED (0 commits)` — `git status` báo `On branch main / No commits yet`; `git log --oneline -n 20` trả về `fatal: your current branch 'main' does not have any commits yet`
- **Thống kê lỗi:** **0 P0 | 2 P1 | 5 P2 | 4 P3**
- **Điểm 6 lớp (L1–L6):** L1 **92%** | L2 **90%** | L3 **85%** | L4 **95%** | L5 **92%** | L6 **76%** → **Tổng trung bình: 88.33%**
- **Kết luận dứt khoát:** **KHÔNG QUA CỔNG (FAIL)**

> Lý do chặn cổng: (1) Tồn tại **2 lỗi P1** (`P1-01`, `P1-02`); (2) Tổng trung bình 6 lớp đạt **88.33%** (< 90%); (3) Lớp **L6 (Chất lượng mã & kiến trúc)** đạt **76%** (< 80%).

---

## 1. Bảng điểm 6 lớp (L1–L6)

| Lớp | Tiêu chí | Điểm | Ngưỡng | Căn cứ chấm điểm thực tế |
|---|---|---:|---:|---|
| **L1** | Bảo mật & Thực thi an toàn | **92%** | ≥ 80% | AES-256 (`R = 6`, `AESv3`) xác minh bằng `qpdf --show-encryption`, mở không mật khẩu bị từ chối (`exit=2`); magic bytes chặn cả `.txt` đổi đuôi `.pdf` và `application/octet-stream`; `assertSafePath` & Rust `validate_safe_filename` chặn traversal cả `/` lẫn `\`; `SafeSentry` scrub `[REDACTED_PATH]` và xóa `event.user`. Trừ điểm: `P2-05` (thiếu unit test hồi quy `.txt` giả `.pdf` & gọi trực tiếp `initSafeSentry()`), `P3-04` (Rust chưa chặn tên thiết bị NTFS `CON`/`PRN`/`AUX`/`NUL`/`COM1–9`/`LPT1–9`). |
| **L2** | Quyền riêng tư & Giấy phép (License Gate) | **90%** | ≥ 80% | Quét độc lập **525/525 gói transitive** trong `node_modules/.pnpm` và `Cargo.lock`: **0 gói AGPL-3.0**, **0 Ghostscript/MuPDF**, **0 GPL-2/3** (`@img/sharp-win32-x64@0.35.6` là `Apache-2.0 AND LGPL-3.0-or-later`). `ADR-004` phát hiện `@ffmpeg/core@0.12.6` chứa `--enable-gpl`/`libx264`/`libx265` dù metadata ghi `MIT` và đã chặn trong `license-check.mjs`. Trừ điểm: `P2-01` (`scripts/license-check.mjs:71-82` chưa thực sự duyệt transitive trong `.pnpm` & chưa quét `Cargo.lock`). |
| **L3** | Độ đúng chức năng & Fixture/Golden | **85%** | ≥ 80% | `pnpm test` 22/22 pass, `pnpm test:golden` 17/17 pass, `cargo test` 2/2 pass, **0 dấu hiệu "test kịch"** (kiểm chứng bằng `qpdf`, `pdftotext`, `pixelmatch` thật). SHA-256 11/11 fixture khớp `manifest.json`. Trừ điểm: `P1-01` (chưa có Git commit để chạy `git diff <commit_moc_0>..HEAD -- tests/fixtures/`), `P2-02` (mới có 11/≥30 fixture Phase 0), `P3-03` (ngưỡng RAM `merge.golden.test.ts:131-132` còn lỏng). |
| **L4** | Hiệu năng, Bundle & Offline | **95%** | ≥ 80% | Bundle trang chủ **100.28 KB gzip** (≤ 250.00 KB K6); `qpdf.wasm` nạp lười trong Worker; Playwright E2E offline chặn 100% mạng ngoài pass (0 console error, 0 external request, COOP/COEP đúng). Trừ nhẹ do chưa đo được Lighthouse CI (K7) & `docker build` ADR-003 (ghi vào mục *Việc chưa thể kiểm chứng*). |
| **L5** | Trợ năng, Design System & UI/UX | **92%** | ≥ 80% | 0 CDN font/script ngoài, 0 mã `#2563EB`, 100% icon `lucide-react` `strokeWidth={1.75}`, font `@fontsource/be-vietnam-pro` (static) + variable display/mono offline; kiểm tra trực quan 4 ảnh chụp Light (`#FAF9F6`), Dark (`#141312`), `Ctrl+K` (`"ghep pdf"` → `Ghép PDF`), `/dev/font-check` (`"Tiếng Việt: ặ ữ ỳ ẵ Đ đ"`). Trừ điểm: `P3-01` (3 dòng `#FFFFFF` hardcode ngoài `tokens.css`), `P3-02` (2 chuỗi tiếng Anh hardcode ở locale `vi`). |
| **L6** | Chất lượng mã & Kiến trúc | **76%** | ≥ 80% | `pnpm lint` EXIT=0, `pnpm exec turbo run typecheck --force` 15/15 pass. **Không đạt ngưỡng 80%** do **`P1-02`** (vi phạm Plugin-Only: `apps/web/src/catalog.ts` nhân bản manifest/Zod, `tool.worker.ts` hardcode `if (toolId === ...)`, `PluginRegistry`/`JobRunner`/`LicenseManager` chưa nối vào `App.tsx`), `P2-03` (CI job tên `+ Rust Check` nhưng không chạy cargo, `check-bundle-size.mjs:10` sai filter `@filedit/web`), và `P2-04` (`AGENTS.md` lệch tên/số luật, còn 2 file rác 0 byte ở root). |
| **Tổng** | **Trung bình 6 lớp** | **88.33%** | **≥ 90%** | **FAIL (Chưa đạt ngưỡng ≥ 90%, có L6 < 80% và 2 P1)** |

---

## 2. Kết quả kiểm chứng trực tiếp theo từng hạng mục

### 2.0 Trạng thái Git
Lệnh chạy: `git status` & `git log --oneline -n 20`
```text
On branch main

No commits yet

Untracked files:
  .env.example, .github/, .gitignore, .prettierrc, AGENTS.md, AUDIT_LEADER.md,
  PLAN.md, PROGRESS.md, THIRD_PARTY_NOTICES.txt, apps/, assets/, docs/,
  eslint.config.mjs, package.json, packages/, playwright.config.ts,
  pnpm-lock.yaml, pnpm-workspace.yaml, scripts/, tests/, tsconfig.base.json,
  turbo.json, vitest.config.ts

=== GIT LOG ===
fatal: your current branch 'main' does not have any commits yet
```

### 2.1 Monorepo, Tauri v2 & MS Store Compliance (Luật 2, 3, 8)
- **Quét tĩnh `process.cwd|writeFileSync|writeFile(|updater|tauri-plugin-updater|sandbox|stripe|paddle|lemonsqueezy` trên `apps/` và `packages/`:**
  - `apps/desktop/src-tauri/capabilities/default.json:4` — comment mô tả không dùng updater/FS tùy ý.
  - `packages/core/src/file-store.ts:190` — comment `Never writes to process.cwd() (Rule 2).`
  - `packages/testkit/src/pdf-matchers.ts:17` — `fs.writeFileSync(tmpFile, input)` (ghi vào `os.tmpdir()`).
  - `packages/tools-security/src/protect.ts:160` — `qpdf.FS.writeFile(inPath, bytes)` (Emscripten MEMFS).
  - **Kết quả:** **0 vi phạm** ghi `process.cwd()` / đường dẫn tương đối, **0 auto-updater** ngoài Store, **0 nút thanh toán giả/sandbox**.
- **Cấu hình Tauri v2 (`apps/desktop/src-tauri/`):**
  - `tauri.conf.json`: CSP chặt (`default-src 'self' asset: https://asset.localhost; ... script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' ipc: http://ipc.localhost`). Không có updater plugin.
  - `Cargo.toml`: chỉ phụ thuộc `tauri` (2), `serde`, `serde_json`, `uuid` (v4).
  - `capabilities/default.json`: chỉ cấp `["core:default"]`.
  - `src/storage.rs`: dùng `app.path().app_data_dir()/temp` (fallback `std::env::temp_dir()/filedit-temp`), kiểm tra `validate_safe_filename` chặn `\0`, `/`, `\`, `:`, `..`.
  - `cargo test` tại `apps/desktop/src-tauri`:
    ```text
    running 2 tests
    test storage::tests::rejects_traversal_and_invalid_filenames ... ok
    test storage::tests::allows_valid_single_filename_and_roundtrips_in_temp_dir ... ok
    test result: ok. 2 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out
    CARGO_EXIT=0
    ```
- **Kích thước ảnh thật của Visual Assets (đo bằng `sharp` & header ICO):**
  | Tệp | Kích thước byte | Kích thước ảnh / entries | Trạng thái |
  |---|---:|---|---|
  | `apps/desktop/src-tauri/icons/Wide310x150Logo.png` | 6,512 B | **310×150** (PNG, 4ch) — đã xem trực quan, đúng tỷ lệ ngang, không kéo méo | ĐẠT |
  | `apps/desktop/src-tauri/icons/Square44x44Logo.png` | 1,659 B | **44×44** (PNG, 4ch) | ĐẠT |
  | `apps/desktop/src-tauri/icons/Square150x150Logo.png` | 5,881 B | **150×150** (PNG, 4ch) | ĐẠT |
  | `apps/desktop/src-tauri/icons/Square310x310Logo.png` | 13,634 B | **310×310** (PNG, 4ch) | ĐẠT |
  | `apps/desktop/src-tauri/icons/StoreLogo.png` | 1,900 B | **50×50** (PNG, 4ch) | ĐẠT |
  | `apps/desktop/src-tauri/icons/icon.ico` | 19,901 B | ICO 6 entries `[16x16, 24x24, 32x32, 48x48, 64x64, 256x256]` | ĐẠT |
  | `apps/desktop/src-tauri/icons/icon.png` | 23,712 B | **512×512** (PNG, 4ch) | ĐẠT |
  | `apps/web/public/favicon.ico` | 3,924 B | ICO 3 entries `[16x16, 32x32, 48x48]` | ĐẠT |
  | `apps/web/public/icon-192.png` | 8,648 B | **192×192** (PNG, 4ch) | ĐẠT |
  | `apps/web/public/icon-512.png` | 25,590 B | **512×512** (PNG, 4ch) | ĐẠT |
  | `apps/web/public/icon-maskable-512.png` | 16,676 B | **512×512** (PNG, 4ch) | ĐẠT |
  | `apps/web/public/og-image.png` | 49,481 B | **1200×630** (PNG, 4ch) | ĐẠT |
  | `apps/web/public/fonts/NotoSans-Regular.ttf` | 825,628 B | Font offline TTF | ĐẠT |
  | `apps/web/public/fonts/NotoSans-Bold.ttf` | 838,072 B | Font offline TTF | ĐẠT |
  | `apps/web/public/wasm/qpdf.wasm` | 1,334,286 B | WASM offline | ĐẠT |

### 2.2 Giao diện Claude Code × Apple Design & Font Offline (Luật 3, 11)
- **Quét CDN (`fonts.googleapis.com`, `fonts.gstatic.com`, `cdn.jsdelivr.net`, `unpkg.com`, `cdnjs.cloudflare.com`):** **0 kết quả** trên cả source (`apps/`, `packages/`) lẫn bản build `apps/web/dist/`.
- **Quét `#2563EB`:** **0 kết quả**.
- **Design tokens (`packages/ui/src/styles/tokens.css`):** Light `#faf9f6` / `#ffffff`; Dark `#141312` / `#1c1b19`; Accent Terracotta `#d97757`; Local `#15803d` / `#4ade80`; Server `#b45309` / `#fbbf24`. Hardcode hex ngoài `tokens.css` chỉ gồm `meta theme-color` / PWA manifest, SVG logo (`BrandLogoMark`), và 3 dòng `#FFFFFF` tại `BentoHome.tsx:217`, `ToolWorkspace.tsx:400,554` (`P3-01`).
- **Icons & Fonts:** 100% icon dùng `lucide-react` với `strokeWidth={1.75}`. Font dùng `@fontsource/be-vietnam-pro` (400/500/600/700 static), `@fontsource-variable/plus-jakarta-sans`, `@fontsource-variable/jetbrains-mono` + `NotoSans-*.ttf`.
- **Headers (`apps/web/public/_headers` & `apps/web/dist/_headers`):**
  ```text
  /*
    Cross-Origin-Opener-Policy: same-origin
    Cross-Origin-Embedder-Policy: require-corp
  ```
- **Playwright E2E Offline (`pnpm test:e2e`, `tests/e2e/offline.spec.ts` chặn toàn bộ request ngoài localhost):**
  ```text
  $ playwright test
  [WebServer] $ vite preview --port 4173 --strictPort --host 127.0.0.1 --port 4173
  Running 1 test using 1 worker
    ok 1 tests\e2e\offline.spec.ts:11:3 › FILEdit Phase 0 — 100% Offline E2E & Visual Verification › blocks 100% external requests, captures 4 screenshots, and runs all 3 vertical tools offline (3.4s)
    1 passed (5.7s)
  E2E_EXIT=0
  ```
  - Đã kiểm tra trực quan 4 ảnh chụp tại `docs/audit/screenshots/`:
    * `home-light.png`: nền giấy ấm `#FAF9F6`, thanh trạng thái quyền riêng tư cục bộ xanh lá, 3 tool lát cắt dọc, 6 nhóm Bento gọn gàng.
    * `home-dark.png`: nền than chì ấm `#141312`, tương phản tốt.
    * `command-palette.png`: hộp `Ctrl+K` với từ khóa `"ghep pdf"` (không dấu) trả về đúng **Ghép PDF** (`pdf.merge`).
    * `font-check.png`: `/dev/font-check` xác nhận `External font CDN stylesheets: 0 (must be 0)`, hiển thị chuẩn **`Tiếng Việt: ặ ữ ỳ ẵ Đ đ`** trên cả 6 font face cục bộ đã nạp.

### 2.3 Lõi, Bảo mật, Fixtures & Lát cắt dọc (Luật 1, 4, 5, 6)
- **`git diff <commit_moc_0>..HEAD -- tests/fixtures/`:** Không chạy được do repo có 0 commit (**P1-01**). SHA-256 của 11 tệp fixture khớp 100% với `tests/fixtures/manifest.json` qua `verifyFixtureChecksums()`, nhưng tổng số lượng chỉ có **11 tệp** so với mục tiêu ≥ 30 tệp Phase 0 (`PLAN.md` 4.3 — **P2-02**).
- **Rà soát "test kịch":** Đã đọc trực tiếp `packages/tools-pdf/src/__tests__/merge.golden.test.ts`, `rotate.golden.test.ts`, `packages/tools-security/src/__tests__/protect.golden.test.ts`, `packages/testkit/src/pdf-matchers.ts`, `pixel-matchers.ts`, `testkit.golden.test.ts`. **0 dấu hiệu "test kịch"** (không có `.skip`, không `expect(true).toBe(true)`, gọi công cụ ngoài thật: `qpdf --check`, `qpdf --show-npages`, `qpdf --json`, `qpdf --show-encryption`, `pdftotext`, `pixelmatch`). Lưu ý ngưỡng RAM lỏng tại `merge.golden.test.ts:131-132` (`P3-03`).
- **Kết quả chạy lệnh kiểm chứng:**
  - `pnpm lint`: `EXIT=0` (0 lỗi ESLint).
  - `pnpm exec turbo run typecheck --force` (bỏ cache): `Tasks: 15 successful, 15 total | Cached: 0 cached | Time: 8.618s | TYPECHECK_EXIT=0`.
  - `pnpm test`: `Test Files 5 passed (5) | Tests 22 passed (22) | EXIT=0`.
  - `pnpm test:golden`: `Test Files 4 passed (4) | Tests 17 passed (17) | EXIT=0`.
  - `pnpm coverage`: `Target tools (Appendix A): 128 | Registered plugins: 3 (2.3%) | Beta+ plugins: 3 (2.3%) | Local-First ratio (K2): 100.0% (3/3)`.
- **Kiểm chứng độc lập `security.protect` (`@neslinesli93/qpdf-wasm`) bằng `qpdf` CLI gốc:**
  - Case A (khóa toàn bộ quyền trừ accessibility):
    ```text
    NO-PW CHECK: REJECTED (exit=2, invalid password)
    R = 6
    P = -3392
    User password = AuditOpen!26
    Supplied password is user password
    extract for accessibility: allowed
    extract for any purpose: not allowed
    print low resolution: not allowed
    print high resolution: not allowed
    modify document assembly: not allowed
    modify forms: not allowed
    modify annotations: not allowed
    modify other: not allowed
    modify anything: not allowed
    stream encryption method: AESv3
    string encryption method: AESv3
    file encryption method: AESv3
    ```
  - Case B (mặc định trong `protect.ts`): `NO-PW CHECK: REJECTED (exit=2)`, `R = 6`, `P = -1084`, `print: allowed`, `modify forms: allowed`, `extract for any purpose: not allowed`, `AESv3`.
- **Kiểm chứng độc lập `validateFileInput` (magic bytes) & `SafeSentry`:**
  ```text
  ASCII .txt as application/pdf: { ok: false, detectedMime: 'text/plain', ... }
  UTF-8 VN .txt as application/pdf: { ok: false, detectedMime: 'application/octet-stream', ... }
  Binary as application/octet-stream: { ok: false, detectedMime: 'application/octet-stream', ... }
  Binary even when octet-stream accepted: { ok: false, detectedMime: 'application/octet-stream', ... }
  Scrubbed path: [REDACTED_PATH]
  Redacted event: {"message":"Open [REDACTED_PATH]"}
  ```
- **Phát hiện vi phạm kiến trúc Plugin-Only (`P1-02`):** `apps/web/src/catalog.ts` (L15–140) nhân bản thủ công manifest & Zod schema; `apps/web/src/workers/tool.worker.ts` (L36–50) hardcode `if (toolId === ...)`; `PluginRegistry`, `JobRunner`, `LicenseManager` chưa được nối vào `apps/web/src/App.tsx` (giới hạn `maxFreeBatch: 5` chưa thực thi trên UI).

### 2.4 5 File ADR, License Gate & Bundle Size (Luật 9, KPI K6)
- **5 ADR (`docs/ADR/ADR-001..005*.md`):**
  - `ADR-001-qpdf-wasm.md` (`Chấp nhận`): có số liệu đo thật (`qpdf.wasm` 1,303.0 KB raw / 439.1 KB gzip, cold init 23.31 ms, AES-256 avg 48.63 ms, RSS +4.08 MB), Apache-2.0 / ISC.
  - `ADR-002-pdf-renderer.md` (`Chấp nhận`): có số liệu đo thật (`pdfjs-dist` 725.9 KB vs `@embedpdf/pdfium` 2,097.7 KB gzip, sai số tọa độ 0.00 pt trên dấu tiếng Việt & CCCD), Apache-2.0 / MIT.
  - `ADR-003-office-docker-no-agpl.md` (`Chấp nhận`): loại bỏ hoàn toàn Ghostscript/MuPDF với hard guard ở `apps/server/workers/office/Dockerfile:46` (`RUN ! command -v gs && ! command -v mutool && ! dpkg -l | grep -iE 'ghostscript|libgs|mupdf'`), tương thích Modal & AWS Lambda Arm64; **chưa chạy `docker build` & chưa đo SSIM thật** do Docker daemon dừng.
  - `ADR-004-ffmpeg-lgpl.md` (`Thay thế`): kiểm chứng nhị phân phát hiện `@ffmpeg/core@0.12.6` chứa `--enable-gpl`, `libx264`, `libx265` dù `package.json` ghi `MIT` → cấm dùng bản prebuilt npm, chuyển sang tự build LGPL / Windows Media Foundation / Docker LGPL.
  - `ADR-005-tesseract-vietnamese.md` (`Chấp nhận`): có số liệu đo thật (`vie` 1.59 MB + `eng` 4.96 MB, cold 1,952.14 ms, RSS +131.30 MB, CER 8.57% sạch / 13.16% nghiêng 4° chưa deskew), đề xuất 300 DPI + deskew + `vie_best` ở Phase 2B.
- **License Gate:**
  - `pnpm license:check`: `Production deps scanned: 14 | PASS — Zero AGPL/Ghostscript/MuPDF/GPL runtime violations detected | LICENSE_EXIT=0` (`THIRD_PARTY_NOTICES.txt` không đổi SHA-256).
  - Quét sâu độc lập bởi Auditor: **525/525 gói transitive** trong `node_modules/.pnpm` và `apps/desktop/src-tauri/Cargo.lock`: **0 AGPL/GPL/Ghostscript/MuPDF**; chỉ có `@img/sharp-win32-x64@0.35.6` mang `Apache-2.0 AND LGPL-3.0-or-later` (hợp lệ theo Luật 9).
- **Bundle Size (`pnpm bundle:check`):**
  ```text
  assets/index-LipUZNsi.js                   raw= 344.01 KB  gzip= 100.16 KB
  registerSW.js                              raw=   0.13 KB  gzip=   0.12 KB
  -----------------------------------------------------------------
  TOTAL INITIAL JS                           raw= 344.14 KB  gzip= 100.28 KB
  PASS: Initial homepage JS gzip (100.28 KB) is within 250.00 KB limit.
  ```

---

## 3. Danh sách lỗi phát hiện (P0 / P1 / P2 / P3)

### P0 — Chặn tuyệt đối (0 lỗi)
Không có.

### P1 — Cao / Cấm qua cổng (2 lỗi)
| ID | Luật / Lớp | Vị trí | Bằng chứng | Yêu cầu khắc phục |
|---|---|---|---|---|
| **P1-01** | Luật 5, R9 / **L3** | Git repository | `git status` → `No commits yet`; `git log --oneline -n 20` → `fatal: your current branch 'main' does not have any commits yet`. Không thể chạy `git diff <commit_moc_0>..HEAD -- tests/fixtures/`. | Tạo Commit mốc 0 khóa `tests/fixtures/**` (kèm `manifest.json`) và commit mã nguồn Phase 0 riêng biệt để Auditor kiểm tra `git diff <commit_moc_0>..HEAD`. |
| **P1-02** | Luật 1 / **L6** | `apps/web/src/catalog.ts:15-140`, `apps/web/src/workers/tool.worker.ts:36-50`, `apps/web/src/App.tsx` | Nhân bản thủ công manifest & Zod schema trong `catalog.ts`; `tool.worker.ts` hardcode `if (toolId === ...)`; `PluginRegistry`, `JobRunner`, `LicenseManager` chưa được nối vào `App.tsx` khiến `maxFreeBatch: 5` chưa chặn trên UI. | Sinh catalog & worker loader trực tiếp từ manifest/registry của `packages/tools-*` (tách entry nhẹ để giữ bundle ≤ 250 KB gzip), nối `PluginRegistry`, `JobRunner` và `LicenseManager` vào `App.tsx`. |

### P2 — Trung bình / Theo dõi hồi quy (5 lỗi)
| ID | Luật / Lớp | Vị trí | Bằng chứng | Yêu cầu khắc phục |
|---|---|---|---|---|
| **P2-01** | Luật 9 / **L2** | `scripts/license-check.mjs:71-82` | Khai báo biến `pnpmDir` nhưng không duyệt đệ quy `node_modules/.pnpm` và không quét `apps/desktop/src-tauri/Cargo.lock`. | Bổ sung duyệt toàn bộ package transitive trong `.pnpm` và quét `Cargo.lock` trong `license-check.mjs`. |
| **P2-02** | PLAN 4.3 / **L3** | `tests/fixtures/` | Hiện có 11 tệp fixture; `PLAN.md` 4.3 đặt mục tiêu ≥ 30 tệp cho Phase 0 (chưa có media FFmpeg LGPL & chứng chỉ `.p12` tự ký OpenSSL). | Mở rộng `scripts/generate_fixtures.py` lên ≥ 30 tệp sạch (cập nhật `manifest.json` trong commit fixture riêng). |
| **P2-03** | CI / **L6** | `.github/workflows/ci.yml:14-28`, `scripts/check-bundle-size.mjs:10` | Job đặt tên `Lint & Typecheck (+ Rust Check)` nhưng không chạy `cargo check`/`cargo test`; thông báo lỗi `check-bundle-size.mjs:10` ghi sai filter `@filedit/web` (tên thật là `web`). | Bổ sung step `cargo test` trên runner CI (Windows hoặc cài system deps Tauri) và sửa tên filter thành `web`. |
| **P2-04** | Quản trị / **L6** | `AGENTS.md`, `AUDIT_LEADER.md`, `PROGRESS.md` | `AGENTS.md` hiện có 11 Luật cứng (chưa đồng bộ 12 Luật / mục phân tách Builder vs Auditor) và trỏ `docs/MASTER_PLAN.md` (thực tế là `PLAN.md`); tồn tại 2 file rác 0 byte `AUDIT_LEADER.md` và `PROGRESS.md` tại thư mục gốc. | Đồng bộ `AGENTS.md` với quy chế Auditor, sửa link `PLAN.md` và xóa 2 file rác 0 byte ở root. |
| **P2-05** | Test / **L1** | `packages/core/src/__tests__/security.test.ts`, `packages/core/src/__tests__/sentry.test.ts` | `security.test.ts` chưa có case `.txt` đổi đuôi thành `.pdf`; `sentry.test.ts` mới test `redactSentryEvent` & `sanitizeSensitiveText`, chưa test trực tiếp `initSafeSentry()`. | Bổ sung test hồi quy cho `.txt` giả `.pdf` (cả ASCII và UTF-8 tiếng Việt) và test `initSafeSentry()`. |

### P3 — Thấp (4 lỗi)
| ID | Luật / Lớp | Vị trí | Bằng chứng | Đề xuất cải thiện |
|---|---|---|---|---|
| **P3-01** | Luật 11 / **L5** | `packages/ui/src/components/BentoHome.tsx:217`, `ToolWorkspace.tsx:400,554` | Hardcode màu chữ `#FFFFFF` ngoài `tokens.css`. | Thêm token `--text-on-accent` vào `tokens.css` và thay thế 3 vị trí. |
| **P3-02** | i18n / **L5** | `packages/ui/src/components/BentoHome.tsx:335`, `AppShell.tsx:309` | Chuỗi tiếng Anh hardcode trong giao diện `vi` (`"Phase 0 • Active Tools"`, `"v0.1.0 • Phase 0 • Offline Ready"`). | Chuyển toàn bộ chuỗi sang `packages/i18n`. |
| **P3-03** | Test / **L3** | `packages/tools-pdf/src/__tests__/merge.golden.test.ts:131-132` | Điều kiện kiểm tra rò RAM `|| rssGrowthMB < 20` và `|| heapGrowthMB < 10` khá lỏng so với ngưỡng < 10%. | Đo bằng fixture lớn hơn hoặc siết ngưỡng sau khi warmup. |
| **P3-04** | Windows FS / **L1** | `apps/desktop/src-tauri/src/storage.rs` | `validate_safe_filename` chưa chặn tên thiết bị dành riêng NTFS (`CON`, `PRN`, `AUX`, `NUL`, `COM1–9`, `LPT1–9`) và dấu chấm/khoảng trắng cuối tên file. | Chặn thêm danh sách reserved device names & trailing dot/space. |

---

## 4. Việc chưa thể kiểm chứng (Cần chủ dự án tự kiểm trên máy thật)

1. **Docker build & SSIM của `apps/server/workers/office/Dockerfile` (ADR-003 / KPI K3):** Docker Desktop Linux daemon đang tắt (`failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified`). Cần khởi động Docker hoặc chạy trên InstaBox để xác minh `docker build`, xác nhận guard không lọt Ghostscript/MuPDF và đo dung lượng image + SSIM thật.
2. **Chạy GUI Desktop Tauri v2 khi tắt Wi-Fi vật lý & kiểm tra MSIX sandbox:** Auditor không tự build production `.msix` (Luật 8) và không có thao tác tắt Wi-Fi vật lý trên máy thật. Chủ dự án cần tự chạy `pnpm --filter @filedit/desktop tauri dev` offline để xác nhận cửa sổ, icon và `app_data_dir/temp`.
3. **Đo Lighthouse CI (KPI K7: PWA ≥ 90 / A11y ≥ 95 / Performance ≥ 85):** Chưa cài/cấu hình Lighthouse CI trong Phase 0.
4. **Cấu hình Branch Protection & GPG signed commits trên GitHub remote:** Chưa kiểm chứng được do chưa có commit/remote history.
