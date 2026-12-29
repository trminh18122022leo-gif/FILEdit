# Tool Spec: `ocr.searchable` — OCR đa ngôn ngữ (Tesseract.js vie + eng)
- **ID:** `ocr.searchable` | **Version:** `0.6.0` | **Status:** `beta` | **Tier:** `free`
- **Runtime:** `client` (`offline: true`, `sendsDataOffDevice: false`)
- **Parity:** `acrobat`, `pdf24`, `ilovepdf`
- **Description:** Tạo lớp chữ vô hình căn khớp tọa độ trên PDF scan (`vie`/`eng`), hỗ trợ **Force OCR**, **Auto Wrong-Language Detector**, sửa ký tự cổ Fraktur (`ſ`→`s`, `ı`→`i`), đạt KPI K4 (CER <= 5% sạch / <= 12% khó).
