# Tool Spec: `pdf.compare` — So sánh 2 tài liệu PDF
- **ID:** `pdf.compare` | **Version:** `0.6.0` | **Status:** `beta` | **Tier:** `free`
- **Runtime:** `client` (`offline: true`, `sendsDataOffDevice: false`)
- **Parity:** `acrobat`, `pdf24`, `ilovepdf`
- **Description:** So sánh 2 PDF theo cả văn bản (LCS diff theo trang) lẫn điểm ảnh (`pixelmatch` overlay + thanh trượt 60fps GPU `transform`), xuất báo cáo diff PDF.
