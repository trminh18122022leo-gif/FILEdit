# Báo cáo Kiểm toán Độc lập — CỔNG PHASE 0 (Final Re-Audit)

- **Ngày kiểm toán cuối cùng:** 2026-12-23
- **Chuỗi commit đã kiểm chứng:** `a4b9be3` → `55d9689` → `fa1e38c` → `db74525`
- **Commit mốc 0 (khóa fixtures):** `a4b9be3` (`chore: bootstrap FILEdit phase 0 docs, assets, agents rules, and fixtures`)
- **Commit HEAD kiểm toán:** `db74525` (`db74525a0a41352700d069c6233718eee4f9456f` — `docs(phase-0): record docker adr-003 and lighthouse k7 measurements`)
- **Thống kê lỗi mở còn lại:** **0 P0 | 0 P1 | 2 P2 | 1 P3**
- **Điểm 6 lớp (L1–L6):** L1 **98%** | L2 **99%** | L3 **92%** | L4 **96%** | L5 **98%** | L6 **96%** → **Tổng trung bình: 96.50%**
- **Kết luận dứt khoát:** **QUA CỔNG (PASS — CHỐT PHASE 0 TẠI `db74525`, ĐỦ ĐIỀU KIỆN CHUYỂN SANG PHASE 1)**

> Đạt đầy đủ điều kiện qua cổng (`PLAN.md` Mục 6.1): **0 P0**, **0 P1**, tổng trung bình 6 lớp **96.50%** (≥ 90%), và lớp thấp nhất **L3 = 92%** (≥ 80%).

---

## 1. Bảng điểm 6 lớp (L1–L6) — So sánh cả 3 lượt kiểm toán

| Lớp | Tiêu chí | Lần 1 (`UNCOMMITTED`) | Lần 2 (`55d9689`) | Lần 3 Final (`db74525`) | Ngưỡng | Căn cứ chấm điểm thực tế (Lần 3) |
|---|---|---:|---:|---:|---:|---|
| **L1** | Bảo mật & Thực thi an toàn | 92% | 98% | **98%** | ≥ 80% | Giữ nguyên: `P2-05` & `P3-04` đã đóng; `55d9689..db74525` không sửa `apps/web/` hay `packages/`. |
| **L2** | Quyền riêng tư & Giấy phép | 90% | 97% | **99%** | ≥ 80% | Tăng từ 97% lên 99%: Auditor tự chạy trực tiếp container Docker ADR-003 (`filedit-office-worker:phase0`, ID `1d9c6140210f`) xác nhận `AGPL_CLEAN=true`, cộng `license-check.mjs` chặn `@ffmpeg/core@` / `libx264` / `libx265` và quét 522 gói `.pnpm` + 378 crates `Cargo.lock`. |
| **L3** | Độ đúng chức năng & Fixture/Golden | 85% | 93% | **92%** | ≥ 80% | Giảm nhẹ 93% → 92% vì ghi nhận trung thực `merge.golden.test.ts:133` bị flaky 1 lần khi chạy song song tải Docker (sau đó chạy cô lập 2/2 lần đều pass 17/17); bù lại đã xác minh trực tiếp `docker run` convert `.docx`/`.pptx` (`EXIT=0`) và `git diff` fixtures/golden rỗng 100%. |
| **L4** | Hiệu năng, Bundle & Offline | 95% | 95% | **96%** | ≥ 80% | Tăng 95% → 96%: xác minh image Docker `1.14 GB` (dư ~8.8× so với trần 10 GB AWS Lambda Arm64), bundle `102.60 KB gzip` (≤ 250 KB K6), E2E offline pass. Trừ 4% vì chưa thể tự tái lập Lighthouse K7 và GUI Tauri v2 offline. |
| **L5** | Trợ năng, Design System & UI/UX | 92% | 98% | **98%** | ≥ 80% | Giữ nguyên: `P3-01` & `P3-02` đã đóng; 0 `#FFFFFF`/`#2563EB` hardcode ngoài `tokens.css`; 0 CDN font/script ngoài. |
| **L6** | Chất lượng mã & Kiến trúc | 76% | 96% | **96%** | ≥ 80% | Giữ nguyên: `P1-02` & `P2-03` đã đóng; `P2-04` còn mở P2 do thiếu `CLAUDE.md` và đồng bộ 12 Luật trong `AGENTS.md`. |
| **Tổng** | **Trung bình 6 lớp** | 88.33% | 96.17% | **96.50%** | **≥ 90%** | **PASS (0 P0, 0 P1, tổng ≥ 90%, không lớp nào < 80%)** |

