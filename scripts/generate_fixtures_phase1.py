import hashlib
import io
import json
import os
import zipfile
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image, ImageDraw
from pypdf import PdfReader, PdfWriter
from reportlab.lib.pagesizes import A4, landscape
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

OUT = Path("tests/fixtures/phase1")
OUT.mkdir(parents=True, exist_ok=True)

pdfmetrics.registerFont(TTFont("ArialVN", "C:/Windows/Fonts/arial.ttf"))
pdfmetrics.registerFont(TTFont("ArialVNBold", "C:/Windows/Fonts/arialbd.ttf"))


def make_vn_pages_pdf(path: Path, pages: list[tuple[str, str]], page_size=A4, margin_x=50):
    c = canvas.Canvas(str(path), pagesize=page_size)
    w, h = page_size
    for idx, (title, body) in enumerate(pages, start=1):
        c.setFont("ArialVNBold", 16)
        c.drawString(margin_x, h - 70, title)
        c.setFont("ArialVN", 11)
        y = h - 105
        for line in body.splitlines():
            c.drawString(margin_x, y, line)
            y -= 18
        c.setFont("ArialVN", 9)
        c.setFillColorRGB(0.45, 0.45, 0.45)
        c.drawString(margin_x, 36, f"FILEdit Phase 1 Fixture — Trang {idx}/{len(pages)}")
        c.setFillColorRGB(0, 0, 0)
        c.showPage()
    c.save()


def make_pdf_with_bookmarks(path: Path):
    tmp = OUT / "_tmp_bm.pdf"
    pages = [
        ("Chương 1: Tổng quan", "Giới thiệu bộ công cụ FILEdit Local-First.\nDấu tiếng Việt: ặ ữ ỳ ẵ Đ đ"),
        ("Nội dung chương 1", "Chi tiết kiến trúc plugin và kiểm tra magic bytes.\nTừ khóa tìm kiếm: HOPDONG_2026."),
        ("Chương 2: Tiếng Việt ặ ữ ỳ ẵ Đ đ", "Bảo vệ dữ liệu cá nhân ngay trên máy.\nKhông tải CCCD hay sao kê lên máy chủ."),
        ("Nội dung chương 2", "Các quy chuẩn in ấn A4, A3, Booklet và Poster."),
        ("Chương 3: Phụ lục", "Thông tin kiểm thử độc lập bằng qpdf và pdftotext."),
        ("Kết luận", "Hoàn tất tài liệu 6 trang có dấu trang Unicode."),
    ]
    make_vn_pages_pdf(tmp, pages)
    reader = PdfReader(str(tmp))
    writer = PdfWriter()
    for p in reader.pages:
        writer.add_page(p)
    bm1 = writer.add_outline_item("Chương 1: Tổng quan", 0)
    writer.add_outline_item("Chi tiết chương 1", 1, parent=bm1)
    writer.add_outline_item("Chương 2: Tiếng Việt ặ ữ ỳ ẵ Đ đ", 2)
    writer.add_outline_item("Chương 3: Phụ lục", 4)
    with open(path, "wb") as f:
        writer.write(f)
    tmp.unlink(missing_ok=True)


def make_pdf_with_blanks(path: Path):
    c = canvas.Canvas(str(path), pagesize=A4)
    w, h = A4
    # Page 1: content
    c.setFont("ArialVNBold", 16)
    c.drawString(50, h - 80, "Trang 1 — Có nội dung (Phần A)")
    c.setFont("ArialVN", 11)
    c.drawString(50, h - 110, "Kiểm thử xóa trang trắng và tự tách tại tờ phân cách.")
    c.showPage()
    # Page 2: pure blank
    c.showPage()
    # Page 3: content
    c.setFont("ArialVNBold", 16)
    c.drawString(50, h - 80, "Trang 3 — Có nội dung (Phần B)")
    c.setFont("ArialVN", 11)
    c.drawString(50, h - 110, "Dấu tiếng Việt: ặ ữ ỳ ẵ Đ đ")
    c.showPage()
    # Page 4: pure blank
    c.showPage()
    # Page 5: content
    c.setFont("ArialVNBold", 16)
    c.drawString(50, h - 80, "Trang 5 — Có nội dung (Phần C)")
    c.showPage()
    c.save()


