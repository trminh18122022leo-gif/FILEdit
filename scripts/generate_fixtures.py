import os
import subprocess
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from pypdf import PdfReader, PdfWriter
from PIL import Image, ImageDraw
import docx
import openpyxl
from pptx import Presentation

OUT = Path("tests/fixtures")
OUT.mkdir(parents=True, exist_ok=True)

# 1. PDF Tiếng Việt nhiều trang + chứa dữ liệu giả để test Smart Redact
# (Sử dụng font Arial có sẵn trên Windows để tránh lỗi dấu tiếng Việt)
pdfmetrics.registerFont(TTFont("ArialVN", "C:/Windows/Fonts/arial.ttf"))

def make_vn_pdf(path: Path, pages=3):
    c = canvas.Canvas(str(path))
    for i in range(1, pages + 1):
        c.setFont("ArialVN", 14)
        c.drawString(50, 780, f"Tài liệu kiểm thử FILEdit - Trang {i}")
        c.setFont("ArialVN", 11)
        c.drawString(50, 740, "Kiểm tra dấu tiếng Việt: ặ ữ ỳ ẵ Đ đ ế ộ ử")
        c.drawString(50, 710, "Họ tên mẫu: NGUYỄN VĂN A (Dữ liệu giả lập)")
        c.drawString(50, 685, "Số CCCD giả: 001099000123")
        c.drawString(50, 660, "Số điện thoại giả: 0901234567")
        c.drawString(50, 635, "Số tài khoản giả: 19030000111222")
        c.showPage()
    c.save()

vn_pdf = OUT / "sample_vietnamese_redact.pdf"
make_vn_pdf(vn_pdf, pages=3)

# 2. PDF mã hóa AES-256 (mật khẩu: TestPass123!)
reader = PdfReader(str(vn_pdf))
writer = PdfWriter()
for page in reader.pages:
    writer.add_page(page)
writer.encrypt(user_password="TestPass123!", algorithm="AES-256")
with open(OUT / "sample_encrypted_aes256.pdf", "wb") as f:
    writer.write(f)

# 3. PDF bị cắt cụt / hỏng bảng xref (để test cơ chế bắt lỗi & sửa file)
raw_bytes = vn_pdf.read_bytes()
(OUT / "sample_corrupted_xref.pdf").write_bytes(raw_bytes[: int(len(raw_bytes) * 0.7)])

# 4. Ảnh mẫu (PNG, JPG, WEBP, SVG) + PDF giả lập scan nghiêng
img = Image.new("RGB", (800, 1100), color=(245, 244, 240))
draw = ImageDraw.Draw(img)
draw.rectangle([40, 40, 760, 1060], outline=(80, 80, 80), width=4)
draw.text((80, 100), "FILEDIT SCAN TEST - CCCD: 001099000123", fill=(30, 30, 30))
img.save(OUT / "sample_image.png")
img.save(OUT / "sample_image.jpg", quality=85)
img.save(OUT / "sample_image.webp", quality=85)
# Tạo bản nghiêng 4 độ lưu thành PDF scan
img.rotate(4, expand=True, fillcolor=(230, 230, 230)).save(OUT / "sample_scanned_skewed.pdf", "PDF")

(OUT / "sample_vector.svg").write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" rx="32" fill="#D97757"/></svg>',
    encoding="utf-8",
)

# 5. Bộ Office Tiếng Việt (.docx, .xlsx, .pptx)
doc = docx.Document()
doc.add_heading("Báo cáo mẫu FILEdit", level=1)
doc.add_paragraph("Nội dung tiếng Việt kiểm thử: ặ ữ ỳ ẵ Đ đ. Không chứa dữ liệu thật.")
doc.save(OUT / "sample_vietnamese.docx")

wb = openpyxl.Workbook()
ws = wb.active
ws.title = "Dữ liệu mẫu"
ws.append(["STT", "Hạng mục", "Giá trị"])
ws.append([1, "Kiểm thử tiếng Việt (Đ đ ặ ữ)", 100000])
wb.save(OUT / "sample_vietnamese.xlsx")

prs = Presentation()
slide = prs.slides.add_slide(prs.slide_layouts[0])
slide.shapes.title.text = "FILEdit Presentation Fixture"
slide.placeholders[1].text = "Kiểm thử tiếng Việt: ặ ữ ỳ ẵ Đ đ"
prs.save(OUT / "sample_vietnamese.pptx")

print("Đã tạo xong bộ fixtures cơ bản tại:", OUT.resolve())