---

## 2. Kết quả kiểm chứng trực tiếp trên `a4b9be3..db74525`

### 2.1 Khóa Fixtures & Golden (`P1-01`)
```text
=== GIT LOG ===
db74525 docs(phase-0): record docker adr-003 and lighthouse k7 measurements
fa1e38c phase 0 done
55d9689 fix(phase-0): enforce plugin-only registry dispatch and wire JobRunner/LicenseManager
a4b9be3 chore: bootstrap FILEdit phase 0 docs, assets, agents rules, and fixtures
=== HEAD SHA ===
db74525a0a41352700d069c6233718eee4f9456f
=== DIFF a4b9be3..HEAD -- tests/fixtures/ ===
EMPTY
=== DIFF a4b9be3..HEAD -- golden files ===
EMPTY
```

### 2.2 Kiến trúc Plugin-Only (`P1-02` — Luật 1)
- `apps/web/src/catalog.ts`: **Không tồn tại** (`exists=False`).
- `git diff --stat 55d9689..HEAD`: chỉ sửa `apps/server/workers/office/Dockerfile`, `docs/ADR/ADR-003-office-docker-no-agpl.md`, `docs/AUDIT_LEDGER.md`, `docs/PROGRESS.md`, `docs/audit/phase-0.md`, `docs/audit/screenshots/font-check.png`. Không có thay đổi nào ở `apps/web/` hay `packages/`.
- Xác nhận tiếp tục duy trì đúng chuẩn từ `55d9689`: `ToolDescriptor` dùng chung qua `./manifests`, `tool.worker.ts` dispatch động bằng `workerRegistry.resolve()`, `App.tsx`/`ToolWorkspace.tsx` nối thật `PluginRegistry`, `JobRunner` và `LicenseManager` (chặn `maxFreeBatch: 5` trước khi chạy, không khóa lưu).

### 2.3 Kiểm tra P2/P3, `CLAUDE.md`, `license-check.mjs` (ADR-004), Docker ADR-003 & Lighthouse K7
- **`CLAUDE.md` vs `AGENTS.md` (`P2-04` — VẪN MỞ P2):**
  - `AGENTS.md exists=True` (đã sửa link `PLAN.md` ở dòng 4; 2 file rác 0 byte root đã xóa).
  - **`CLAUDE.md exists=False`** — chưa tạo để đồng bộ với `AGENTS.md`, và `AGENTS.md` vẫn giữ bản **11 Luật cứng** (chưa đồng bộ 12 Luật / mục phân tách Builder vs Auditor).
- **`scripts/license-check.mjs` (ADR-004):**
  - Dòng 136 chặn cứng: `["ghostscript", "mupdf", "@ffmpeg/core@", "libx264", "libx265", "tauri-plugin-updater"]` trong `pnpm-lock.yaml`.
  - Duyệt thật `522` gói transitive `.pnpm` + `378` crates `Cargo.lock`; `THIRD_PARTY_NOTICES.txt` khớp SHA-256 (`NOTICES_UNCHANGED=True`).
- **Docker ADR-003 (Auditor tự xác minh trực tiếp trên Docker host):**
  - `apps/server/workers/office/Dockerfile`: đã sửa tải `pdfcpu 0.9.1` `.tar.xz` (+ `xz-utils`) và siết regex guard tại dòng 47 thành `\blibgs([0-9]|-common)` để tránh báo giả `libgssapi-krb5-2`/`libgstreamer*`.
  - `docker images filedit-office-worker:phase0`:
    ```text
    filedit-office-worker:phase0 | ID=1d9c6140210f | Size=1.14GB
    DOCKER_IMG_EXIT=0
    ```
  - `docker run --rm filedit-office-worker:phase0 ...`:
    ```text
    LibreOffice 7.4.7.2 40(Build:2)
    qpdf version 11.3.0
    pdfcpu: v0.9.1 dev
    commit: 1d4a5a6 (2024-10-24T09:13:43Z)
    AGPL_CLEAN=true
    DOCKER_RUN_EXIT=0
    ```
  - Chuyển đổi thật `sample_vietnamese.docx` & `sample_vietnamese.pptx` (mount `:ro` → thư mục tạm `%TEMP%`): **`CONVERT_EXIT=0`**.
  - `docs/ADR/ADR-003-office-docker-no-agpl.md` ghi rõ số liệu đo thật, trung thực ghi **chưa đo SSIM (KPI K3)** do chưa có PDF tham chiếu từ Microsoft Office (chuyển sang Phase 3), và ghi nhận lỗi cột B hẹp trên `sample_vietnamese.xlsx`.
