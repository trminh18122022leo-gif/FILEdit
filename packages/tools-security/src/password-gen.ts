import { defineTool } from "@filedit/plugin-sdk";
import {
  passwordGenOptionsSchema,
  passwordGenToolDescriptor,
  type PasswordGenOptions,
} from "./password-gen.meta";

export { passwordGenOptionsSchema, type PasswordGenOptions } from "./password-gen.meta";

const WORD_LIST = [
  "an", "bao", "binh", "can", "cay", "cham", "chinh", "chuan", "co", "cong",
  "cung", "dai", "dan", "dat", "dep", "dinh", "doc", "dong", "duong", "duy",
  "gia", "giang", "gio", "giu", "goc", "hai", "hanh", "hoa", "hoang", "hoi",
  "hop", "hung", "huong", "khang", "khanh", "khoa", "khoi", "kien", "kim", "ky",
  "lam", "lan", "lap", "le", "lien", "linh", "long", "luong", "ly", "mai",
  "manh", "minh", "moc", "mua", "nam", "ngan", "ngoc", "nguyen", "nhat", "nhip",
  "nui", "phong", "phuc", "phuong", "quang", "quyen", "rang", "rung", "sang", "sao",
  "sen", "song", "suoi", "tam", "tan", "thanh", "thao", "thien", "thinh", "tho",
  "thong", "thu", "thuan", "thuy", "tien", "tin", "toan", "trang", "tri", "trinh",
  "trong", "truc", "trung", "tu", "tuan", "tuyet", "van", "vien", "viet", "vinh",
];

/**
 * Unbiased uniform random integer in [0, max) using WebCrypto `getRandomValues` rejection sampling.
 */
function secureRandomInt(max: number): number {
  if (max <= 0) throw new Error("Invalid max range");
  const limit = Math.floor(0xffffffff / max) * max;
  const buf = new Uint32Array(1);
  while (true) {
    globalThis.crypto.getRandomValues(buf);
    const val = buf[0]!;
    if (val < limit) return val % max;
  }
}

export const passwordGenPlugin = defineTool<PasswordGenOptions>({
  ...passwordGenToolDescriptor,
  async run(ctx, _input, options) {
    if (ctx.signal.aborted) throw new DOMException("Tác vụ đã bị hủy.", "AbortError");
    const opts = passwordGenOptionsSchema.parse(options);
    const passwords: string[] = [];
    let entropyBits = 0;

    if (opts.mode === "passphrase") {
      const wordsCount = Math.max(4, Math.min(12, opts.length > 12 ? 5 : opts.length));
      for (let i = 0; i < opts.count; i++) {
        const picked: string[] = [];
        for (let w = 0; w < wordsCount; w++) {
          picked.push(WORD_LIST[secureRandomInt(WORD_LIST.length)]!);
        }
        passwords.push(`${picked.join("-")}-${secureRandomInt(90) + 10}`);
      }
      entropyBits = Math.round(wordsCount * Math.log2(WORD_LIST.length) + Math.log2(90));
    } else {
      let charset = "";
      if (opts.includeUpper) charset += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
      if (opts.includeLower) charset += "abcdefghijklmnopqrstuvwxyz";
      if (opts.includeDigits) charset += "0123456789";
      if (opts.includeSymbols) charset += "!@#$%^&*()-_=+[]{}:;,.?";
      if (opts.excludeAmbiguous) {
        charset = charset.replace(/[O0Il1]/g, "");
      }
      if (charset.length < 4) {
        throw new Error("Vui lòng bật ít nhất 1 nhóm ký tự để tạo mật khẩu mạnh.");
      }

      for (let i = 0; i < opts.count; i++) {
        let pw = "";
        for (let c = 0; c < opts.length; c++) {
          pw += charset[secureRandomInt(charset.length)];
        }
        passwords.push(pw);
      }
      entropyBits = Math.round(opts.length * Math.log2(charset.length));
    }

    const outBytes = new TextEncoder().encode(passwords.join("\n") + "\n");
    const outRef = await ctx.files.put("filedit-passwords.txt", "text/plain", outBytes);
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã tạo ${passwords.length} mật khẩu ngoại tuyến (~${entropyBits} bit entropy).`,
        en: `Generated ${passwords.length} offline password(s) (~${entropyBits} bits entropy).`,
      },
      metadata: {
        kind: "password-gen",
        passwords,
        entropyBits,
        mode: opts.mode,
      },
    };
  },
});
