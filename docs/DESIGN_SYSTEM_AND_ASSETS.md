# FILEdit — Design System & Assets (Claude Code × Apple Design)

> Nguồn sự thật duy nhất cho giao diện (`packages/ui/src/styles/tokens.css`, `apps/web/src/styles/tokens.css`) và bộ Visual Assets PWA/MSIX.

## 1. Triết lý & Ngôn ngữ thị giác
- **Tối giản có chiều sâu (Claude Code × Apple Design):** Giấy ấm ở chế độ Sáng, than chì ấm ở chế độ Tối, một điểm nhấn Terracotta duy nhất, không neon, không gradient sặc sỡ.
- **3 tầng chiều sâu:** Canvas → Surface (viền 1px mảnh) → Elevated (kính mờ `backdrop-filter: blur(16px)` + inner highlight).
- **Chuyển động:** `cubic-bezier(0.22, 1, 0.36, 1)` mượt mà, tôn trọng `prefers-reduced-motion`.
- **Biểu tượng:** 100% `lucide-react` với `strokeWidth={1.75}`.
- **Zero Dark Pattern (Luật 10):** Huy hiệu `PRO` hiển thị rõ từ trước khi mở công cụ. Không khóa nút lưu sau khi người dùng đã chỉnh sửa ở chế độ Free.

## 2. Bảng màu Token (`tokens.css`)
| Token | Light Mode (Giấy ấm) | Dark Mode (Than chì ấm) | Mục đích |
|---|---|---|---|
| `--bg-canvas` | `#FAF9F6` | `#141312` | Nền trang chính |
| `--bg-surface` | `#FFFFFF` | `#1C1B19` | Thẻ Bento, panel, input |
| `--bg-elevated` | `rgba(255,255,255,0.78)` | `rgba(28,27,25,0.78)` | Topbar, Command Palette, Progress Pill |
| `--text-primary` | `#1C1917` | `#F5F3EE` | Văn bản chính |
| `--text-secondary` | `#57534E` | `#B8B2A6` | Mô tả phụ |
| `--border-subtle` | `rgba(28,25,23,0.10)` | `rgba(245,243,238,0.10)` | Viền mảnh 1px |
| `--accent` | `#D97757` | `#D97757` | Terracotta duy nhất |
| `--accent-hover` | `#C85D3B` | `#EB8A68` | Hover/Active |
| `--status-local` | `#15803D` | `#4ADE80` | Xử lý 100% cục bộ |
| `--status-server` | `#B45309` | `#FBBF24` | Server fallback (cần đồng ý) |

## 3. Bộ Font 100% Offline (OFL-1.1 — Luật 3 & 11)
- **UI chính tiếng Việt:** `@fontsource/be-vietnam-pro` (static weights: `400`, `500`, `600`, `700`).
- **Tiêu đề / số liệu:** `@fontsource-variable/plus-jakarta-sans`.
- **Đường dẫn / log / hash:** `@fontsource-variable/jetbrains-mono`.
- **Nhúng vào PDF (`pdf-lib`):** `apps/web/public/fonts/NotoSans-Regular.ttf` và `NotoSans-Bold.ttf`.
- **Bài kiểm thử bắt buộc (`/dev/font-check`):** `"Tiếng Việt: ặ ữ ỳ ẵ Đ đ"`.

## 4. Danh mục Visual Assets đã xuất
- **Desktop MSIX (`apps/desktop/src-tauri/icons/`):** sinh từ `assets/logo.svg` qua `tauri icon` + `Wide310x150Logo.png` (310×150px) từ `assets/wide-tile.svg` qua `scripts/build-extra-assets.mjs` (`sharp` liên kết động `libvips`).
  - `icon.ico`, `Square44x44Logo.png`, `Square150x150Logo.png`, `StoreLogo.png`, `Wide310x150Logo.png`, cùng các biến thể scale.
- **Web PWA (`apps/web/public/`):**
  - `favicon.ico` (16/32/48 multi-frame ICO)
  - `icon-192.png` (192×192)
  - `icon-512.png` (512×512)
  - `icon-maskable-512.png` (512×512, safe padding 20% nền `#141211`)
  - `og-image.png` (1200×630)
- **Vector minh họa nội bộ (`src/assets/`):**
  - `dropzone-empty.svg` (pure XML SVG vector)
  - `shield-local.svg` (pure XML SVG vector)

> Lưu ý kỹ thuật Phase 0: Trong `assets/` gốc, `assets/logo.svg` là SVG XML chuẩn 512×512; 4 file còn lại (`wide-tile.svg`, `dropzone-empty.svg`, `logo-wordmark.svg`, `tray-icon-mono.svg`) mang magic bytes PNG (`89 50 4E 47`). `scripts/build-extra-assets.mjs` đọc `Buffer` để `sharp` giải mã đúng định dạng mà không sửa `assets/` gốc.
