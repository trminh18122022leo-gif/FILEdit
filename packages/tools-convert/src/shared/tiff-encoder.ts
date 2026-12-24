export interface TiffPageInput {
  width: number;
  height: number;
  /** RGB (3 bytes/px) for 24bit, Gray (1 byte/px) for 8bit, packed MSB-first for 1bit */
  data: Uint8Array;
  colorDepth: "24bit" | "8bit" | "1bit";
  dpi?: number;
}

/**
 * Pure-JS Baseline TIFF 6.0 multi-page encoder (little-endian "II", uncompressed strips, chained IFDs).
 * Compatible with Windows Photos, Sharp/libvips, ImageMagick, and fax/archival viewers.
 */
export function encodeMultiPageTiff(pages: ReadonlyArray<TiffPageInput>): Uint8Array {
  if (pages.length === 0) throw new Error("Cần ít nhất 1 trang để tạo tệp TIFF đa trang.");

  // Pre-build chunks: 8-byte header + [imageData + ifd + rationalRes] per page
  const chunks: Uint8Array[] = [];
  let cursor = 8;

  const header = new Uint8Array(8);
  const hv = new DataView(header.buffer);
  header[0] = 0x49; // 'I'
  header[1] = 0x49; // 'I'
  hv.setUint16(2, 42, true);
  // First IFD offset patched later
  chunks.push(header);

  const ifdOffsets: number[] = [];
  const ifdViews: DataView[] = [];

  for (let i = 0; i < pages.length; i++) {
    const p = pages[i]!;
    const dpi = Math.round(p.dpi ?? 150);

    // 1. Pixel data
    const stripOffset = cursor;
    const stripByteCount = p.data.byteLength;
    chunks.push(p.data);
    cursor += stripByteCount;
    if (cursor % 2 === 1) {
      chunks.push(new Uint8Array(1));
      cursor += 1;
    }

    // 2. X/Y resolution rationals (16 bytes)
    const xResOffset = cursor;
    const resBuf = new Uint8Array(16);
    const rv = new DataView(resBuf.buffer);
    rv.setUint32(0, dpi, true);
    rv.setUint32(4, 1, true);
    rv.setUint32(8, dpi, true);
    rv.setUint32(12, 1, true);
    chunks.push(resBuf);
    cursor += 16;

    // 3. BitsPerSample array for 24-bit (6 bytes)
    let bpsOffset = 0;
    if (p.colorDepth === "24bit") {
      bpsOffset = cursor;
      const bps = new Uint8Array(6);
      const bv = new DataView(bps.buffer);
      bv.setUint16(0, 8, true);
      bv.setUint16(2, 8, true);
      bv.setUint16(4, 8, true);
      chunks.push(bps);
      cursor += 6;
    }

    // 4. IFD
    const numEntries = 11;
    const ifdSize = 2 + numEntries * 12 + 4;
    const ifdBuf = new Uint8Array(ifdSize);
    const iv = new DataView(ifdBuf.buffer);
    ifdOffsets.push(cursor);
    ifdViews.push(iv);

    iv.setUint16(0, numEntries, true);
    let pos = 2;
    const writeEntry = (tag: number, type: number, count: number, val: number) => {
      iv.setUint16(pos, tag, true);
      iv.setUint16(pos + 2, type, true);
      iv.setUint32(pos + 4, count, true);
      if (type === 3 && count === 1) {
        iv.setUint16(pos + 8, val, true);
        iv.setUint16(pos + 10, 0, true);
      } else {
        iv.setUint32(pos + 8, val, true);
      }
      pos += 12;
    };

    const samplesPerPixel = p.colorDepth === "24bit" ? 3 : 1;
    const photometric = p.colorDepth === "24bit" ? 2 : 1; // 2=RGB, 1=BlackIsZero (1=white)

    // Tags must be sorted in ascending tag ID order (TIFF 6.0 spec)
    writeEntry(256, 4, 1, p.width); // ImageWidth
    writeEntry(257, 4, 1, p.height); // ImageLength
    if (p.colorDepth === "24bit") {
      writeEntry(258, 3, 3, bpsOffset); // BitsPerSample
    } else {
      writeEntry(258, 3, 1, p.colorDepth === "8bit" ? 8 : 1);
    }
    writeEntry(259, 3, 1, 1); // Compression = None
    writeEntry(262, 3, 1, photometric); // PhotometricInterpretation
    writeEntry(273, 4, 1, stripOffset); // StripOffsets
    writeEntry(277, 3, 1, samplesPerPixel); // SamplesPerPixel
    writeEntry(278, 4, 1, p.height); // RowsPerStrip
    writeEntry(279, 4, 1, stripByteCount); // StripByteCounts
    writeEntry(282, 5, 1, xResOffset); // XResolution
    writeEntry(283, 5, 1, xResOffset + 8); // YResolution

    // Next IFD pointer patched after loop
    iv.setUint32(pos, 0, true);
    chunks.push(ifdBuf);
    cursor += ifdSize;
  }

  hv.setUint32(4, ifdOffsets[0]!, true);
  for (let i = 0; i < ifdViews.length - 1; i++) {
    ifdViews[i]!.setUint32(2 + 11 * 12, ifdOffsets[i + 1]!, true);
  }

  const out = new Uint8Array(cursor);
  let off = 0;
  for (const ch of chunks) {
    out.set(ch, off);
    off += ch.byteLength;
  }
  return out;
}
