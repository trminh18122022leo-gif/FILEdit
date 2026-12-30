import React, { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, ScanLine } from "lucide-react";
import { useI18n } from "@filedit/i18n";

export interface CameraScanPanelProps {
  onCapturedPdf: (file: File) => void;
}

function wrapJpegAsSinglePagePdf(jpegBytes: Uint8Array, widthPx: number, heightPx: number): Uint8Array {
  const enc = new TextEncoder();
  const wPt = (widthPx * 72) / 96;
  const hPt = (heightPx * 72) / 96;
  const content = `q\n${wPt.toFixed(2)} 0 0 ${hPt.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;

  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let cursor = 0;

  const pushBytes = (data: Uint8Array) => {
    chunks.push(data);
    cursor += data.byteLength;
  };
  const pushStr = (s: string) => pushBytes(enc.encode(s));

  pushStr("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");

  const startObj = (id: number) => {
    offsets[id] = cursor;
    pushStr(`${id} 0 obj\n`);
  };
  const endObj = () => pushStr("\nendobj\n");

  startObj(1);
  pushStr("<< /Type /Catalog /Pages 2 0 R >>");
  endObj();

  startObj(2);
  pushStr("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  endObj();

  startObj(3);
  pushStr(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt.toFixed(2)} ${hPt.toFixed(2)}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`
  );
  endObj();

  startObj(4);
  pushStr(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  endObj();

  startObj(5);
  pushStr(
    `<< /Type /XObject /Subtype /Image /Width ${widthPx} /Height ${heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.byteLength} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr("\nendstream");
  endObj();

  const xrefPos = cursor;
  pushStr("xref\n0 6\n0000000000 65535 f \n");
  for (let i = 1; i <= 5; i++) {
    pushStr(`${String(offsets[i]!).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

  const out = new Uint8Array(cursor);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.byteLength;
  }
  return out;
}

export default function CameraScanPanel({ onCapturedPdf }: CameraScanPanelProps) {
  const { locale } = useI18n();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const startCamera = useCallback(async () => {
    setError(null);
    setStatus(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError(
        locale === "vi"
          ? "Thiết bị hoặc trình duyệt này không hỗ trợ Camera/Webcam (getUserMedia)."
          : "This browser or device does not support Camera/Webcam capture (getUserMedia)."
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setError(
          locale === "vi"
            ? "Bạn đã từ chối quyền truy cập Camera. Vui lòng cho phép quyền trong cài đặt trình duyệt hoặc tải tệp PDF scan lên."
            : "Camera permission was denied. Allow access in browser settings or upload a scanned PDF file."
        );
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setError(
          locale === "vi"
            ? "Không tìm thấy thiết bị Camera/Webcam trên máy. Bạn vẫn có thể tải PDF scan từ máy."
            : "No Camera/Webcam device found. You can still upload a scanned PDF from disk."
        );
      } else {
        setError(
          locale === "vi"
            ? `Không thể mở Camera: ${err instanceof Error ? err.message : "lỗi không xác định"}`
            : `Failed to open camera: ${err instanceof Error ? err.message : "unknown error"}`
        );
      }
      stopCamera();
    }
  }, [locale, stopCamera]);

  const captureFrameToPdf = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    setBusy(true);
    setError(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas 2D unavailable.");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const jpegBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("JPEG encode failed."))),
          "image/jpeg",
          0.92
        );
      });
      const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
      const pdfBytes = wrapJpegAsSinglePagePdf(jpegBytes, canvas.width, canvas.height);
      const ab = pdfBytes.buffer.slice(
        pdfBytes.byteOffset,
        pdfBytes.byteOffset + pdfBytes.byteLength
      ) as ArrayBuffer;
      const file = new File([ab], `camera-scan-${Date.now()}.pdf`, {
        type: "application/pdf",
      });

      stopCamera();
      onCapturedPdf(file);
      setStatus(
        locale === "vi"
          ? "Đã chụp và nạp trang scan vào không gian làm việc — bấm Bắt đầu xử lý để làm thẳng & tăng nét!"
          : "Captured and loaded scan PDF — click Run to deskew, crop, and enhance!"
      );
    } catch (err) {
      setError(
        locale === "vi"
          ? `Lỗi tạo PDF từ ảnh chụp Camera: ${err instanceof Error ? err.message : "unknown"}`
          : `Failed to convert camera frame to PDF: ${err instanceof Error ? err.message : "unknown"}`
      );
    } finally {
      setBusy(false);
    }
  }, [locale, onCapturedPdf, stopCamera]);

  return (
    <div
      className="fd-surface"
      data-testid="camera-scan-panel"
      style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600 }}>
          <ScanLine size={16} strokeWidth={1.75} style={{ color: "var(--accent)" }} />
          <span>
            {locale === "vi"
              ? "Quét tài liệu trực tiếp từ Camera / Webcam (100% cục bộ)"
              : "Direct Camera / Webcam Scan (100% Local)"}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {!active ? (
            <button
              type="button"
              data-testid="camera-start-btn"
              onClick={() => void startCamera()}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "6px 12px",
                fontSize: 12,
                fontWeight: 600,
                borderRadius: "var(--radius-sm)",
                border: "1px solid var(--accent-ring)",
                background: "var(--accent-soft)",
                color: "var(--accent)",
                cursor: "pointer",
              }}
            >
              <Camera size={14} strokeWidth={1.75} />
              <span>{locale === "vi" ? "Mở Camera" : "Open Camera"}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={busy}
                data-testid="camera-capture-btn"
                onClick={() => void captureFrameToPdf()}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "6px 12px",
                  fontSize: 12,
                  fontWeight: 600,
                  borderRadius: "var(--radius-sm)",
                  border: "none",
                  background: "var(--accent)",
                  color: "var(--text-on-accent)",
                  cursor: busy ? "not-allowed" : "pointer",
                }}
              >
                <Camera size={14} strokeWidth={1.75} />
                <span>{locale === "vi" ? "Chụp & nạp PDF" : "Capture to PDF"}</span>
              </button>
              <button
                type="button"
                onClick={stopCamera}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "6px 10px",
                  fontSize: 12,
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--border-subtle)",
                  background: "var(--bg-inset)",
                  color: "var(--text-primary)",
                  cursor: "pointer",
                }}
              >
                <CameraOff size={14} strokeWidth={1.75} />
                <span>{locale === "vi" ? "Tắt Camera" : "Stop"}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {active && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          style={{
            width: "100%",
            maxHeight: 340,
            borderRadius: "var(--radius-sm)",
            background: "#141312",
            objectFit: "contain",
          }}
        />
      )}

      {error && (
        <div
          role="alert"
          data-testid="camera-scan-error"
          style={{
            padding: "8px 10px",
            borderRadius: "var(--radius-sm)",
            background: "var(--bg-inset)",
            border: "1px solid var(--border-strong)",
            color: "var(--text-primary)",
            fontSize: 12,
          }}
        >
          {error}
        </div>
      )}

      {status && (
        <div style={{ fontSize: 12, color: "var(--status-local)", fontWeight: 500 }}>{status}</div>
      )}

      <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
        {locale === "vi"
          ? "Lưu ý: Tính năng QR Handoff LAN sẽ được tích hợp chung hạ tầng local HTTP/WebRTC LAN cùng transfer.lan-wifi ở Phase 3."
          : "Note: QR Handoff LAN will ship unified with the local HTTP/WebRTC LAN infrastructure of transfer.lan-wifi in Phase 3."}
      </div>
    </div>
  );
}
