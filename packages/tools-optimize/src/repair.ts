import { PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { checkAborted, sanitizeBaseName } from "@filedit/tools-pdf/shared";
import { repairOptionsSchema, repairToolDescriptor, type RepairOptions } from "./repair.meta";
import { runQpdf } from "./shared/qpdf";

export { repairOptionsSchema, type RepairOptions } from "./repair.meta";

interface ScannedObject {
  num: number;
  gen: number;
  body: string;
  rawBody: Uint8Array;
}

function bytesToLatin1(bytes: Uint8Array): string {
  const chunk = 8192;
  let out = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.subarray(i, Math.min(bytes.length, i + chunk));
    out += String.fromCharCode(...slice);
  }
  return out;
}

function latin1ToBytes(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((s, c) => s + c.byteLength, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.byteLength;
  }
  return out;
}

/**
 * Reconstructs a valid PDF with fresh xref/trailer/Catalog/Pages from surviving indirect objects.
 * Handles truncated PDFs (missing trailer, Catalog, or trailing Content/Font streams).
 */
function rebuildTruncatedPdf(bytes: Uint8Array): { rebuilt: Uint8Array; recoveredPages: number } | null {
  const text = bytesToLatin1(bytes);
  const objHeaderRe = /(\d+)\s+(\d+)\s+obj\b/g;
  const scanned: ScannedObject[] = [];
  const presentNums = new Set<number>();

  let m: RegExpExecArray | null;
  while ((m = objHeaderRe.exec(text)) !== null) {
    const num = Number.parseInt(m[1]!, 10);
    const gen = Number.parseInt(m[2]!, 10);
    const bodyStart = m.index + m[0].length;
    const endIdx = text.indexOf("endobj", bodyStart);
    if (endIdx === -1) {
      // Truncated trailing object — stop scanning
      break;
    }
    const body = text.slice(bodyStart, endIdx).trim();
    if (!body) continue;
    scanned.push({ num, gen, body, rawBody: bytes.subarray(bodyStart, endIdx) });
    presentNums.add(num);
  }

  if (scanned.length === 0) return null;

  // Locate surviving /Type /Page objects (excluding /Type /Pages)
  const pageObjs = scanned.filter((o) => /\/Type\s*\/Page\b(?!s)/.test(o.body));
  if (pageObjs.length === 0) return null;

  const maxExisting = Math.max(...scanned.map((o) => o.num));
  const pagesObjNum = maxExisting + 1;
  const catalogObjNum = maxExisting + 2;

  const sanitizedObjects = new Map<number, Uint8Array>();

  for (const o of scanned) {
    // Skip broken /Catalog or /Pages trees; we synthesize fresh ones pointing to surviving pages
    if (/\/Type\s*\/Catalog\b/.test(o.body) || /\/Type\s*\/Pages\b/.test(o.body)) {
      continue;
    }
    const isPage = /\/Type\s*\/Page\b(?!s)/.test(o.body);
    if (isPage) {
      let pageDict = o.body;
      // Rewrite /Parent to point to our fresh /Pages tree
      if (/\/Parent\s+\d+\s+\d+\s+R/.test(pageDict)) {
        pageDict = pageDict.replace(/\/Parent\s+\d+\s+\d+\s+R/, `/Parent ${pagesObjNum} 0 R`);
      } else {
        pageDict = pageDict.replace(/>>\s*$/, ` /Parent ${pagesObjNum} 0 R >>`);
      }
      // Remove dangling /Contents ref if referenced object was truncated
      pageDict = pageDict.replace(/\/Contents\s+(\d+)\s+\d+\s+R/g, (full, refNum: string) =>
        presentNums.has(Number.parseInt(refNum, 10)) ? full : ""
      );
      // Ensure valid /MediaBox exists
      if (!/\/MediaBox\s*\[/.test(pageDict)) {
        pageDict = pageDict.replace(/>>\s*$/, " /MediaBox [ 0 0 595.28 841.89 ] >>");
      }
      sanitizedObjects.set(o.num, latin1ToBytes(`\n${pageDict}\n`));
    } else {
      sanitizedObjects.set(o.num, o.rawBody);
    }
  }

  const kidsRef = pageObjs.map((p) => `${p.num} 0 R`).join(" ");
  sanitizedObjects.set(
    pagesObjNum,
    latin1ToBytes(`\n<< /Type /Pages /Kids [ ${kidsRef} ] /Count ${pageObjs.length} >>\n`)
  );
  sanitizedObjects.set(
    catalogObjNum,
    latin1ToBytes(`\n<< /Type /Catalog /Pages ${pagesObjNum} 0 R >>\n`)
  );

  // Assemble PDF with exact byte-offset xref table
  const parts: Uint8Array[] = [latin1ToBytes("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")];
  let offset = parts[0]!.byteLength;
  const maxId = catalogObjNum;
  const offsets = new Array<number>(maxId + 1).fill(0);

  for (let id = 1; id <= maxId; id++) {
    const bodyBytes = sanitizedObjects.get(id);
    if (!bodyBytes) continue;
    offsets[id] = offset;
    const head = latin1ToBytes(`${id} 0 obj`);
    const tail = latin1ToBytes("endobj\n");
    parts.push(head, bodyBytes, tail);
    offset += head.byteLength + bodyBytes.byteLength + tail.byteLength;
  }

  const xrefStart = offset;
  const xrefLines = [`xref\n0 ${maxId + 1}\n0000000000 65535 f \n`];
  for (let id = 1; id <= maxId; id++) {
    const off = offsets[id] ?? 0;
    xrefLines.push(
      off > 0 ? `${String(off).padStart(10, "0")} 00000 n \n` : "0000000000 65535 f \n"
    );
  }
  const trailer =
    `trailer\n<< /Size ${maxId + 1} /Root ${catalogObjNum} 0 R >>\n` +
    `startxref\n${xrefStart}\n%%EOF\n`;
  parts.push(latin1ToBytes(xrefLines.join("") + trailer));

  return { rebuilt: concatBytes(parts), recoveredPages: pageObjs.length };
}

export const repairPdfPlugin = defineTool<RepairOptions>({
  ...repairToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF bị hỏng để khôi phục.");
    const opts = repairOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    let finalBytes: Uint8Array | null = null;
    let method = "qpdf-direct";
    const warnings: string[] = [];

    // Stage 1: direct qpdf-wasm xref/stream recovery
    ctx.progress({ percent: 25, message: "Đang thử sửa bảng xref bằng qpdf-wasm..." });
    const stage1 = await runQpdf(bytes, (inPath, outPath) => [
      "--warning-exit-0",
      "--",
      inPath,
      outPath,
    ]);
    if ((stage1.exitCode === 0 || stage1.exitCode === 3) && stage1.output && stage1.output.byteLength > 0) {
      finalBytes = stage1.output;
      if (stage1.stderr) {
        warnings.push("Đã sửa tự động cấu trúc bảng xref/stream bị lệch.");
      }
    }

    // Stage 2: structural object scan & trailer/Catalog reconstruction (handles truncated files!)
    if (!finalBytes && opts.aggressiveRebuild) {
      checkAborted(ctx.signal);
      ctx.progress({ percent: 55, message: "Đang tái dựng các đối tượng PDF còn nguyên..." });
      const rebuilt = rebuildTruncatedPdf(bytes);
      if (rebuilt) {
        method = "structural-rebuild";
        warnings.push(
          `Tệp gốc bị cắt cụt/thiếu trailer. Đã tái dựng cấu trúc hợp lệ với ${rebuilt.recoveredPages} trang còn lại.`
        );
        // Normalize rebuilt PDF through qpdf-wasm so cross-reference & streams are spotless
        const norm = await runQpdf(rebuilt.rebuilt, (inPath, outPath) => [
          "--warning-exit-0",
          "--",
          inPath,
          outPath,
        ]);
        finalBytes =
          (norm.exitCode === 0 || norm.exitCode === 3) && norm.output && norm.output.byteLength > 0
            ? norm.output
            : rebuilt.rebuilt;
      }
    }

    // Stage 3: pdf-lib lenient fallback
    if (!finalBytes) {
      checkAborted(ctx.signal);
      ctx.progress({ percent: 75, message: "Đang thử khôi phục bằng pdf-lib..." });
      try {
        const doc = await PDFDocument.load(bytes, {
          ignoreEncryption: true,
          throwOnInvalidObject: false,
        });
        if (doc.getPageCount() > 0) {
          finalBytes = await doc.save();
          method = "pdf-lib-fallback";
        }
      } catch {
        // leave null
      }
    }

    if (!finalBytes) {
      throw new Error(
        "Không thể khôi phục tệp PDF này vì dữ liệu đã bị hư hỏng hoặc mất toàn bộ đối tượng trang."
      );
    }

    // Final count check
    let pageCount = 0;
    try {
      const verifyDoc = await PDFDocument.load(finalBytes, { ignoreEncryption: true });
      pageCount = verifyDoc.getPageCount();
    } catch {
      pageCount = 0;
    }

    const outRef = await ctx.files.put(
      `${sanitizeBaseName(ref.name)}-repaired.pdf`,
      "application/pdf",
      finalBytes
    );
    ctx.progress({ percent: 100, message: "Hoàn tất khôi phục" });
    return {
      outputs: [outRef],
      warnings: warnings.length > 0 ? warnings : undefined,
      summary: {
        vi: `Đã khôi phục PDF thành công (${pageCount} trang, phương thức: ${method}).`,
        en: `Repaired PDF successfully (${pageCount} page(s), method: ${method}).`,
      },
      metadata: { method, pageCount, originalBytes: bytes.byteLength, repairedBytes: finalBytes.byteLength },
    };
  },
});
