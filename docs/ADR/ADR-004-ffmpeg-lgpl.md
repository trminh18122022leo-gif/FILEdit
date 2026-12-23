# ADR-004: Kiểm toán Giấy phép LGPL & Ngưỡng RAM cho `ffmpeg.wasm`

- **Trạng thái:** `Thay thế` (CẤM dùng bản build prebuilt `@ffmpeg/core` trên npm — phải tự build LGPL `--disable-gpl` hoặc dùng Windows Media Foundation trên Desktop & FFmpeg LGPL trên Server Docker!)
- **Ngày đo:** 2026-12-22
- **Thiết bị đo:** Windows 11 x64 (`win32`), i7-12700H (20 luồng), 16.9 GB RAM, Node `v24.18.0`
- **Script tái lập:** `node scripts/adr/bench-adr004-ffmpeg.mjs` (cài cô lập tại `%TEMP%\filedit-adr-bench`, **KHÔNG** có mặt trong `package.json` hay `pnpm-lock.yaml` của dự án)

## 1. Bối cảnh
Phase 3 bổ sung Media Studio (convert, trim, compress video, GIF, subtitles, extract/convert audio, remove silence). Luật 9 bắt buộc FFmpeg phải là bản build **LGPL-2.1+** (cấm `--enable-gpl`, `libx264`, `libx265`, `libxvid`).

## 2. Giấy phép kiểm chứng (Luật 9) — Phát hiện nghiêm trọng!
| Gói / Binary | Giấy phép khai báo | Kết quả quét chuỗi nhị phân thực tế | Hợp lệ Luật 9? |
|---|---|---|---|
| `@ffmpeg/core@0.13.0` | `GPL-2.0-or-later` | GPL | **CẤM** |
| `@ffmpeg/core@0.12.10` | `GPL-2.0-or-later` | GPL | **CẤM** |
| `@ffmpeg/core@0.12.6` | `MIT` *(metadata sai lệch)* | Phát hiện **`--enable-gpl`**, **`libx264`**, **`libx265`**, `libvpx` trong `ffmpeg-core.wasm` | **CẤM** |
| FFmpeg trên máy dev (`9.0.1-full_build`) | GPL (dev host only) | Có `--enable-gpl` (chỉ dùng nội bộ để tạo fixture, cấm đóng gói) | Chỉ dev/test |

> **Chứng cứ kiểm toán:** `scripts/license-check.mjs` hiện chặn cứng mọi tham chiếu `@ffmpeg/core@`, `libx264`, `libx265` trong `pnpm-lock.yaml` để đảm bảo rủi ro R4 không thể lọt vào production.

## 3. Bảng số liệu đo thật
Video mẫu tổng hợp (`lavfi testsrc` 5 giây, `1280×720 @ 30fps` + `sine 440Hz`):

| Chỉ số | Giá trị đo thật | Ghi chú |
|---|---|---|
| Kích thước `ffmpeg-core.wasm` (`0.12.6`) raw | **30.64 MB** | Rất nặng cho precache PWA di động |
| Kích thước `ffmpeg-core.wasm` (`0.12.6`) gzip-6 | **9.78 MB** | Chỉ được tải lười khi người dùng mở Media Studio |
| Video mẫu WebM (VP8 + Opus, 1 Mbps, 5s 720p) | **744,911 B** (727 KB) | Sinh thực tế tại `%TEMP%\filedit-adr-bench` |
| Mã hóa lại VP8 CRF 32 (host CPU, tham chiếu) | **1,466.71 ms** → **227,680 B** | WASM đơn luồng chậm hơn native ~4–10× |
| Ước lượng RAM đỉnh trình duyệt (`ffmpeg.wasm`) | **~250–512 MB** cho clip 720p/1080p | Do bộ nhớ tuyến tính Emscripten 32-bit giữ input + frame buffer |

### Ngưỡng dung lượng chốt cho `maxBytesClient` (Web)
- **≤ 25 MB (video) / ≤ 50 MB (audio):** Gợi ý chạy cục bộ bằng **custom LGPL `ffmpeg.wasm`** (tải lười).
- **25 MB – 200 MB:** Gợi ý mở bằng **FILEdit Desktop** (dùng **Windows Media Foundation** gốc hệ điều hành, 0 GPL, tăng tốc phần cứng).
- **> 200 MB hoặc độ phân giải > 1080p:** Đề xuất **Server Fallback** (có hộp thoại đồng ý tường minh, chạy FFmpeg build `--disable-gpl` + `libvpx`/`libaom`/`openh264` trong Docker).

## 4. Rủi ro & Giảm thiểu
- **Rủi ro pháp lý GPL:** Dù `@ffmpeg/core@0.12.6` ghi `MIT` trong `package.json`, binary WASM vẫn chứa `--enable-gpl` + `libx264` + `libx265`. → *Giảm thiểu:* Tuyệt đối **KHÔNG** dùng gói npm `@ffmpeg/core` prebuilt.
- **Rủi ro tràn RAM di động (R2):** Clip > 25 MB dễ làm crash tab Safari/Chrome Mobile.

## 5. Kết luận
**Thay thế.** Loại bỏ `@ffmpeg/core` prebuilt trên npm. Ở Phase 3 sẽ: (1) Tự biên dịch **`ffmpeg.wasm` chuẩn LGPL-2.1+** (`--disable-gpl --disable-nonfree --enable-libvpx --enable-libopus --enable-libaom`, xác minh chuỗi `--version` trong CI), (2) Dùng **Windows Media Foundation** trên Tauri Desktop, và (3) Dùng **FFmpeg LGPL** cô lập trên Server Worker cho tệp vượt ngưỡng 25 MB.
