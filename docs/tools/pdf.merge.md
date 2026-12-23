# Tool Spec: `pdf.merge` — Ghép PDF

- **ID:** `pdf.merge`
- **Version:** `0.1.0`
- **Status:** `beta` (Phase 0 vertical slice)
- **Tier:** `free` (giới hạn batch miễn phí: 5 tệp/lần; Pro: 50 tệp/lần)
- **Runtime:** `client` (100% cục bộ qua Web Worker + `pdf-lib`)
- **Offline:** `true` | **sendsDataOffDevice:** `false`
- **Parity:** `ilovepdf`, `pdf24`, `acrobat`, `pdfx`, `readdle`

## Đầu vào & An toàn
- `accept`: `["application/pdf"]` (kiểm tra magic bytes `%PDF-` bắt buộc).
- `min`: 2 | `max`: 50.
- Từ chối tệp rỗng, tệp đổi đuôi, tệp hỏng bảng xref, tệp mã hóa chưa mở khóa với thông báo lỗi tiếng Việt rõ ràng.
- Hỗ trợ kéo-thả (và nút Lên/Xuống bằng bàn phím) đổi thứ tự ghép.

## Đầu ra & Bất biến (Invariants)
- Một tệp PDF duy nhất có tổng số trang = tổng số trang các tệp đầu vào theo đúng thứ tự.
- Vượt qua `qpdf --check`.
- Giữ nguyên văn bản tiếng Việt có dấu (`ặ ữ ỳ ẵ Đ đ`).
- Hỗ trợ hủy giữa chừng qua `AbortSignal`.
- Lặp 20 lần không rò RAM > 10%.
