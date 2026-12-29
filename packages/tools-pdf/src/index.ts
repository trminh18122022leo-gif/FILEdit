import { assemblePdfPlugin } from "./assemble";
import { bookletPdfPlugin } from "./booklet";
import { bookmarksPdfPlugin } from "./bookmarks";
import { cardMakerPlugin } from "./card-maker";
import { pdfComparePlugin } from "./compare";
import { pdfCopyContentPlugin } from "./copy-content";
import { cropPdfPlugin } from "./crop";
import { editAnnotatePlugin } from "./edit-annotate";
import { editEditorPlugin } from "./edit-editor";
import { editTextReplacePlugin } from "./edit-text-replace";
import { extractImagesPlugin } from "./extract-images";
import { extractPagesPlugin } from "./extract-pages";
import { pdfExtractTablesPlugin } from "./extract-tables";
import { pdfExtractTextPlugin } from "./extract-text";
import { formsCreatePlugin } from "./forms-create";
import { formsDetectPlugin } from "./forms-detect";
import { formsFillPlugin } from "./forms-fill";
import { pdfLayersPlugin } from "./layers";
import { pdfMeasurePlugin } from "./measure";
import { pdfToMarkdownPlugin } from "./to-markdown";
import { flattenPdfPlugin } from "./flatten";
import { headerFooterPdfPlugin } from "./header-footer";
import { mergePdfPlugin } from "./merge";
import { metadataPdfPlugin } from "./metadata";
import { nupPdfPlugin } from "./nup";
import { organizePdfPlugin } from "./organize";
import { overlayPdfPlugin } from "./overlay";
import { pageNumbersPdfPlugin } from "./page-numbers";
import { photoCollagePlugin } from "./photo-collage";
import { posterPdfPlugin } from "./poster";
import { printWizardPdfPlugin } from "./print-wizard";
import { qrCodePlugin } from "./qr-code";
import { rasterizePdfPlugin } from "./rasterize";
import { removeBlankPdfPlugin } from "./remove-blank";
import { removePagesPlugin } from "./remove-pages";
import { resizePdfPlugin } from "./resize";
import { rotatePdfPlugin } from "./rotate";
import { searchMultiPdfPlugin } from "./search-multi";
import { splitPdfPlugin } from "./split";
import { splitHalfPdfPlugin } from "./split-half";
import { watermarkPdfPlugin } from "./watermark";
import { writePdfPlugin } from "./write";

export {
  mergePdfPlugin,
  assemblePdfPlugin,
  splitPdfPlugin,
  removePagesPlugin,
  extractPagesPlugin,
  organizePdfPlugin,
  rotatePdfPlugin,
  removeBlankPdfPlugin,
  cropPdfPlugin,
  resizePdfPlugin,
  nupPdfPlugin,
  bookletPdfPlugin,
  posterPdfPlugin,
  splitHalfPdfPlugin,
  printWizardPdfPlugin,
  pageNumbersPdfPlugin,
  watermarkPdfPlugin,
  headerFooterPdfPlugin,
  overlayPdfPlugin,
  bookmarksPdfPlugin,
  metadataPdfPlugin,
  flattenPdfPlugin,
  rasterizePdfPlugin,
  writePdfPlugin,
  qrCodePlugin,
  photoCollagePlugin,
  cardMakerPlugin,
  extractImagesPlugin,
  searchMultiPdfPlugin,
  editEditorPlugin,
  editAnnotatePlugin,
  editTextReplacePlugin,
  formsFillPlugin,
  formsCreatePlugin,
  formsDetectPlugin,
  pdfComparePlugin,
  pdfCopyContentPlugin,
  pdfLayersPlugin,
  pdfMeasurePlugin,
  pdfToMarkdownPlugin,
  pdfExtractTextPlugin,
  pdfExtractTablesPlugin,
};

export const pdfPlugins = [
  mergePdfPlugin,
  assemblePdfPlugin,
  splitPdfPlugin,
  removePagesPlugin,
  extractPagesPlugin,
  organizePdfPlugin,
  rotatePdfPlugin,
  removeBlankPdfPlugin,
  cropPdfPlugin,
  resizePdfPlugin,
  nupPdfPlugin,
  bookletPdfPlugin,
  posterPdfPlugin,
  splitHalfPdfPlugin,
  printWizardPdfPlugin,
  pageNumbersPdfPlugin,
  watermarkPdfPlugin,
  headerFooterPdfPlugin,
  overlayPdfPlugin,
  bookmarksPdfPlugin,
  metadataPdfPlugin,
  flattenPdfPlugin,
  rasterizePdfPlugin,
  writePdfPlugin,
  qrCodePlugin,
  photoCollagePlugin,
  cardMakerPlugin,
  extractImagesPlugin,
  searchMultiPdfPlugin,
  editEditorPlugin,
  editAnnotatePlugin,
  editTextReplacePlugin,
  formsFillPlugin,
  formsCreatePlugin,
  formsDetectPlugin,
  pdfComparePlugin,
  pdfCopyContentPlugin,
  pdfLayersPlugin,
  pdfMeasurePlugin,
  pdfToMarkdownPlugin,
  pdfExtractTextPlugin,
  pdfExtractTablesPlugin,
];