def make_wide_margin_pdf(path: Path):
    c = canvas.Canvas(str(path), pagesize=A4)
    w, h = A4
    c.setFillColorRGB(0.15, 0.15, 0.15)
    c.rect(140, 220, w - 280, h - 440, fill=1, stroke=0)
    c.setFillColorRGB(1, 1, 1)
    c.setFont("ArialVNBold", 16)
    c.drawString(170, h / 2, "Nội dung trung tâm lề rộng")
    c.setFont("ArialVN", 11)
    c.drawString(170, h / 2 - 26, "Dùng để kiểm thử auto-detect lề trắng (pdf.crop).")
    c.showPage()
    c.save()


def make_form_pdf(path: Path):
    c = canvas.Canvas(str(path), pagesize=A4)
    w, h = A4
    c.setFont("ArialVNBold", 15)
    c.drawString(50, h - 70, "Biểu mẫu kiểm thử Flatten")
    c.setFont("ArialVN", 11)
    c.drawString(50, h - 110, "Họ tên:")
    c.acroForm.textfield(
        name="full_name",
        tooltip="Họ và tên",
        x=130,
        y=h - 122,
        width=260,
        height=24,
        value="NGUYEN VAN A",
        borderStyle="inset",
        forceBorder=True,
    )
    c.drawString(50, h - 160, "Xác nhận:")
    c.acroForm.checkbox(
        name="agree",
        tooltip="Đồng ý",
        x=130,
        y=h - 165,
        size=18,
        checked=True,
        buttonStyle="check",
        forceBorder=True,
    )
    c.showPage()
    c.save()


def make_images_pdf(path: Path):
    jpg_buf = io.BytesIO()
    img1 = Image.new("RGB", (320, 240), (217, 119, 87))
    d1 = ImageDraw.Draw(img1)
    d1.rectangle([20, 20, 300, 220], outline=(255, 255, 255), width=6)
    d1.text((50, 105), "JPEG EMBEDDED IMAGE", fill=(255, 255, 255))
    img1.save(jpg_buf, format="JPEG", quality=90)
    jpg_path = OUT / "_tmp_embed.jpg"
    jpg_path.write_bytes(jpg_buf.getvalue())

    png_buf = io.BytesIO()
    img2 = Image.new("RGB", (280, 200), (21, 128, 61))
    d2 = ImageDraw.Draw(img2)
    d2.ellipse([40, 20, 240, 180], fill=(250, 249, 246))
    img2.save(png_buf, format="PNG")
    png_path = OUT / "_tmp_embed.png"
    png_path.write_bytes(png_buf.getvalue())

    c = canvas.Canvas(str(path), pagesize=A4)
    c.setFont("ArialVNBold", 14)
    c.drawString(50, 780, "Tài liệu chứa ảnh nhúng gốc")
    c.drawImage(str(jpg_path), 50, 480, width=320, height=240)
    c.drawImage(str(png_path), 50, 220, width=280, height=200)
    c.showPage()
    c.save()

    jpg_path.unlink(missing_ok=True)
    png_path.unlink(missing_ok=True)


def make_spread_pdf(path: Path):
    w, h = landscape(A4)
    c = canvas.Canvas(str(path), pagesize=(w, h))
    # Left page
    c.setStrokeColorRGB(0.6, 0.6, 0.6)
    c.line(w / 2, 0, w / 2, h)
    c.setFont("ArialVNBold", 18)
    c.drawString(60, h - 100, "TRANG TRÁI (LEFT)")
    c.setFont("ArialVN", 12)
    c.drawString(60, h - 135, "Nội dung mặt trái sách scan: ặ ữ ỳ")
    # Right page
    c.setFont("ArialVNBold", 18)
    c.drawString(w / 2 + 60, h - 100, "TRANG PHẢI (RIGHT)")
    c.setFont("ArialVN", 12)
    c.drawString(w / 2 + 60, h - 135, "Nội dung mặt phải sách scan: ẵ Đ đ")
    c.showPage()
    c.save()


