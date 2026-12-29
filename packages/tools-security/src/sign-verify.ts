import forge from "node-forge";
import { PDFDocument, rgb } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { checkAborted, embedVietnameseFontFamily, sanitizeBaseName } from "@filedit/tools-pdf/shared";
import {
  signVerifyOptionsSchema,
  signVerifyToolDescriptor,
  type SignVerifyOptions,
} from "./sign-verify.meta";

export { signVerifyOptionsSchema, type SignVerifyOptions } from "./sign-verify.meta";

export const signVerifyPlugin = defineTool<SignVerifyOptions>({
  manifest: signVerifyToolDescriptor.manifest,
  options: signVerifyOptionsSchema,
  defaultOptions: signVerifyToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = signVerifyOptionsSchema.parse(rawOptions);
    const file = input[0];
    if (!file) throw new Error("Cần cung cấp 1 tệp PDF cần xác minh.");
    const bytes = await ctx.files.getBytes(file);
    const check = validateFileInput(bytes, ["application/pdf"], file.mime);
    if (!check.ok) throw new Error(check.error ?? "Tệp PDF không hợp lệ.");
    checkAborted(ctx.signal);

    const latin1 = new TextDecoder("latin1").decode(bytes);
    const brMatch = latin1.match(/\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/);
    const subFilterMatch = latin1.match(/\/SubFilter\s*\/([A-Za-z0-9._-]+)/);

    let signed = false;
    let valid = false;
    let documentModified = false;
    let signerCommonName = "";
    let issuerCommonName = "";
    let notAfter = "";
    let digestMatch = false;
    let signatureCryptValid = false;
    let revocationStatus: "skipped-offline" | "checked" | "unavailable" = "skipped-offline";
    let errorReason: string | undefined;

    if (brMatch) {
      signed = true;
      const b0 = Number(brMatch[1]);
      const l0 = Number(brMatch[2]);
      const b1 = Number(brMatch[3]);
      const l1 = Number(brMatch[4]);

      if (b0 !== 0 || b0 + l0 >= b1 || b1 + l1 !== bytes.length) {
        documentModified = true;
        errorReason = "Phát hiện dữ liệu thay đổi ngoài vùng /ByteRange sau khi ký.";
      } else {
        try {
          const hexRaw = latin1.slice(b0 + l0 + 1, b1 - 1).replace(/[^0-9A-Fa-f]/g, "");
          const derBytes = forge.util.hexToBytes(hexRaw);
          const asn1 = (
            forge.asn1.fromDer as unknown as (
              bytes: string,
              options?: { strict?: boolean; parseAllBytes?: boolean }
            ) => forge.asn1.Asn1
          )(derBytes, { parseAllBytes: false });
          const p7 = forge.pkcs7.messageFromAsn1(asn1) as unknown as {
            certificates: forge.pki.Certificate[];
            rawCapture: {
              authenticatedAttributes: forge.asn1.Asn1[];
              signature: string;
              digestAlgorithm: string;
              encryptedDigest?: string;
            };
          };
          const cert = p7.certificates?.[0];
          if (!cert) throw new Error("Không tìm thấy chứng thư người ký trong PKCS#7.");
          signerCommonName = (cert.subject.getField("CN")?.value as string) || "Unknown";
          issuerCommonName = (cert.issuer.getField("CN")?.value as string) || "Unknown";
          notAfter = cert.validity.notAfter.toISOString();

          // Compute SHA-256 over signed byte ranges
          const md = forge.md.sha256.create();
          const part1 = bytes.subarray(b0, b0 + l0);
          const part2 = bytes.subarray(b1, b1 + l1);
          const combined = new Uint8Array(part1.length + part2.length);
          combined.set(part1, 0);
          combined.set(part2, part1.length);
          let bin = "";
          for (let i = 0; i < combined.length; i += 0x8000) {
            bin += String.fromCharCode(...combined.subarray(i, i + 0x8000));
          }
          md.update(bin, "raw");
          const computedDigest = md.digest().getBytes();

          // Extract messageDigest attribute inside SignerInfo authenticatedAttributes
          const attrList = p7.rawCapture?.authenticatedAttributes ?? [];
          let embeddedDigest: string | null = null;
          for (const attr of attrList) {
            const vals = attr.value as forge.asn1.Asn1[];
            if (Array.isArray(vals) && vals.length >= 2) {
              const oid = forge.asn1.derToOid(vals[0]!.value as string);
              if (oid === forge.pki.oids.messageDigest) {
                const setNode = vals[1]!;
                const oct = Array.isArray(setNode.value) ? setNode.value[0] : null;
                if (oct && typeof oct.value === "string") embeddedDigest = oct.value;
              }
            }
          }

          digestMatch = embeddedDigest !== null && embeddedDigest === computedDigest;
          if (!digestMatch) {
            documentModified = true;
            errorReason = "Hash tài liệu KHÔNG khớp với chữ ký PKCS#7 (tài liệu đã bị chỉnh sửa!).";
          } else {
            // Verify RSA signature over DER-encoded SET OF authenticatedAttributes
            const sigBytes = p7.rawCapture?.signature;
            if (sigBytes && attrList.length > 0) {
              const attrSet = forge.asn1.create(
                forge.asn1.Class.UNIVERSAL,
                forge.asn1.Type.SET,
                true,
                attrList
              );
              const attrDer = forge.asn1.toDer(attrSet).getBytes();
              const attrMd = forge.md.sha256.create();
              attrMd.update(attrDer, "raw");
              const pubKey = cert.publicKey as forge.pki.rsa.PublicKey;
              signatureCryptValid = pubKey.verify(attrMd.digest().getBytes(), sigBytes);
            }
            valid = digestMatch && signatureCryptValid;
            if (!signatureCryptValid) {
              errorReason = "Chữ ký mật mã RSA không hợp lệ.";
            }
          }
        } catch (err) {
          errorReason = `Lỗi giải mã PKCS#7: ${err instanceof Error ? err.message : "invalid"}`;
        }
      }
    }

    if (opts.checkOnlineRevocation && signed) {
      // Online CRL/OCSP/eIDAS lookup only when explicitly opted in (Rule 3)
      revocationStatus = "unavailable";
    }

    const reportDoc = await PDFDocument.create();
    const { regular, bold } = await embedVietnameseFontFamily(reportDoc, "be-vietnam-pro", { subset: true });
    const p = reportDoc.addPage([595.28, 841.89]);
    p.drawText("Báo cáo Xác minh Chữ ký số — FILEdit", { x: 48, y: 785, size: 18, font: bold, color: rgb(0.11, 0.1, 0.09) });
    const rows = [
      `Tệp kiểm tra: ${file.name}`,
      `Trạng thái: ${!signed ? "KHÔNG CÓ CHỮ KÝ SỐ" : valid ? "HỢP LỆ — TÀI LIỆU NGUYÊN VẸN" : "KHÔNG HỢP LỆ / ĐÃ BỊ SỬA ĐỔI"}`,
      `SubFilter: ${subFilterMatch?.[1] ?? "N/A"}`,
      `Người ký (CN): ${signerCommonName || "N/A"}`,
      `Nhà cấp phát (Issuer): ${issuerCommonName || "N/A"}`,
      `Hạn chứng thư: ${notAfter || "N/A"}`,
      `Digest khớp: ${digestMatch ? "Có" : "Không"} | Chữ ký RSA hợp lệ: ${signatureCryptValid ? "Có" : "Không"}`,
      `Kiểm tra CRL/OCSP/eIDAS: ${revocationStatus}`,
      ...(errorReason ? [`Chi tiết lỗi: ${errorReason}`] : []),
    ];
    let ry = 740;
    for (const r of rows) {
      p.drawText(r, { x: 48, y: ry, size: 11.5, font: regular, color: rgb(0.18, 0.17, 0.16) });
      ry -= 24;
    }

    const outBytes = await reportDoc.save({ useObjectStreams: true });
    const ref = await ctx.files.put(`verify_report_${sanitizeBaseName(file.name)}.pdf`, "application/pdf", outBytes);

    return {
      outputs: [ref],
      summary: {
        vi: !signed
          ? "Tệp PDF chưa có chữ ký số."
          : valid
            ? `Chữ ký số HỢP LỆ bởi "${signerCommonName}" — tài liệu nguyên vẹn.`
            : `Chữ ký số KHÔNG HỢP LỆ: ${errorReason ?? "không xác minh được"}.`,
        en: !signed
          ? "PDF has no digital signature."
          : valid
            ? `Signature VALID by "${signerCommonName}" — document unmodified.`
            : `Signature INVALID: ${errorReason ?? "verification failed"}.`,
      },
      metadata: {
        kind: "sign.verify",
        signed,
        valid,
        documentModified,
        digestMatch,
        signatureCryptValid,
        signerCommonName,
        issuerCommonName,
        notAfter,
        revocationStatus,
        errorReason,
      },
    };
  },
});
