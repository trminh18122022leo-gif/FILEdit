import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const qrCodeOptionsSchema = z.object({
  mode: z
    .enum(["url", "wifi", "vietqr", "text"])
    .default("url")
    .describe("Loại mã QR (url | wifi | vietqr | text)"),
  payload: z
    .string()
    .default("https://filedit.app")
    .describe("Nội dung / URL / chuỗi VietQR"),
  wifiSsid: z.string().default("FILEdit-WiFi").describe("Tên mạng WiFi (khi chọn chế độ wifi)"),
  wifiPassword: z.string().default("").describe("Mật khẩu WiFi"),
  wifiAuth: z.enum(["WPA", "WEP", "nopass"]).default("WPA").describe("Chuẩn bảo mật WiFi"),
  label: z.string().default("Quét mã bằng camera").describe("Chú thích bên dưới mã QR"),
  fgColor: z.string().default("#1C1917").describe("Màu mã QR"),
  bgColor: z.string().default("#FFFFFF").describe("Màu nền QR"),
  errorCorrection: z.enum(["M", "Q", "H"]).default("H").describe("Mức sửa lỗi (chọn H khi chèn logo)"),
  outputFormat: z.enum(["pdf", "png"]).default("pdf").describe("Định dạng đầu ra (PDF vector hoặc PNG)"),
});
export type QrCodeOptions = z.infer<typeof qrCodeOptionsSchema>;

export const qrCodeToolDescriptor = defineToolDescriptor<QrCodeOptions>({
  manifest: {
    id: "pdf.qr-code",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: { vi: "Tạo mã QR (WiFi / Link / VietQR)", en: "QR Code Generator" },
    description: {
      vi: "Tạo mã QR WiFi, URL, văn bản hoặc VietQR-text ngoại tuyến có tùy chỉnh màu và chèn logo giữa.",
      en: "Generate offline WiFi, URL, text, or VietQR codes with custom colors and optional centered logo.",
    },
    keywords: ["qr code", "ma qr", "wifi qr", "vietqr", "tao qr logo"],
    inputs: { accept: ["image/png", "image/jpeg"], min: 0, max: 1 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 48 },
    parity: ["pdf24"],
  },
  options: qrCodeOptionsSchema,
  defaultOptions: {
    mode: "url",
    payload: "https://filedit.app",
    wifiSsid: "FILEdit-WiFi",
    wifiPassword: "",
    wifiAuth: "WPA",
    label: "Quét mã bằng camera",
    fgColor: "#1C1917",
    bgColor: "#FFFFFF",
    errorCorrection: "H",
    outputFormat: "pdf",
  },
});