def make_heavy_pdf(path: Path, num_pages=12):
    c = canvas.Canvas(str(path), pagesize=A4)
    for i in range(1, num_pages + 1):
        img = Image.new("RGB", (300, 200))
        px = bytearray()
        for y in range(200):
            for x in range(300):
                px.extend([(x * 3 + i * 17) % 256, (y * 5 + i * 29) % 256, ((x ^ y) * 7 + i * 13) % 256])
        img.frombytes(bytes(px))
        tmp_img = OUT / f"_tmp_h_{i}.png"
        img.save(tmp_img, format="PNG")
        c.setFont("ArialVNBold", 14)
        c.drawString(50, 780, f"Trang dung lượng lớn #{i}/{num_pages}")
        c.drawImage(str(tmp_img), 50, 460, width=480, height=300)
        c.showPage()
        tmp_img.unlink(missing_ok=True)
    c.save()


def make_zeroed_xref_pdf(src: Path, dst: Path):
    data = src.read_bytes()
    idx = data.find(b"xref\n")
    if idx != -1:
        end_idx = data.find(b"trailer", idx)
        if end_idx != -1:
            corrupted = data[:idx] + b"xref\n0 1\n0000000000 65535 f \n" + data[end_idx:]
            dst.write_bytes(corrupted)
            return
    dst.write_bytes(data)


def make_letterhead_pdf(path: Path):
    c = canvas.Canvas(str(path), pagesize=A4)
    w, h = A4
    c.setFillColorRGB(0.85, 0.467, 0.341)  # #D97757 Terracotta
    c.rect(0, h - 42, w, 42, fill=1, stroke=0)
    c.setFillColorRGB(1, 1, 1)
    c.setFont("ArialVNBold", 13)
    c.drawString(36, h - 27, "CÔNG TY MẪU FILEDIT — GIẤY TIÊU ĐỀ")
    c.setStrokeColorRGB(0.85, 0.467, 0.341)
    c.setLineWidth(1.5)
    c.line(36, 48, w - 36, 48)
    c.setFillColorRGB(0.4, 0.4, 0.4)
    c.setFont("ArialVN", 9)
    c.drawString(36, 32, "Mẫu overlay nền cục bộ • Không chứa dữ liệu cá nhân thật")
    c.showPage()
    c.save()


