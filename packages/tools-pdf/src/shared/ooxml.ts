import { zipSync } from "fflate";

function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function enc(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

/**
 * Builds a minimal, valid OOXML Word document (.docx) from structured paragraphs & tables using `fflate`.
 */
export function buildDocxBytes(
  blocks: Array<{ type: "heading" | "paragraph" | "list" | "table"; text?: string; rows?: string[][] }>
): Uint8Array {
  const bodyParts: string[] = [];
  for (const b of blocks) {
    if (b.type === "table" && b.rows && b.rows.length > 0) {
      const trXml = b.rows
        .map(
          (row) =>
            `<w:tr>${row
              .map(
                (cell) =>
                  `<w:tc><w:p><w:r><w:t xml:space="preserve">${escXml(cell)}</w:t></w:r></w:p></w:tc>`
              )
              .join("")}</w:tr>`
        )
        .join("");
      bodyParts.push(`<w:tbl>${trXml}</w:tbl>`);
    } else if (b.text !== undefined) {
      const prefix = b.type === "list" ? "• " : "";
      const style = b.type === "heading" ? `<w:pPr><w:b/></w:pPr>` : "";
      bodyParts.push(
        `<w:p>${style}<w:r><w:t xml:space="preserve">${escXml(prefix + b.text)}</w:t></w:r></w:p>`
      );
    }
  }
  const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${bodyParts.join("")}<w:sectPr/></w:body>
</w:document>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  return zipSync({
    "[Content_Types].xml": enc(contentTypes),
    "_rels/.rels": enc(rels),
    "word/document.xml": enc(docXml),
  });
}

function colLetters(idx: number): string {
  let n = idx;
  let out = "";
  while (n >= 0) {
    out = String.fromCharCode((n % 26) + 65) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

/**
 * Builds a minimal, valid OOXML Excel workbook (.xlsx) from string rows using `fflate`.
 */
export function buildXlsxBytes(rows: string[][], sheetName = "Sheet1"): Uint8Array {
  const rowXml = rows
    .map(
      (row, rIdx) =>
        `<row r="${rIdx + 1}">${row
          .map(
            (cell, cIdx) =>
              `<c r="${colLetters(cIdx)}${rIdx + 1}" t="inlineStr"><is><t xml:space="preserve">${escXml(cell)}</t></is></c>`
          )
          .join("")}</row>`
    )
    .join("");

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${rowXml}</sheetData>
</worksheet>`;

  const wbXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="${escXml(sheetName.slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

  const wbRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;

  return zipSync({
    "[Content_Types].xml": enc(contentTypes),
    "_rels/.rels": enc(rels),
    "xl/workbook.xml": enc(wbXml),
    "xl/_rels/workbook.xml.rels": enc(wbRels),
    "xl/worksheets/sheet1.xml": enc(sheetXml),
  });
}

export function rowsToCsv(rows: string[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
          return cell;
        })
        .join(",")
    )
    .join("\n");
}
