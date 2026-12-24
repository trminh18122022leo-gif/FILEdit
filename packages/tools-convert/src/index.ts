import { img2pdfPlugin } from "./img2pdf";
import { md2pdfPlugin } from "./md2pdf";
import { pdf2imgPlugin } from "./pdf2img";
import { txt2pdfPlugin } from "./txt2pdf";
import { xps2pdfPlugin } from "./xps2pdf";

export { img2pdfPlugin, img2pdfOptionsSchema, type Img2PdfOptions } from "./img2pdf";
export { pdf2imgPlugin, pdf2imgOptionsSchema, type Pdf2ImgOptions } from "./pdf2img";
export { xps2pdfPlugin, xps2pdfOptionsSchema, type Xps2PdfOptions } from "./xps2pdf";
export { txt2pdfPlugin, txt2pdfOptionsSchema, type Txt2PdfOptions } from "./txt2pdf";
export { md2pdfPlugin, md2pdfOptionsSchema, type Md2PdfOptions } from "./md2pdf";

export const convertPlugins = [
  img2pdfPlugin,
  pdf2imgPlugin,
  xps2pdfPlugin,
  txt2pdfPlugin,
  md2pdfPlugin,
];