def make_xps_package(path: Path, is_oxps=False, zip_slip_entry: str | None = None):
    content_types = (
        '<?xml version="1.0" encoding="utf-8"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="fpage" ContentType="application/vnd.ms-package.xps-fixedpage+xml"/>'
        '<Default Extension="fdoc" ContentType="application/vnd.ms-package.xps-fixeddocument+xml"/>'
        '<Default Extension="fdseq" ContentType="application/vnd.ms-package.xps-fixeddocumentsequence+xml"/>'
        '<Default Extension="png" ContentType="image/png"/>'
        '</Types>'
    )
    ns = (
        "http://schemas.openxps.org/oxps/v1.0"
        if is_oxps
        else "http://schemas.microsoft.com/xps/2005/06"
    )
    fdseq = (
        f'<FixedDocumentSequence xmlns="{ns}">'
        '<DocumentReference Source="Documents/1/FixedDoc.fdoc"/>'
        "</FixedDocumentSequence>"
    )
    fdoc = (
        f'<FixedDocument xmlns="{ns}">'
        '<PageContent Source="Pages/1.fpage"/>'
        '<PageContent Source="Pages/2.fpage"/>'
        "</FixedDocument>"
    )
    page1 = (
        f'<FixedPage xmlns="{ns}" Width="793.76" Height="1122.56" xml:lang="vi-VN">'
        '<Path Data="M 40,40 L 750,40 L 750,120 L 40,120 Z" Fill="#D97757" />'
        '<Glyphs OriginX="60" OriginY="90" FontRenderingEmSize="24" Fill="#FFFFFF" '
        'UnicodeString="FILEdit XPS/OXPS Converter" />'
        '<Glyphs OriginX="60" OriginY="180" FontRenderingEmSize="16" Fill="#1C1917" '
        'UnicodeString="Kiểm thử tiếng Việt: ặ ữ ỳ ẵ Đ đ" />'
        '<Glyphs OriginX="60" OriginY="215" FontRenderingEmSize="13" Fill="#57534E" '
        'UnicodeString="Đối trọng trực tiếp PDF X — Chuyển đổi 100% cục bộ." />'
        '<Path Data="M 60,260 L 460,260 L 460,420 L 60,420 Z" Stroke="#1C1917" StrokeThickness="2" Fill="#FAF9F6" />'
        '<Path.Fill/>'
        "</FixedPage>"
    ).replace("<Path.Fill/>", "")
    # Add image brush rect on page 2
    img = Image.new("RGB", (200, 120), (21, 128, 61))
    d = ImageDraw.Draw(img)
    d.rectangle([10, 10, 190, 110], outline=(255, 255, 255), width=4)
    img_buf = io.BytesIO()
    img.save(img_buf, format="PNG")
    page2 = (
        f'<FixedPage xmlns="{ns}" Width="793.76" Height="1122.56" xml:lang="vi-VN">'
        '<Glyphs OriginX="60" OriginY="90" FontRenderingEmSize="20" Fill="#1C1917" '
        'UnicodeString="Trang 2 — Hình ảnh nhúng trong XPS" />'
        '<Path Data="M 60,130 L 360,130 L 360,310 L 60,310 Z">'
        '<Path.Fill><ImageBrush ImageSource="/Documents/1/Resources/Images/box.png" /></Path.Fill>'
        "</Path>"
        "</FixedPage>"
    )
    rels = (
        '<?xml version="1.0" encoding="utf-8"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Target="/FixedDocSeq.fdseq" '
        'Type="http://schemas.microsoft.com/xps/2005/06/fixedrepresentation"/>'
        "</Relationships>"
    )
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("[Content_Types].xml", content_types)
        zf.writestr("_rels/.rels", rels)
        zf.writestr("FixedDocSeq.fdseq", fdseq)
        zf.writestr("Documents/1/FixedDoc.fdoc", fdoc)
        zf.writestr("Documents/1/Pages/1.fpage", page1)
        zf.writestr("Documents/1/Pages/2.fpage", page2)
        zf.writestr("Documents/1/Resources/Images/box.png", img_buf.getvalue())
        if zip_slip_entry:
            zf.writestr(zip_slip_entry, "malicious payload")


