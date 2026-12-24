import type { ToolDescriptor } from "@filedit/plugin-sdk";
import { img2pdfToolDescriptor } from "./img2pdf.meta";
import { md2pdfToolDescriptor } from "./md2pdf.meta";
import { pdf2imgToolDescriptor } from "./pdf2img.meta";
import { txt2pdfToolDescriptor } from "./txt2pdf.meta";
import { xps2pdfToolDescriptor } from "./xps2pdf.meta";

export { img2pdfToolDescriptor, img2pdfOptionsSchema, type Img2PdfOptions } from "./img2pdf.meta";
export { pdf2imgToolDescriptor, pdf2imgOptionsSchema, type Pdf2ImgOptions } from "./pdf2img.meta";
export { xps2pdfToolDescriptor, xps2pdfOptionsSchema, type Xps2PdfOptions } from "./xps2pdf.meta";
export { txt2pdfToolDescriptor, txt2pdfOptionsSchema, type Txt2PdfOptions } from "./txt2pdf.meta";
export { md2pdfToolDescriptor, md2pdfOptionsSchema, type Md2PdfOptions } from "./md2pdf.meta";

export const convertToolDescriptors: ReadonlyArray<ToolDescriptor<unknown>> = [
  img2pdfToolDescriptor as ToolDescriptor<unknown>,
  pdf2imgToolDescriptor as ToolDescriptor<unknown>,
  xps2pdfToolDescriptor as ToolDescriptor<unknown>,
  txt2pdfToolDescriptor as ToolDescriptor<unknown>,
  md2pdfToolDescriptor as ToolDescriptor<unknown>,
];
