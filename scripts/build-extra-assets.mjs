import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const logoPath = path.join(root, "assets", "logo.svg");
const wideTilePath = path.join(root, "assets", "wide-tile.svg");
const desktopIconsDir = path.join(root, "apps", "desktop", "src-tauri", "icons");
const webPublicDir = path.join(root, "apps", "web", "public");

fs.mkdirSync(desktopIconsDir, { recursive: true });
fs.mkdirSync(webPublicDir, { recursive: true });

/**
 * Build a valid multi-resolution Windows/Web ICO file using PNG-in-ICO frames.
 */
function buildIco(pngBuffers) {
  const count = pngBuffers.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;

  for (const { size, buffer } of pngBuffers) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2); // color count
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(buffer.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += buffer.length;
  }

  return Buffer.concat([header, ...dirEntries, ...pngBuffers.map((p) => p.buffer)]);
}

async function assertDims(filePath, expectedW, expectedH) {
  const meta = await sharp(filePath).metadata();
  if (meta.width !== expectedW || meta.height !== expectedH) {
    throw new Error(
      `Dimension mismatch for ${filePath}: expected ${expectedW}x${expectedH}, got ${meta.width}x${meta.height}`
    );
  }
  const stat = fs.statSync(filePath);
  console.log(`  OK  ${path.relative(root, filePath)} (${meta.width}x${meta.height}, ${stat.size} B)`);
}

async function main() {
  console.log("Building extra PWA & MSIX visual assets via sharp (dynamic libvips)...");
  const logoBuf = fs.readFileSync(logoPath);
  // Note: assets/wide-tile.svg has PNG magic bytes; reading as Buffer lets sharp decode by signature.
  const wideTileBuf = fs.readFileSync(wideTilePath);

  // 1. MSIX Wide310x150Logo.png (exact 310x150, cover preserves aspect ratio 2.066:1)
  const wideOut = path.join(desktopIconsDir, "Wide310x150Logo.png");
  await sharp(wideTileBuf)
    .resize(310, 150, { fit: "cover", position: "centre" })
    .png({ compressionLevel: 9 })
    .toFile(wideOut);
  await assertDims(wideOut, 310, 150);

  // 2. Web icon-192.png & icon-512.png
  const icon192Out = path.join(webPublicDir, "icon-192.png");
  await sharp(logoBuf, { density: 288 })
    .resize(192, 192, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 })
    .toFile(icon192Out);
  await assertDims(icon192Out, 192, 192);

  const icon512Out = path.join(webPublicDir, "icon-512.png");
  await sharp(logoBuf, { density: 288 })
    .resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 })
    .toFile(icon512Out);
  await assertDims(icon512Out, 512, 512);

  // 3. icon-maskable-512.png (20% safe padding on every side, #141211 solid background)
  const innerSize = Math.round(512 * 0.6); // 307px -> ~102.5px padding each side (20%)
  const logoInner = await sharp(logoBuf, { density: 288 })
    .resize(innerSize, innerSize, { fit: "contain" })
    .png()
    .toBuffer();
  const maskableOut = path.join(webPublicDir, "icon-maskable-512.png");
  await sharp({
    create: {
      width: 512,
      height: 512,
      channels: 4,
      background: "#141211",
    },
  })
    .composite([{ input: logoInner, gravity: "centre" }])
    .png({ compressionLevel: 9 })
    .toFile(maskableOut);
  await assertDims(maskableOut, 512, 512);

  // 4. favicon.ico (16x16, 32x32, 48x48 multi-resolution ICO)
  const icoFrames = [];
  for (const size of [16, 32, 48]) {
    const buffer = await sharp(logoBuf, { density: 288 })
      .resize(size, size, { fit: "contain" })
      .png({ compressionLevel: 9 })
      .toBuffer();
    icoFrames.push({ size, buffer });
  }
  const faviconOut = path.join(webPublicDir, "favicon.ico");
  fs.writeFileSync(faviconOut, buildIco(icoFrames));
  console.log(`  OK  ${path.relative(root, faviconOut)} (16/32/48 ICO, ${fs.statSync(faviconOut).size} B)`);

  // 5. og-image.png (1200x630 editorial card)
  const ogLogo = await sharp(logoBuf, { density: 288 })
    .resize(220, 220, { fit: "contain" })
    .png()
    .toBuffer();
  const ogOverlaySvg = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
      <defs>
        <linearGradient id="ogBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#1E1C1A"/>
          <stop offset="100%" stop-color="#141312"/>
        </linearGradient>
      </defs>
      <rect width="1200" height="630" fill="url(#ogBg)"/>
      <rect x="0" y="0" width="1200" height="6" fill="#D97757"/>
      <rect x="64" y="64" width="1072" height="502" rx="28" fill="none" stroke="rgba(245,243,238,0.10)" stroke-width="2"/>
      <rect x="410" y="218" width="136" height="32" rx="16" fill="rgba(74,222,128,0.14)" stroke="rgba(74,222,128,0.45)"/>
      <circle cx="432" cy="234" r="5" fill="#4ADE80"/>
      <text x="448" y="239" font-family="Segoe UI, Arial, sans-serif" font-size="14" font-weight="600" fill="#4ADE80">LOCAL-FIRST</text>
      <text x="410" y="328" font-family="Segoe UI, Arial, sans-serif" font-size="88" font-weight="700" fill="#F5F3EE" letter-spacing="-2">FILEdit</text>
      <text x="410" y="384" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="400" fill="#B8B2A6">Private Document Studio — 100% Offline</text>
      <text x="410" y="428" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="500" fill="#D97757">PDF • Security AES-256 • OCR • Vietnamese First</text>
    </svg>
  `);
  const ogOut = path.join(webPublicDir, "og-image.png");
  await sharp(ogOverlaySvg)
    .composite([{ input: ogLogo, left: 136, top: 205 }])
    .png({ compressionLevel: 9 })
    .toFile(ogOut);
  await assertDims(ogOut, 1200, 630);

  console.log("All extra assets built and verified.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