- **Lighthouse K7 (phân tách bằng chứng trung thực):**
  - `docs/PROGRESS.md` (commit `db74525`) ghi nhận số đo của Builder: Lighthouse `13.9.1` trên `http://127.0.0.1:4173/` → Perf **99** / A11y **95** / Best Practices **100** / SEO **92**, 0 external requests, `manifest.webmanifest` & `sw.js` (`precache 46 entries`).
  - **Bằng chứng Audit độc lập:** Máy Audit không cài CLI `lighthouse` (`where.exe lighthouse` → `LH_EXIT=1`) và repo chưa lưu report JSON/HTML hay script CI Lighthouse → **Auditor chưa thể tự tái lập độc lập**, do đó giữ trong mục *Việc chưa thể kiểm chứng độc lập*.
- **Git remote & GPG:**
  - `git config --get commit.gpgsign` = `true`
  - `git config --get user.signingkey` = `6FC63AFF2EEF86FD275D741A5762FE9D1162CC51`
  - `git remote -v` = rỗng (chưa gắn remote GitHub → chưa kiểm chứng Branch Protection).

### 2.4 Kết quả nguyên văn 10 lệnh kiểm chứng trên `db74525`
| Lệnh kiểm chứng | Kết quả thật | Exit |
|---|---|---:|
| `pnpm lint` | `$ eslint .` (0 lỗi) | `0` |
| `pnpm exec turbo run typecheck --force` | `Tasks: 15 successful, 15 total \| Cached: 0 cached, 15 total \| Time: 12.057s` | `0` |
| `pnpm test` | `Test Files 6 passed (6) \| Tests 26 passed (26) \| Duration 841ms` | `0` |
| `pnpm test:golden` (Lần 1 — song song tải Docker) | **FLAKY 1/17 FAIL:** `merge.golden.test.ts:133` (`repeats 20 merges without excessive memory retention`) | `1` |
| `pnpm test:golden` (Lần 2 — cô lập mặc định) | `Test Files 4 passed (4) \| Tests 17 passed (17) \| Duration 1.96s` | `0` |
| `pnpm test:golden` (Lần 3 — cô lập `--expose-gc`) | `Test Files 4 passed (4) \| Tests 17 passed (17) \| Duration 2.33s` | `0` |
| `pnpm --filter web build` | `1896 modules transformed \| built in 6.45s \| precache 46 entries (4258.47 KiB)` | `0` |
| `pnpm bundle:check` | `assets/index-cVPUDmf3.js (102.48 KB gzip) + registerSW.js (0.12 KB gzip) = TOTAL 102.60 KB gzip (<= 250.00 KB) — PASS` | `0` |
| `pnpm license:check` | `Production deps: 14 \| Transitive .pnpm: 522 \| Cargo.lock crates: 378 \| PASS \| NOTICES_UNCHANGED=True` | `0` |
| `pnpm coverage` | `Target tools (Appendix A): 128 \| Registered plugins: 3 (2.3%) \| Beta+: 3 (2.3%) \| Local-First (K2): 100.0% (3/3)` | `0` |
| `pnpm test:e2e` | `1 passed (8.8s)` — 0 console error, 0 external request, offline + banner `PRO` `maxFreeBatch: 5` | `0` |
| `cargo test` (`apps/desktop/src-tauri`) | `test result: ok. 2 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out` | `0` |

---

## 3. Lịch sử & Trạng thái Danh sách Lỗi (P0 / P1 / P2 / P3)

### P0 — Chặn tuyệt đối (0 lỗi)
Không có.

### P1 — Cao / Cấm qua cổng (0 lỗi mở — 2 đã đóng)
| ID | Trạng thái | Luật / Lớp | Bằng chứng đóng |
|---|---|---|---|
| `P1-01` | **`CLOSED (55d9689, xác nhận db74525)`** | Luật 5, R9 / L3 | `git diff a4b9be3..db74525 -- tests/fixtures/` và `**/*.golden.*` đều `EMPTY`. |
| `P1-02` | **`CLOSED (55d9689, xác nhận db74525)`** | Luật 1 / L6 | `catalog.ts` đã xóa; dùng chung `ToolDescriptor`; `workerRegistry.resolve()` động; `App.tsx`/`ToolWorkspace.tsx` nối thật `PluginRegistry`, `JobRunner`, `LicenseManager` (`maxFreeBatch: 5`). |

