import React, { createContext, useContext, useMemo, useState } from "react";

export type Locale = "vi" | "en";

/**
 * Normalize Vietnamese text for instant diacritic-insensitive search.
 * Converts đ/Đ -> d and strips Unicode combining marks (NFD).
 */
export function normalizeVietnamese(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export const messages = {
  vi: {
    appTagline: "Studio tài liệu riêng tư chạy ngay trên máy bạn",
    searchPlaceholder: "Tìm công cụ (ví dụ: ghép pdf, xoay, khóa mật khẩu)...",
    searchHint: "Ctrl+K",
    dropzoneTitle: "Kéo & thả tệp vào đây để bắt đầu",
    dropzoneSubtitle: "Nhận diện định dạng thật bằng magic bytes. Tệp không rời khỏi máy.",
    dropzoneButton: "Chọn tệp từ máy",
    dropzoneMatched: "Công cụ phù hợp với tệp đã thả",
    dropzoneClear: "Bỏ chọn tệp",
    dropzoneUnsupported: "Chưa tìm thấy công cụ phù hợp với định dạng này.",
    recentAndFavorites: "Gần đây & Yêu thích",
    activeToolsHeading: "Phase 2 • Công cụ sẵn sàng",
    footerMeta: "v0.6.0 • Phase 2 • Sẵn sàng Ngoại tuyến",
    historyButton: "Lịch sử",
    historyTitle: "Lịch sử tác vụ cục bộ",
    historyEmpty: "Chưa có tác vụ nào được thực hiện.",
    historyClear: "Xóa sạch lịch sử",
    captureButton: "Chụp màn hình",
    pricingButton: "Gói cước",
    saveQuick: "Lưu nhanh (Ctrl+S)",
    copyClipboard: "Copy tệp (Ctrl+V)",
    copiedToast: "Đã sao chép vào Clipboard — dán ngay bằng Ctrl+V!",
    clipboardCopiedWindows:
      "Đã sao chép tệp vào Clipboard Windows — dán ngay bằng Ctrl+V vào Zalo/Explorer/Email!",
    clipboardCopiedWeb: "Đã sao chép nội dung vào Clipboard — dán bằng Ctrl+V!",
    clipboardDesktopOnly:
      "Sao chép tệp trực tiếp (CF_HDROP) khả dụng đầy đủ trên ứng dụng FILEdit Windows Desktop.",
    presetSaveDefault: "Lưu mặc định",
    presetResetDefault: "Khôi phục gốc",
    presetSaved: "Đã lưu Preset mặc định cho công cụ này.",
    presetAdvancedPro: "Preset nâng cao (nhiều cấu hình)",
    freeBatchLimitNotice:
      "Gói Miễn phí hỗ trợ tối đa {limit} tệp/lần. Giảm bớt tệp để tiếp tục miễn phí hoặc nâng cấp PRO.",
    proRequiredNotice: "Công cụ này thuộc gói PRO. Bạn vẫn dùng miễn phí các công cụ cục bộ lẻ.",
    noRecentYet: "Các công cụ bạn dùng gần đây hoặc gắn sao sẽ xuất hiện ở đây.",
    allCategories: "6 Nhóm Công cụ",
    statusLocal: "Chế độ Cục bộ • Tệp không rời khỏi máy",
    statusServer: "Chế độ Máy chủ • Cần đồng ý trước khi gửi",
    badgeLocal: "Cục bộ",
    badgeServer: "Máy chủ",
    badgeHybrid: "Linh hoạt",
    badgePro: "PRO",
    badgeFree: "Miễn phí",
    badgeComingSoon: "Sắp có",
    paletteTitle: "Bảng lệnh nhanh",
    paletteEmpty: "Không tìm thấy công cụ phù hợp.",
    paletteClose: "Esc để đóng",
    paletteNavigate: "↑↓ chọn • Enter mở",
    backHome: "Về trang chủ",
    selectedFiles: "Tệp đã chọn",
    addMoreFiles: "Thêm tệp",
    moveUp: "Đưa lên",
    moveDown: "Đưa xuống",
    removeFile: "Xóa tệp",
    optionsHeading: "Tùy chọn xử lý",
    runTool: "Bắt đầu xử lý",
    processing: "Đang xử lý...",
    cancelJob: "Hủy",
    jobCancelled: "Đã hủy tác vụ.",
    outputReady: "Hoàn tất — Kết quả đã sẵn sàng",
    downloadFile: "Tải xuống",
    continueWith: "Tiếp tục với...",
    themeLight: "Sáng",
    themeDark: "Tối",
    fontCheckLink: "Kiểm tra dấu tiếng Việt",
    fontCheckTitle: "Kiểm thử Font 100% Offline & Dấu tổ hợp Tiếng Việt",
    fontCheckSample: "Tiếng Việt: ặ ữ ỳ ẵ Đ đ",
    categories: {
      pdfCore: {
        title: "PDF Core",
        desc: "Ghép, tách, xoay, cắt lề, sắp xếp trang & dàn trang in.",
      },
      editForms: {
        title: "Edit & Forms",
        desc: "Chỉnh sửa canvas, chú thích, điền & tạo biểu mẫu, so sánh.",
      },
      securityOcr: {
        title: "Security & OCR",
        desc: "Khóa AES-256, che thông tin CCCD, ký số & OCR tiếng Việt.",
      },
      convertOffice: {
        title: "Convert & Office",
        desc: "Ảnh ↔ PDF, XPS/MD, Word/Excel/PPT & chuẩn lưu trữ PDF/A.",
      },
      mediaImages: {
        title: "Media & Images",
        desc: "Nén ảnh, resize, xóa nền, chỉnh sửa video/audio LGPL.",
      },
      aiWorkflows: {
        title: "AI & Workflows",
        desc: "Tóm tắt, hỏi đáp RAG cục bộ, dịch giữ bố cục & chuỗi tác vụ.",
      },
    },
  },
  en: {
    appTagline: "Private document studio running right on your device",
    searchPlaceholder: "Search tools (e.g. merge, rotate, encrypt aes-256)...",
    searchHint: "Ctrl+K",
    dropzoneTitle: "Drag & drop files here to start",
    dropzoneSubtitle: "Real format detection via magic bytes. Files never leave your device.",
    dropzoneButton: "Choose files",
    dropzoneMatched: "Tools matching your dropped file",
    dropzoneClear: "Clear files",
    dropzoneUnsupported: "No active tool matches this file format yet.",
    recentAndFavorites: "Recent & Favorites",
    activeToolsHeading: "Phase 2 • Active Tools",
    footerMeta: "v0.6.0 • Phase 2 • Offline Ready",
    historyButton: "History",
    historyTitle: "Local Task History",
    historyEmpty: "No tasks recorded yet.",
    historyClear: "Clear history",
    captureButton: "Screenshot",
    pricingButton: "Pricing",
    saveQuick: "Quick Save (Ctrl+S)",
    copyClipboard: "Copy file (Ctrl+V)",
    copiedToast: "Copied to Clipboard — paste with Ctrl+V!",
    clipboardCopiedWindows:
      "Copied file to Windows Clipboard — paste directly with Ctrl+V into Explorer, Zalo, or Email!",
    clipboardCopiedWeb: "Copied content to Clipboard — paste with Ctrl+V!",
    clipboardDesktopOnly:
      "Direct file copy (CF_HDROP) is available on the FILEdit Windows Desktop app.",
    presetSaveDefault: "Save default",
    presetResetDefault: "Reset default",
    presetSaved: "Saved default preset for this tool.",
    presetAdvancedPro: "Advanced named presets",
    freeBatchLimitNotice:
      "Free plan supports up to {limit} files per run. Remove extra files to continue free or upgrade to PRO.",
    proRequiredNotice: "This tool requires PRO. Single-file local core tools remain free.",
    noRecentYet: "Tools you open recently or star will appear here.",
    allCategories: "6 Tool Groups",
    statusLocal: "Local Mode • Files never leave your device",
    statusServer: "Server Mode • Explicit consent required",
    badgeLocal: "Local",
    badgeServer: "Server",
    badgeHybrid: "Hybrid",
    badgePro: "PRO",
    badgeFree: "Free",
    badgeComingSoon: "Soon",
    paletteTitle: "Quick Command Palette",
    paletteEmpty: "No matching tools found.",
    paletteClose: "Esc to close",
    paletteNavigate: "↑↓ navigate • Enter open",
    backHome: "Back to Home",
    selectedFiles: "Selected Files",
    addMoreFiles: "Add files",
    moveUp: "Move up",
    moveDown: "Move down",
    removeFile: "Remove file",
    optionsHeading: "Options",
    runTool: "Run tool",
    processing: "Processing...",
    cancelJob: "Cancel",
    jobCancelled: "Task cancelled.",
    outputReady: "Done — Output ready",
    downloadFile: "Download",
    continueWith: "Continue with...",
    themeLight: "Light",
    themeDark: "Dark",
    fontCheckLink: "Font & Diacritics Check",
    fontCheckTitle: "100% Offline Font & Vietnamese Diacritics Check",
    fontCheckSample: "Tiếng Việt: ặ ữ ỳ ẵ Đ đ",
    categories: {
      pdfCore: {
        title: "PDF Core",
        desc: "Merge, split, rotate, crop, organize pages & print imposition.",
      },
      editForms: {
        title: "Edit & Forms",
        desc: "Canvas editor, annotations, fillable forms & visual compare.",
      },
      securityOcr: {
        title: "Security & OCR",
        desc: "AES-256 protect, redaction, digital signatures & Vietnamese OCR.",
      },
      convertOffice: {
        title: "Convert & Office",
        desc: "Image ↔ PDF, XPS/MD, Office & PDF/A archival conversion.",
      },
      mediaImages: {
        title: "Media & Images",
        desc: "Compress, resize, remove background & LGPL audio/video tools.",
      },
      aiWorkflows: {
        title: "AI & Workflows",
        desc: "Summarize, local RAG Q&A, layout translation & node pipelines.",
      },
    },
  },
} as const;

export type Dictionary = (typeof messages)[Locale];

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: Dictionary;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  children,
  defaultLocale = "vi",
}: {
  children: React.ReactNode;
  defaultLocale?: Locale;
}) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    try {
      const saved = window.localStorage.getItem("filedit.locale");
      if (saved === "vi" || saved === "en") return saved;
    } catch {
      // ignore storage errors
    }
    return defaultLocale;
  });

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem("filedit.locale", next);
      document.documentElement.lang = next;
    } catch {
      // ignore storage errors
    }
  };

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t: messages[locale],
    }),
    [locale]
  );

  return React.createElement(I18nContext.Provider, { value }, children);
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used inside <I18nProvider>");
  }
  return ctx;
}