def make_image(path: Path, size: tuple[int, int], color: tuple[int, int, int], text: str, fmt: str):
    img = Image.new("RGB", size, color)
    d = ImageDraw.Draw(img)
    d.rectangle([12, 12, size[0] - 12, size[1] - 12], outline=(255, 255, 255), width=4)
    d.text((28, size[1] // 2 - 10), text, fill=(255, 255, 255))
    img.save(path, format=fmt)


def make_signature_png(path: Path):
    img = Image.new("RGBA", (420, 140), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pts = [(24, 95), (60, 42), (95, 88), (125, 38), (155, 92), (195, 62), (240, 82), (310, 52), (385, 76)]
    d.line(pts, fill=(24, 48, 128, 255), width=6, joint="curve")
    d.line([(20, 112), (360, 106)], fill=(24, 48, 128, 200), width=3)
    img.save(path, format="PNG")


def make_logo_png(path: Path):
    img = Image.new("RGBA", (180, 180), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([8, 8, 172, 172], radius=36, fill=(217, 119, 87, 255))
    d.rounded_rectangle([46, 42, 134, 138], radius=14, fill=(250, 249, 246, 255))
    d.rectangle([62, 66, 118, 82], fill=(28, 25, 23, 255))
    d.rectangle([62, 96, 98, 110], fill=(217, 119, 87, 255))
    img.save(path, format="PNG")


def make_color_chart_pdf(path: Path):
    c = canvas.Canvas(str(path), pagesize=A4)
    w, h = A4
    colors = [
        (0.85, 0.467, 0.341, "Terracotta"),
        (0.082, 0.502, 0.239, "Green Local"),
        (0.11, 0.35, 0.75, "Cobalt Blue"),
        (0.95, 0.75, 0.15, "Amber"),
    ]
    c.setFont("ArialVNBold", 16)
    c.drawString(50, h - 70, "Kiểm thử chuyển đổi màu sắc")
    x = 50
    for r, g, b, label in colors:
        c.setFillColorRGB(r, g, b)
        c.rect(x, h - 220, 110, 110, fill=1, stroke=0)
        c.setFillColorRGB(0.1, 0.1, 0.1)
        c.setFont("ArialVN", 10)
        c.drawString(x, h - 238, label)
        x += 128
    c.setFillColorRGB(0.05, 0.05, 0.05)
    c.setFont("ArialVN", 13)
    c.drawString(50, h - 290, "Văn bản đen rõ nét trên nền trắng: ặ ữ ỳ ẵ Đ đ")
    c.showPage()
    c.save()


def main():
    # --- PDFs ---
    make_pdf_with_bookmarks(OUT / "vn_bookmarked_6p.pdf")
    make_pdf_with_blanks(OUT / "vn_with_blanks_5p.pdf")
    make_wide_margin_pdf(OUT / "vn_wide_margins.pdf")
    make_form_pdf(OUT / "vn_acroform_fields.pdf")
    make_images_pdf(OUT / "vn_embedded_images.pdf")
    make_spread_pdf(OUT / "vn_book_spread_landscape.pdf")
    make_heavy_pdf(OUT / "heavy_12p_for_size_split.pdf", num_pages=12)
    make_zeroed_xref_pdf(OUT / "vn_bookmarked_6p.pdf", OUT / "corrupted_xref_complete.pdf")
    make_letterhead_pdf(OUT / "letterhead_overlay.pdf")
    make_color_chart_pdf(OUT / "vn_color_chart.pdf")

    # Search corpus (3 PDFs)
    make_vn_pages_pdf(OUT / "search_doc_alpha.pdf", [
        ("Hợp đồng Alpha", "Từ khóa: BAO_CAO_TAI_CHINH năm 2026.\nKhách hàng: Nguyễn Minh Quân.\nDấu: ặ ữ ỳ ẵ Đ đ"),
        ("Điều khoản Alpha", "Thanh toán theo quý, không phát sinh phí ẩn."),
    ])
    make_vn_pages_pdf(OUT / "search_doc_beta.pdf", [
        ("Biên bản Beta", "Nội dung chung không chứa mã tài chính."),
        ("Phụ lục Beta", "Xác nhận BAO_CAO_TAI_CHINH và mã số thuế 0101234567.\nTrường hợp chữ thường: bao_cao_tai_chinh."),
    ])
    make_vn_pages_pdf(OUT / "search_doc_gamma.pdf", [
        ("Thông báo Gamma", "Tài liệu kỹ thuật về chữ ký số và kiểm tra cục bộ.\nKý bởi: Trần Thị Hồng."),
    ])

    # Small PDFs for assemble, nup, booklet, poster, watermark, header-footer, print-wizard
    for n in [1, 2, 3, 4, 5, 6]:
        make_vn_pages_pdf(OUT / f"batch_sample_{n}.pdf", [
            (f"Tài liệu lô #{n}", f"Nội dung mẫu số {n} cho kiểm thử ghép/batch.\nDấu tiếng Việt: ặ ữ ỳ ẵ Đ đ"),
        ])

    make_vn_pages_pdf(OUT / "vn_8p_booklet.pdf", [
        (f"Trang {i}", f"Nội dung trang {i}/8 cho dàn trang Booklet & N-up.\nTiếng Việt: ặ ữ ỳ ẵ Đ đ")
        for i in range(1, 9)
    ])
    make_vn_pages_pdf(OUT / "vn_3p_odd.pdf", [
        (f"Trang lẻ {i}", f"Kiểm thử in 2 mặt thủ công (3 trang) — Trang {i}.")
        for i in range(1, 4)
    ])
    make_vn_pages_pdf(OUT / "vn_4p_even.pdf", [
        (f"Trang chuẩn {i}", f"Kiểm thử đánh số La Mã / Bates / Header-Footer — Trang {i}.")
        for i in range(1, 5)
    ])
    make_vn_pages_pdf(OUT / "vn_poster_1p.pdf", [
        ("ÁP PHÍCH KIỂM THỬ FILEDIT", "Nội dung khổ lớn để tách tấm poster có vùng chồng mí overlap.\nDấu: ặ ữ ỳ ẵ Đ đ"),
    ])

    # Landscape & A3/A5 PDFs
    make_vn_pages_pdf(OUT / "vn_landscape_1p.pdf", [
        ("Trang ngang Landscape", "Kiểm thử resize A3/A5/Letter và xoay."),
    ], page_size=landscape(A4))
    make_vn_pages_pdf(OUT / "vn_metadata_dirty.pdf", [
        ("Siêu dữ liệu thử nghiệm", "Dùng để test xóa sạch metadata & XMP."),
    ])
    # Attach metadata to vn_metadata_dirty.pdf
    r = PdfReader(str(OUT / "vn_metadata_dirty.pdf"))
    w = PdfWriter()
    for p in r.pages:
        w.add_page(p)
    w.add_metadata({
        "/Title": "Bí mật nội bộ cần xóa",
        "/Author": "Nguyen Van B",
        "/Subject": "Kiem thu xoa metadata",
        "/Keywords": "secret, confidential",
        "/Creator": "SyntheticGenerator",
    })
    with open(OUT / "vn_metadata_dirty.pdf", "wb") as f:
        w.write(f)

    # --- XPS / OXPS + Zip Slip fixtures ---
    make_xps_package(OUT / "sample_vietnamese.xps", is_oxps=False)
    make_xps_package(OUT / "sample_vietnamese.oxps", is_oxps=True)
    make_xps_package(OUT / "malicious_zipslip_posix.xps", zip_slip_entry="../evil.fpage")
    make_xps_package(OUT / "malicious_zipslip_win.xps", zip_slip_entry="..\\evil.fpage")
    with zipfile.ZipFile(OUT / "invalid_empty_xps.xps", "w") as zf:
        zf.writestr("random.txt", "not an xps package")

    # --- Text / Markdown / CSV ---
    (OUT / "sample_vietnamese.txt").write_text(
        "FILEdit — Kiểm thử văn bản thuần UTF-8\n"
        "Dấu tiếng Việt: ặ ữ ỳ ẵ Đ đ ế ộ ử\n"
        "Dòng dài để kiểm tra tự động xuống dòng khi chuyển sang tài liệu PDF khổ A4 với font Noto Sans nhúng cục bộ.\n",
        encoding="utf-8",
    )
    (OUT / "sample_vietnamese.md").write_text(
        "# Báo cáo Markdown Tiếng Việt\n\n"
        "Kiểm thử dấu tổ hợp: **ặ ữ ỳ ẵ Đ đ** và *chữ nghiêng*.\n\n"
        "## Danh sách hạng mục\n\n"
        "- Xử lý 100% cục bộ\n"
        "- Không gọi CDN ngoài\n"
        "- Tuân thủ giấy phép MIT/Apache\n\n"
        "## Bảng tổng hợp\n\n"
        "| Hạng mục | Trạng thái | Ghi chú |\n"
        "| --- | --- | --- |\n"
        "| Ghép PDF | Hoàn tất | <= 2 giây |\n"
        "| Sửa xref | Hoàn tất | qpdf check |\n\n"
        "## Đoạn mã\n\n"
        "```ts\n"
        'const app = "FILEdit Local-First";\n'
        "console.log(app);\n"
        "```\n\n"
        "> Bảo mật dữ liệu cá nhân ngay trên thiết bị của bạn.\n",
        encoding="utf-8",
    )
    (OUT / "sample_recipients.csv").write_text(
        "name,code,role\n"
        "Nguyễn Văn An,VIP-2026-01,Khách hàng thân thiết\n"
        "Trần Thị Bình,VIP-2026-02,Đối tác chiến lược\n"
        "Lê Hoàng Cường,VIP-2026-03,Thành viên ĐẶC BIỆT\n",
        encoding="utf-8",
    )
    (OUT / "sample_vietnamese_bom.txt").write_bytes(
        b"\xef\xbb\xbf" + "Nội dung UTF-8 có BOM: ặ ữ ỳ ẵ Đ đ\n".encode("utf-8")
    )

    # --- Images for Collage, QR logo, Sign, img2pdf ---
    make_signature_png(OUT / "signature_sample.png")
    make_logo_png(OUT / "logo_sample.png")
    palette = [
        ("photo_1.jpg", (600, 400), (217, 119, 87), "PHOTO 1 (3:2)", "JPEG"),
        ("photo_2.jpg", (400, 600), (21, 128, 61), "PHOTO 2 (2:3)", "JPEG"),
        ("photo_3.png", (500, 500), (29, 78, 216), "PHOTO 3 (1:1)", "PNG"),
        ("photo_4.webp", (640, 480), (146, 64, 14), "PHOTO 4 (4:3)", "WEBP"),
        ("photo_5.png", (360, 480), (88, 28, 135), "ID PHOTO 5", "PNG"),
        ("photo_6.jpg", (480, 360), (15, 118, 110), "PHOTO 6", "JPEG"),
        ("photo_7.png", (300, 400), (190, 24, 93), "ID 3x4", "PNG"),
        ("photo_8.jpg", (400, 600), (55, 65, 81), "ID 4x6", "JPEG"),
    ]
    for name, sz, col, lbl, fmt in palette:
        make_image(OUT / name, sz, col, lbl, fmt)

    # --- SVG ---
    (OUT / "sample_diagram.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180">'
        '<rect width="320" height="180" rx="20" fill="#1C1B19"/>'
        '<rect x="24" y="24" width="272" height="132" rx="12" fill="#D97757"/>'
        '<circle cx="160" cy="90" r="36" fill="#FAF9F6"/>'
        "</svg>",
        encoding="utf-8",
    )

    # --- Bad / Edge fixtures ---
    (OUT / "empty_zero_byte.pdf").write_bytes(b"")
    (OUT / "fake_text_as_pdf.pdf").write_text("This is definitely not a PDF file.\n", encoding="utf-8")
    (OUT / "truncated_garbage.bin").write_bytes(bytes([0x00, 0x01, 0x02, 0xFF, 0xFE, 0x10, 0x20, 0x00]))
    (OUT / "fake_png_as_jpg.jpg").write_bytes((OUT / "photo_3.png").read_bytes())

    # --- Encrypted fixture with known owner/user password ---
    r_enc = PdfReader(str(OUT / "vn_4p_even.pdf"))
    w_enc = PdfWriter()
    for p in r_enc.pages:
        w_enc.add_page(p)
    w_enc.encrypt(user_password="UserPw!2026", owner_password="OwnerPw!2026", algorithm="AES-256")
    with open(OUT / "encrypted_unlock_test.pdf", "wb") as f:
        w_enc.write(f)

    # --- Write manifest.json with SHA-256 checksums ---
    entries = []
    for p in sorted(OUT.iterdir()):
        if p.name == "manifest.json" or not p.is_file():
            continue
        raw = p.read_bytes()
        ext = p.suffix.lower()
        mime_map = {
            ".pdf": "application/pdf",
            ".xps": "application/vnd.ms-xpsdocument",
            ".oxps": "application/oxps",
            ".txt": "text/plain",
            ".md": "text/markdown",
            ".csv": "text/csv",
            ".png": "image/png",
            ".jpg": "image/jpeg",
            ".webp": "image/webp",
            ".svg": "image/svg+xml",
            ".bin": "application/octet-stream",
        }
        entries.append({
            "name": p.name,
            "bytes": len(raw),
            "sha256": hashlib.sha256(raw).hexdigest(),
            "mime": mime_map.get(ext, "application/octet-stream"),
            "source": "Synthetic (scripts/generate_fixtures_phase1.py)",
            "license": "CC0-1.0 / Project-Generated",
            "properties": {"phase": 1},
        })

    manifest = {
        "schemaVersion": 1,
        "locked": True,
        "note": "Phase 1 synthetic fixtures (Phase 0 files under tests/fixtures/ remain untouched).",
        "generatedBy": "scripts/generate_fixtures_phase1.py",
        "generatedAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "fixtures": entries,
    }
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Generated {len(entries)} Phase 1 fixtures at {OUT.resolve()}")


if __name__ == "__main__":
    main()