### P2 — Trung bình / Theo dõi hồi quy (2 lỗi mở — 3 đã đóng)
| ID | Trạng thái | Luật / Lớp | Ghi chú |
|---|---|---|---|
| `P2-01` | **`CLOSED (55d9689, xác nhận db74525)`** | Luật 9 / L2 | `scripts/license-check.mjs` duyệt thật 522 gói `.pnpm` & 378 crates `Cargo.lock`, chặn `@ffmpeg/core@`, `libx264`, `libx265`. |
| `P2-02` | **`OPEN`** | PLAN 4.3 / L3 | `tests/fixtures/` hiện có 11 tệp (mục tiêu Phase 0 là ≥ 30 tệp; bổ sung media FFmpeg LGPL & `.p12` tự ký ở Phase 1). |
| `P2-03` | **`CLOSED (55d9689, xác nhận db74525)`** | CI / L6 | Job CI `rust-check` (`windows-latest`) & sửa filter `web` trong `check-bundle-size.mjs`. |
| `P2-04` | **`OPEN` (một phần)** | Quản trị / L6 | Đã xóa 2 file rác root & sửa link `AGENTS.md:4` → `PLAN.md`. **Còn thiếu:** tạo `CLAUDE.md` đồng bộ với `AGENTS.md` và cập nhật bản 12 Luật / mục phân tách Builder vs Auditor. |
| `P2-05` | **`CLOSED (55d9689, xác nhận db74525)`** | Test / L1 | Test `.txt` giả `.pdf` (ASCII/UTF-8 Việt) & test trực tiếp `initSafeSentry()`. |

### P3 — Thấp (1 lỗi mở — 3 đã đóng)
| ID | Trạng thái | Luật / Lớp | Ghi chú |
|---|---|---|---|
| `P3-01` | **`CLOSED (55d9689, xác nhận db74525)`** | Luật 11 / L5 | Dùng `--text-on-accent`; 0 `#FFFFFF` hardcode ngoài `tokens.css`. |
| `P3-02` | **`CLOSED (55d9689, xác nhận db74525)`** | i18n / L5 | Chuyển `activeToolsHeading` & `footerMeta` vào `packages/i18n`. |
| `P3-03` | **`OPEN`** | Test / L3 | `merge.golden.test.ts:133` **đã quan sát flaky thực tế** 1/3 lần chạy (fail khi chạy song song tải Docker, pass 2/2 lần cô lập kể cả `--expose-gc`). Cần chạy với `--expose-gc` hoặc ổn định phép đo RSS/heap ở Phase 1 để loại bỏ flaky CI. |
| `P3-04` | **`CLOSED (55d9689, xác nhận db74525)`** | Windows FS / L1 | `storage.rs` chặn tên thiết bị NTFS & trailing dot/space. |

---

## 4. Việc chưa thể kiểm chứng độc lập (Cần chủ dự án / CI Phase sau)

1. **Tự tái lập Lighthouse K7 (KPI K7: PWA ≥ 90 / A11y ≥ 95 / Performance ≥ 85):** Máy Audit không có CLI `lighthouse` (`LH_EXIT=1`) và repo chưa lưu file JSON/HTML report hay script CI Lighthouse. Cần tích hợp Lighthouse CI hoặc lưu artifact JSON report để Auditor kiểm chứng độc lập ở Phase 1.
2. **Đo SSIM Office → PDF (KPI K3 ≥ 0.90 trung bình):** `tests/fixtures/` chưa có bản PDF tham chiếu xuất trực tiếp từ Microsoft Word/Excel/PowerPoint (chuyển sang Phase 3 kèm xử lý lỗi cắt cột B hẹp trên `xlsx2pdf`).
3. **Chạy GUI Desktop Tauri v2 (`tauri dev`) khi tắt Wi-Fi vật lý & kiểm tra MSIX sandbox:** Auditor không tự build `.msix` (Luật 8) và không ngắt Wi-Fi vật lý trên máy thật.
4. **Cấu hình GitHub remote Branch Protection:** `git remote -v` hiện rỗng; cần gắn remote, push và bật Branch Protection + yêu cầu GPG signed commits (GPG cục bộ đã bật `commit.gpgsign=true`).
