# FILEdit — Quy tắc Bất biến & Harness Điều khiển Agent

## 1. Nguồn sự thật (Đọc ở đầu mọi phiên)
- Kiến trúc, Hạ tầng & Lộ trình: `PLAN.md`
- Giao diện & Full Assets: `docs/DESIGN_SYSTEM_AND_ASSETS.md`
- Sổ tiến độ thực thi (Builder cập nhật): `docs/PROGRESS.md`
- Sổ cái Kiểm toán toàn dự án (Auditor cập nhật): `docs/AUDIT_LEDGER.md`

---

## 2. Phân tách Vai trò & Quyền ghi (Bắt buộc)

| Vai trò | Phạm vi chat | Được phép ghi | Cấm tuyệt đối |
| :--- | :--- | :--- | :--- |
| **Builder** | 1 chat cho mỗi Phase (Phase 0 → Phase 5) | Source code, unit/e2e test mới, `docs/ADR/`, `docs/tools/`, `docs/PROGRESS.md`, `THIRD_PARTY_NOTICES.txt` | **Cấm sửa** `tests/fixtures/**` (file đã khóa), `**/*.golden.*`, `docs/audit/**`, `docs/AUDIT_LEDGER.md` |
| **Auditor** | 1 chat duy nhất xuyên suốt toàn dự án | **CHỈ** `docs/audit/*.md` và `docs/AUDIT_LEDGER.md` | **Cấm sửa** mọi file code, config, package.json, test, fixture, golden |

---

## 3. 12 Luật cứng (Vi phạm = Lỗi P0/P1 ngay lập tức)

1. **Luật 1 — Plugin-Only:** Mọi công cụ phải đăng ký qua `packages/plugin-sdk` (`ToolManifest` + Zod schema). Tuyệt đối không sửa lõi (`packages/core`) để thêm công cụ.
2. **Luật 2 — Zero `process.cwd()` Write:** Trên Desktop (Tauri v2 / MSIX), mọi file tạm, cache, log, model AI phải ghi vào `app_data_dir` hoặc `os.tmpdir()`. Cấm ghi vào thư mục cài đặt (`WindowsApps` là read-only).
3. **Luật 3 — Tuân thủ MS Store Policy:** Cấm auto-updater tự tải `.exe` ngoài Store (Policy 10.2.7), cấm nhúng Google Fonts CDN / script CDN ngoài làm vỡ chế độ offline, cấm để nút thanh toán giả/sandbox trên UI phát hành.
4. **Luật 4 — Cấm "Test kịch":** Không chấp nhận test chỉ kiểm tra regex trên source code hoặc hardcode `pass: true`. Mọi plugin muốn lên `beta` phải chạy thật trên fixture thật và kiểm chứng bằng công cụ ngoài (`qpdf --check`, `pdftotext`, `ffprobe`, `pixelmatch`, `veraPDF`).
5. **Luật 5 — Khóa Fixtures & Golden:** Agent Builder cấm sửa nội dung `tests/fixtures/**` hoặc `**/*.golden.*` để ép test chuyển xanh. Chỉ được phép *thêm mới* fixture kèm ghi rõ nguồn gốc/giấy phép trong `tests/fixtures/manifest.json`.
6. **Luật 6 — An toàn Đầu vào & Thực thi:** Kiểm tra định dạng bằng magic bytes (chặn bypass qua `application/octet-stream`), chống Path Traversal, chống Zip Slip (cả `/` lẫn `\`), chống Command/Filtergraph Injection khi gọi CLI, chống SSRF (chặn IP nội bộ), 0% rò rỉ văn bản sau Redact, và 0% rò rỉ đường dẫn/tên tệp trong Sentry hoặc `console.log`.
7. **Luật 7 — Tách biệt Vai trò Audit:** Mọi cổng Phase chỉ được chấm `QUA CỔNG` bởi Chat Auditor độc lập. Builder không tự chấm điểm đạt cổng.
8. **Luật 8 — Không tự động Build Production:** Chỉ chạy lệnh build phát hành `.msix` release khi người dùng ra lệnh trực tiếp.
9. **Luật 9 — License Gate:** Cấm tuyệt đối nhúng `Ghostscript` hoặc `MuPDF` (AGPL-3.0) vào MSIX hoặc server sản phẩm. `FFmpeg` bắt buộc bản build **LGPL** (cấm `--enable-gpl`). `sharp` liên kết động `libvips`. `LibreOffice` (MPL-2.0) chỉ chạy cách ly trong Docker server. `Poppler` (GPL) chỉ dùng cho CI/Test hoặc server Docker, không nhúng vào MSIX. Luôn cập nhật `THIRD_PARTY_NOTICES.txt`.
10. **Luật 10 — Zero Dark Pattern:** Hệ thống 2 gói Free / Pro (3 chu kỳ: 1 Tháng `$4.99`/49k, 3 Tháng `$12.99`/129k, 1 Năm `$35.99`/349k) phải gắn nhãn `PRO` rõ ràng *trước* khi người dùng mở công cụ. Cấm chặn lưu tệp sau khi người dùng đã chỉnh sửa xong ở chế độ Free.
11. **Luật 11 — Single Source of Design:** 100% giao diện tuân thủ `docs/DESIGN_SYSTEM_AND_ASSETS.md` và `src/styles/tokens.css` (Claude Code × Apple Design, Light `#FAF9F6` / Dark `#141312`, Terracotta `#D97757`, `lucide-react` `strokeWidth={1.75}`). Font 100% offline (`@fontsource/be-vietnam-pro` static, `@fontsource-variable/plus-jakarta-sans`, `@fontsource-variable/jetbrains-mono`, `NotoSans-Regular.ttf`).
12. **Luật 12 — Giao thức Chốt chặng & Kiểm toán Tươi (Anti-Drift):**
    - **Với Builder:** Trong 1 chat Phase, chỉ thực hiện đúng 1 Milestone mỗi lượt. Xong Milestone phải chạy lệnh kiểm chứng thật, cập nhật `docs/PROGRESS.md`, tóm tắt ngắn gọn rồi **DỪNG** chờ người dùng commit và ra lệnh làm Milestone tiếp theo.
    - **Với Auditor (Chat chung xuyên suốt dự án):** Không bao giờ tin trí nhớ lượt trước về nội dung file. Mỗi lần kiểm toán bắt buộc chạy `git diff <last_audited_sha>..HEAD`, đọc file mới trực tiếp từ ổ cứng, chạy lại toàn bộ lệnh test thật, rà lại các lỗi P1/P2 cũ trong `docs/AUDIT_LEDGER.md` để chống hồi quy, rồi mới ghi báo cáo.

---

## 4. Quy tắc Khi Bị Kẹt
- Nếu gặp cùng 1 lỗi quá **3 lần thử** không giải quyết được: dừng ngay, ghi rõ nguyên nhân dự đoán và các phương án đã loại trừ vào `docs/PROGRESS.md`, rồi hỏi người dùng.
- Nếu phát hiện mâu thuẫn giữa yêu cầu mới và `PLAN.md` / 12 Luật cứng: báo mâu thuẫn trước khi viết code.