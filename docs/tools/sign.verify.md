# Tool Spec: `sign.verify` — Xác minh chữ ký số & tính toàn vẹn PDF
- **ID:** `sign.verify` | **Version:** `0.6.0` | **Status:** `beta` | **Tier:** `free`
- **Runtime:** `client` (`offline: true`, `sendsDataOffDevice: false`)
- **Parity:** `acrobat`, `pdf24`
- **Description:** Kiểm tra `/ByteRange`, digest PKCS#7, chữ ký RSA, phát hiện chỉnh sửa sau ký, kiểm tra thu hồi CRL/OCSP tùy chọn (mặc định offline), xuất báo cáo xác minh PDF.
