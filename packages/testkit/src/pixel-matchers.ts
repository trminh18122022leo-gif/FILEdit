import pixelmatch from "pixelmatch";
import sharp from "sharp";

export interface PixelMatchResult {
  diffPixels: number;
  totalPixels: number;
  diffRatio: number;
  width: number;
  height: number;
}

/**
 * Compare two PNG buffers (decoded via sharp/libvips) with pixelmatch.
 */
export async function expectPixelMatch(
  actualPng: Buffer | Uint8Array,
  goldenPng: Buffer | Uint8Array,
  maxDiffRatio = 0.005,
  threshold = 0.1
): Promise<PixelMatchResult> {
  const a = await sharp(Buffer.from(actualPng))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const b = await sharp(Buffer.from(goldenPng))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  if (a.info.width !== b.info.width || a.info.height !== b.info.height) {
    throw new Error(
      `Image dimension mismatch: actual ${a.info.width}x${a.info.height} vs golden ${b.info.width}x${b.info.height}`
    );
  }

  const diffPixels = pixelmatch(a.data, b.data, undefined, a.info.width, a.info.height, {
    threshold,
  });
  const totalPixels = a.info.width * a.info.height;
  const diffRatio = diffPixels / totalPixels;

  if (diffRatio > maxDiffRatio) {
    throw new Error(
      `Pixel diff ratio ${(diffRatio * 100).toFixed(3)}% (${diffPixels}/${totalPixels} px) exceeds threshold ${(maxDiffRatio * 100).toFixed(3)}%`
    );
  }

  return {
    diffPixels,
    totalPixels,
    diffRatio,
    width: a.info.width,
    height: a.info.height,
  };
}
