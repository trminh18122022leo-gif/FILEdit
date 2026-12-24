import { isTauriRuntime } from "@filedit/core";
import type { FileRef, FileStore } from "@filedit/plugin-sdk";

export async function copyOutputToClipboard(
  store: FileStore,
  ref: FileRef
): Promise<{ ok: boolean; mode: "cf_hdrop" | "clipboard-api" | "unsupported"; message: string }> {
  const bytes = await store.getBytes(ref);

  if (isTauriRuntime()) {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const safeName = Array.from(ref.name)
        .map((ch) => (ch.charCodeAt(0) < 32 || '<>:"/\\|?*'.includes(ch) ? "_" : ch))
        .join("");
      const safeTempName = `${ref.id}-${safeName}`;
      await invoke("write_temp_file", {
        filename: safeTempName,
        bytes: Array.from(bytes),
      });
      await invoke("copy_files_to_clipboard", { filenames: [safeTempName] });
      return {
        ok: true,
        mode: "cf_hdrop",
        message: "Đã sao chép tệp vào Clipboard Windows — dán ngay bằng Ctrl+V vào Zalo/Explorer/Email!",
      };
    } catch (err) {
      return {
        ok: false,
        mode: "cf_hdrop",
        message: err instanceof Error ? err.message : String(err),
      };
    }
  }

  // Web Clipboard API fallback (supports PNG images & plain text)
  if (typeof navigator !== "undefined" && navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
    try {
      const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
      if (ref.mime === "image/png" || ref.mime === "text/plain") {
        await navigator.clipboard.write([new ClipboardItem({ [ref.mime]: new Blob([ab], { type: ref.mime }) })]);
        return {
          ok: true,
          mode: "clipboard-api",
          message: "Đã sao chép nội dung vào Clipboard — dán bằng Ctrl+V!",
        };
      }
      if (navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(ref.name);
      }
    } catch {
      // fall through
    }
  }

  return {
    ok: false,
    mode: "unsupported",
    message: "Sao chép tệp trực tiếp (CF_HDROP) khả dụng đầy đủ trên ứng dụng FILEdit Windows Desktop.",
  };
}

export async function captureScreenUniversal(opts: {
  mode: "primary" | "all";
  format: "png" | "pdf";
}): Promise<File> {
  if (isTauriRuntime()) {
    const { invoke } = await import("@tauri-apps/api/core");
    const res = await invoke<{
      filename: string;
      mime: string;
      bytes: number[];
    }>("capture_screen", {
      mode: opts.mode,
      monitorIndex: null,
      format: opts.format,
    });
    return new File([new Uint8Array(res.bytes)], res.filename, { type: res.mime });
  }

  // Web fallback using Screen Capture API
  if (!navigator.mediaDevices?.getDisplayMedia) {
    throw new Error("Trình duyệt không hỗ trợ chụp màn hình trực tiếp.");
  }
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
  try {
    const video = document.createElement("video");
    video.srcObject = stream;
    await video.play();
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Không khởi tạo được canvas chụp màn hình.");
    ctx.drawImage(video, 0, 0);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Không xuất được ảnh PNG."))), "image/png");
    });
    return new File([blob], `screenshot-${Date.now()}.png`, { type: "image/png" });
  } finally {
    for (const track of stream.getTracks()) track.stop();
  }
}

export async function saveQuickAtomic(
  store: FileStore,
  ref: FileRef,
  targetPath?: string
): Promise<boolean> {
  const bytes = await store.getBytes(ref);
  if (isTauriRuntime() && targetPath) {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("atomic_save_file", {
      targetPath,
      bytes: Array.from(bytes),
    });
    return true;
  }
  // Web download fallback (never blocks save in Free mode — Rule 10)
  const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const blob = new Blob([ab], { type: ref.mime });
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = url;
    a.download = ref.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return true;
}
