import forge from "node-forge";
import {
  PDFArray,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFString,
  rgb,
} from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { checkAborted, embedVietnameseFontFamily, sanitizeBaseName } from "@filedit/tools-pdf/shared";
import {
  signDigitalOptionsSchema,
  signDigitalToolDescriptor,
  type SignDigitalOptions,
} from "./sign-digital.meta";

export { signDigitalOptionsSchema, type SignDigitalOptions } from "./sign-digital.meta";

const SIG_PLACEHOLDER_BYTES = 4096; // 8192 hex chars — plenty for RSA-2048/4096 PKCS#7 detached

function findSubarray(haystack: Uint8Array, needle: Uint8Array, fromIndex = 0): number {
  outer: for (let i = fromIndex; i <= haystack.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
}

function pdfDateNow(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `D:${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

export const signDigitalPlugin = defineTool<SignDigitalOptions>({
  manifest: signDigitalToolDescriptor.manifest,
  options: signDigitalOptionsSchema,
  defaultOptions: signDigitalToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = signDigitalOptionsSchema.parse(rawOptions);
    const pdfFile = input.find((f) => f.mime === "application/pdf" || f.name.toLowerCase().endsWith(".pdf"));
    if (!pdfFile) throw new Error("Cần cung cấp 1 tệp PDF để ký số.");
    const pdfBytes = await ctx.files.getBytes(pdfFile);
    const check = validateFileInput(pdfBytes, ["application/pdf"], pdfFile.mime);
    if (!check.ok) throw new Error(check.error ?? "Tệp PDF không hợp lệ.");
    checkAborted(ctx.signal);

    // Load PKCS#12 strictly in memory (never written to disk or logged — Rule 6)
    const p12File = input.find((f) => /\.(p12|pfx)$/i.test(f.name) || f.mime === "application/x-pkcs12");
    let p12Bytes: Uint8Array;
    if (p12File) {
      p12Bytes = await ctx.files.getBytes(p12File);
    } else if (opts.p12Base64.trim()) {
      const b64 = opts.p12Base64.trim().replace(/^data:[^,]+,/, "");
      p12Bytes =
        typeof Buffer !== "undefined"
          ? new Uint8Array(Buffer.from(b64, "base64"))
          : Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    } else {
      throw new Error("Cần cung cấp tệp chứng thư .p12/.pfx để ký số.");
    }

    const p12Der = forge.util.createBuffer(
      Array.from(p12Bytes, (b) => String.fromCharCode(b)).join(""),
      "raw"
    );
    let privateKey: forge.pki.rsa.PrivateKey;
    let certificate: forge.pki.Certificate;
    let extraCerts: forge.pki.Certificate[] = [];

    try {
      const asn1 = forge.asn1.fromDer(p12Der);
      const p12 = forge.pkcs12.pkcs12FromAsn1(asn1, opts.password);
      const pkcs8Oid = forge.pki.oids.pkcs8ShroudedKeyBag ?? "1.2.840.113549.1.12.10.1.2";
      const keyBagOid = forge.pki.oids.keyBag ?? "1.2.840.113549.1.12.10.1.1";
      const certBagOid = forge.pki.oids.certBag ?? "1.2.840.113549.1.12.10.1.3";
      const keyBags =
        p12.getBags({ bagType: pkcs8Oid })[pkcs8Oid] ??
        p12.getBags({ bagType: keyBagOid })[keyBagOid] ??
        [];
      const certBags = p12.getBags({ bagType: certBagOid })[certBagOid] ?? [];
      const foundKey = keyBags.find((b: forge.pkcs12.Bag) => Boolean(b.key))?.key as
        | forge.pki.rsa.PrivateKey
        | undefined;
      const certs = certBags
        .map((b: forge.pkcs12.Bag) => b.cert)
        .filter((c: forge.pki.Certificate | undefined): c is forge.pki.Certificate => Boolean(c));
      if (!foundKey || certs.length === 0) {
        throw new Error("Chứng thư .p12/.pfx thiếu khóa riêng hoặc chứng thư công khai.");
      }
      privateKey = foundKey;
      certificate = certs[0]!;
      extraCerts = certs.slice(1);
    } catch (err) {
      throw new Error(
        `Không mở được chứng thư .p12/.pfx (kiểm tra mật khẩu): ${err instanceof Error ? err.message : "lỗi"}`
      );
    }

    const cnAttr = certificate.subject.getField("CN");
    const displaySigner = opts.signerName.trim() || (cnAttr?.value as string) || "Người ký số";

    const pdfDoc = await PDFDocument.load(pdfBytes, { updateMetadata: false });
    const page = pdfDoc.getPage(Math.min(Math.max(0, opts.pageNumber - 1), pdfDoc.getPageCount() - 1));
    const { regular, bold } = await embedVietnameseFontFamily(pdfDoc, "be-vietnam-pro", { subset: true });

    // Visual signature card
    const sx = 42;
    const sy = 40;
    const sw = 240;
    const sh = 66;
    page.drawRectangle({
      x: sx,
      y: sy,
      width: sw,
      height: sh,
      color: rgb(0.98, 0.97, 0.95),
      borderColor: rgb(0.85, 0.47, 0.34),
      borderWidth: 1.5,
    });
    page.drawText(`Đã ký số bởi: ${displaySigner}`, { x: sx + 8, y: sy + 46, size: 9, font: bold, color: rgb(0.11, 0.1, 0.09) });
    page.drawText(`Lý do: ${opts.reason}`, { x: sx + 8, y: sy + 30, size: 8, font: regular, color: rgb(0.28, 0.25, 0.23) });
    page.drawText(`Địa điểm: ${opts.location} • ${new Date().toISOString().slice(0, 10)}`, {
      x: sx + 8,
      y: sy + 14,
      size: 7.5,
      font: regular,
      color: rgb(0.4, 0.37, 0.35),
    });

    // Embed ISO 32000-1 /Type /Sig dictionary with fixed-width ByteRange & Contents placeholder
    const placeholderHex = "0".repeat(SIG_PLACEHOLDER_BYTES * 2);
    const sigDict = pdfDoc.context.obj({
      Type: PDFName.of("Sig"),
      Filter: PDFName.of("Adobe.PPKLite"),
      SubFilter: PDFName.of("adbe.pkcs7.detached"),
      Name: PDFHexString.fromText(displaySigner),
      Reason: PDFHexString.fromText(opts.reason),
      Location: PDFHexString.fromText(opts.location),
      M: PDFString.of(pdfDateNow()),
      ByteRange: [
        PDFNumber.of(0),
        PDFNumber.of(1000000000),
        PDFNumber.of(1000000000),
        PDFNumber.of(1000000000),
      ],
      Contents: PDFHexString.of(placeholderHex),
    });
    const sigRef = pdfDoc.context.register(sigDict);

    const widgetDict = pdfDoc.context.obj({
      Type: PDFName.of("Annot"),
      Subtype: PDFName.of("Widget"),
      FT: PDFName.of("Sig"),
      T: PDFString.of("FILEditDigitalSignature1"),
      V: sigRef,
      P: page.ref,
      Rect: [PDFNumber.of(sx), PDFNumber.of(sy), PDFNumber.of(sx + sw), PDFNumber.of(sy + sh)],
      F: PDFNumber.of(132),
    });
    const widgetRef = pdfDoc.context.register(widgetDict);

    const annots = page.node.lookup(PDFName.of("Annots"));
    if (annots instanceof PDFArray) annots.push(widgetRef);
    else page.node.set(PDFName.of("Annots"), pdfDoc.context.obj([widgetRef]));

    let acroForm = pdfDoc.catalog.lookup(PDFName.of("AcroForm"));
    if (!acroForm || typeof (acroForm as { set?: unknown }).set !== "function") {
      acroForm = pdfDoc.context.obj({ Fields: [widgetRef], SigFlags: PDFNumber.of(3) });
      pdfDoc.catalog.set(PDFName.of("AcroForm"), acroForm);
    } else {
      const af = acroForm as unknown as {
        lookup: (k: PDFName) => unknown;
        set: (k: PDFName, v: unknown) => void;
      };
      af.set(PDFName.of("SigFlags"), PDFNumber.of(3));
      const existingFields = af.lookup(PDFName.of("Fields"));
      if (existingFields instanceof PDFArray) existingFields.push(widgetRef);
      else af.set(PDFName.of("Fields"), pdfDoc.context.obj([widgetRef]));
    }

    const rawPdf = await pdfDoc.save({ useObjectStreams: false });
    const pdfBuf = new Uint8Array(rawPdf);
    const enc = new TextEncoder();

    const markerStart = findSubarray(pdfBuf, enc.encode(`<${placeholderHex.slice(0, 64)}`));
    if (markerStart === -1) {
      throw new Error("Không tìm thấy vùng /Contents placeholder để chèn chữ ký số.");
    }
    const markerEnd = findSubarray(pdfBuf, enc.encode(">"), markerStart);
    if (markerEnd === -1) {
      throw new Error("Không tìm thấy kết thúc /Contents placeholder.");
    }

    const brNeedle = enc.encode("/ByteRange [ 0 1000000000 1000000000 1000000000 ]");
    let brPos = findSubarray(pdfBuf, brNeedle);
    let brLen = brNeedle.length;
    if (brPos === -1) {
      const altNeedle = enc.encode("/ByteRange[0 1000000000 1000000000 1000000000]");
      brPos = findSubarray(pdfBuf, altNeedle);
      brLen = altNeedle.length;
    }
    if (brPos === -1) {
      throw new Error("Không tìm thấy /ByteRange placeholder.");
    }

    const offset1 = markerStart;
    const offset2 = markerEnd + 1;
    const len2 = pdfBuf.length - offset2;
    const realBr = `/ByteRange [ 0 ${offset1} ${offset2} ${len2} ]`.padEnd(brLen, " ");
    pdfBuf.set(enc.encode(realBr), brPos);

    // Hash signed byte ranges [0..offset1] + [offset2..end] via PKCS#7 detached CMS
    const p7 = forge.pkcs7.createSignedData();
    const part1 = pdfBuf.subarray(0, offset1);
    const part2 = pdfBuf.subarray(offset2);
    const combined = new Uint8Array(part1.length + part2.length);
    combined.set(part1, 0);
    combined.set(part2, part1.length);
    let binaryStr = "";
    const chunk = 0x8000;
    for (let i = 0; i < combined.length; i += chunk) {
      binaryStr += String.fromCharCode(...combined.subarray(i, i + chunk));
    }
    p7.content = forge.util.createBuffer(binaryStr, "raw");
    p7.addCertificate(certificate);
    for (const c of extraCerts) p7.addCertificate(c);
    p7.addSigner({
      key: privateKey,
      certificate,
      digestAlgorithm: forge.pki.oids.sha256 ?? "2.16.840.1.101.3.4.2.1",
      authenticatedAttributes: [
        { type: forge.pki.oids.contentType ?? "1.2.840.113549.1.9.3", value: forge.pki.oids.data ?? "1.2.840.113549.1.7.1" },
        { type: forge.pki.oids.messageDigest ?? "1.2.840.113549.1.9.4" },
        { type: forge.pki.oids.signingTime ?? "1.2.840.113549.1.9.5", value: new Date().toISOString() },
      ],
    });
    p7.sign({ detached: true });

    const derBytes = forge.asn1.toDer(p7.toAsn1()).getBytes();
    const hexSig = forge.util.bytesToHex(derBytes).toUpperCase();
    const maxHexLen = markerEnd - markerStart - 1;
    if (hexSig.length > maxHexLen) {
      throw new Error(`Chữ ký PKCS#7 (${hexSig.length} hex) vượt vùng chứa (${maxHexLen}).`);
    }
    pdfBuf.set(enc.encode(hexSig.padEnd(maxHexLen, "0")), markerStart + 1);

    const outName = `signed_${sanitizeBaseName(pdfFile.name)}.pdf`;
    const ref = await ctx.files.put(outName, "application/pdf", pdfBuf);

    return {
      outputs: [ref],
      summary: {
        vi: `Đã ký số PKCS#7 detached thành công bởi "${displaySigner}" (khóa riêng chỉ giữ trong RAM).`,
        en: `Signed PDF with detached PKCS#7 signature by "${displaySigner}" (in-memory only).`,
      },
      metadata: {
        kind: "sign.digital",
        signerName: displaySigner,
        subFilter: "adbe.pkcs7.detached",
        byteRange: [0, offset1, offset2, len2],
        signatureBytes: derBytes.length,
      },
    };
  },
});
