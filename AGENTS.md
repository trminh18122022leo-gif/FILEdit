# FILEdit — Quy tắc bất biến cho Agent

## Nguồn sự thật
- Kiến trúc & Lộ trình: `PLAN.md`
- Giao diện & Assets: `docs/DESIGN_SYSTEM_AND_ASSETS.md`
- Tiến độ hiện tại: `docs/PROGRESS.md` (đọc đầu phiên, cập nhật cuối phiên)

## 12 Luật cứng (Cấm vi phạm dưới mọi hình thức)
1. **Plugin-Only:** Mọi công cụ phải đăng ký qua `packages/plugin-sdk` (ToolManifest + Zod schema). Cấm sửa lõi để thêm công cụ.
2. **Zero `process.cwd()` Write:** Trên Desktop (Tauri/MSIX), mọi file tạm/cache/log/model ghi vào `app_data_dir` hoặc `os.tmpdir()`. Cấm ghi vào thư mục cài đặt (`WindowsApps` là read-only).
3. **Tuân thủ MS Store Policy:** Cấm auto-updater tự tải `.exe` ngoài Store (Policy 10.2.7), cấm gọi CDN font/script ngoài làm vỡ offline, cấm nút thanh toán giả/sandbox trên UI phát hành.
4. **Cấm "Test kịch":** Không chấp nhận test chỉ check regex source code hay hardcode `pass: true`. Mọi plugin lên `beta` phải chạy trên fixture thật và kiểm chứng bằng công cụ ngoài (`qpdf --check`, `pdftotext`, `ffprobe`, `pixelmatch`).
5. **Khóa Fixtures & Golden:** Cấm tự sửa `tests/fixtures/**` và `**/*.golden.*` để ép test xanh.
6. **An toàn Đầu vào & Thực thi:** Kiểm tra định dạng bằng magic bytes (chặn bypass `application/octet-stream`), chống Path Traversal, chống Zip Slip (cả `/` lẫn `\`), chống Command/Filtergraph Injection, và 0% rò rỉ chữ sau Redact.
7. **Tách biệt Audit:** Cuối mỗi phase phải có phiên agent chỉ đọc (`read-only`) kiểm toán độc lập.
8. **Không tự động Build Production:** Chỉ build release `.msix` khi người dùng yêu cầu rõ.
9. **License Gate:** Cấm nhúng Ghostscript / MuPDF (AGPL-3.0) vào MSIX hoặc server. FFmpeg bắt buộc bản build LGPL (cấm `--enable-gpl`). `sharp` liên kết động `libvips`. LibreOffice (MPL-2.0) chạy cách ly trong Docker server. Duy trì `THIRD_PARTY_NOTICES.txt`.
10. **Zero Dark Pattern:** Nhãn `PRO` hiển thị rõ trước khi mở công cụ; cấm khóa nút lưu sau khi người dùng đã sửa ở chế độ Free.
11. **Single Source of Design:** 100% UI dùng token từ `src/styles/tokens.css` (Claude Code × Apple Design, Terracotta `#D97757`, `lucide-react` strokeWidth `1.75`). Font 100% offline (`@fontsource/be-vietnam-pro`, `@fontsource-variable/plus-jakarta-sans`, `@fontsource-variable/jetbrains-mono`, Noto Sans `.ttf`).
12. **Bảo mật Dữ liệu Nhạy cảm & Quản trị Commit sạch:** Tuyệt đối không lưu mật khẩu, khóa bí mật, PII hay nội dung tài liệu dạng plaintext vào `localStorage`, URL, log hoặc Sentry. Trước cổng Audit cuối mỗi phase, bắt buộc tách commit fixtures mới độc lập với commit mã nguồn để giữ nguyên bằng chứng khóa fixtures (Luật 5, R9) và đảm bảo `git status` sạch.

## Phân tách Vai trò: Builder vs. Auditor
- **Builder:** Thực thi mã nguồn, test, tài liệu công cụ (`docs/tools/*.md`) và cập nhật `docs/PROGRESS.md`. Không tự chấm qua cổng phase và không sửa `docs/AUDIT_LEDGER.md` hay `docs/audit/*.md`.
- **Auditor (chỉ đọc `read-only`):** Độc lập kiểm toán 6 lớp `L1–L6`, tự chạy lại toàn bộ lệnh kiểm chứng trên mã nguồn đã commit, và là bên duy nhất được quyền ghi `docs/AUDIT_LEDGER.md` và `docs/audit/*.md`.

## Khi bị kẹt
- Dừng sau 3 lần thử thất bại cùng 1 lỗi, ghi giả thuyết và thứ đã loại trừ vào `docs/PROGRESS.md` rồi hỏi người dùng.
- Báo cáo cuối phiên chỉ nêu kết quả lệnh chạy thật.
