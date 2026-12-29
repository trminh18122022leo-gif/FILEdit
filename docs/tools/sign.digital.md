# Tool Spec: `sign.digital` — Ký số PKCS#7 Detached (.p12 / .pfx)
- **ID:** `sign.digital` | **Version:** `0.6.0` | **Status:** `beta` | **Tier:** `pro`
- **Runtime:** `client` (`offline: true`, `sendsDataOffDevice: false`)
- **Parity:** `acrobat`, `pdf24`, `ilovepdf`
- **Description:** Ký số chuẩn ISO 32000-1 (`/SubFilter /adbe.pkcs7.detached`, `/ByteRange`) bằng `.p12`/`.pfx` trong RAM (không bao giờ ghi đĩa/log khóa riêng). Hỗ trợ liệt kê chứng thư Windows Certificate Store trên Desktop.
