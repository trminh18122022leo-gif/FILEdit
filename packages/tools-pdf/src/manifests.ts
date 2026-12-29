import type { ToolDescriptor } from "@filedit/plugin-sdk";
import { assembleToolDescriptor } from "./assemble.meta";
import { bookletToolDescriptor } from "./booklet.meta";
import { bookmarksToolDescriptor } from "./bookmarks.meta";
import { cardMakerToolDescriptor } from "./card-maker.meta";
import { pdfCompareToolDescriptor } from "./compare.meta";
import { pdfCopyContentToolDescriptor } from "./copy-content.meta";
import { cropToolDescriptor } from "./crop.meta";
import { editAnnotateToolDescriptor } from "./edit-annotate.meta";
import { editEditorToolDescriptor } from "./edit-editor.meta";
import { editTextReplaceToolDescriptor } from "./edit-text-replace.meta";
import { extractImagesToolDescriptor } from "./extract-images.meta";
import { extractPagesToolDescriptor } from "./extract-pages.meta";
import { extractTablesToolDescriptor } from "./extract-tables.meta";
import { extractTextToolDescriptor } from "./extract-text.meta";
import { formsCreateToolDescriptor } from "./forms-create.meta";
import { formsDetectToolDescriptor } from "./forms-detect.meta";
import { formsFillToolDescriptor } from "./forms-fill.meta";
import { pdfLayersToolDescriptor } from "./layers.meta";
import { pdfMeasureToolDescriptor } from "./measure.meta";
import { toMarkdownToolDescriptor } from "./to-markdown.meta";
import { flattenToolDescriptor } from "./flatten.meta";
import { headerFooterToolDescriptor } from "./header-footer.meta";
import { mergeToolDescriptor } from "./merge.meta";
import { metadataToolDescriptor } from "./metadata.meta";
import { nupToolDescriptor } from "./nup.meta";
import { organizeToolDescriptor } from "./organize.meta";
import { overlayToolDescriptor } from "./overlay.meta";
import { pageNumbersToolDescriptor } from "./page-numbers.meta";
import { photoCollageToolDescriptor } from "./photo-collage.meta";
import { posterToolDescriptor } from "./poster.meta";
import { printWizardToolDescriptor } from "./print-wizard.meta";
import { qrCodeToolDescriptor } from "./qr-code.meta";
import { rasterizeToolDescriptor } from "./rasterize.meta";
import { removeBlankToolDescriptor } from "./remove-blank.meta";
import { removePagesToolDescriptor } from "./remove-pages.meta";
import { resizeToolDescriptor } from "./resize.meta";
import { rotateToolDescriptor } from "./rotate.meta";
import { searchMultiToolDescriptor } from "./search-multi.meta";
import { splitHalfToolDescriptor } from "./split-half.meta";
import { splitToolDescriptor } from "./split.meta";
import { watermarkToolDescriptor } from "./watermark.meta";
import { writeToolDescriptor } from "./write.meta";

/** Engine-free descriptor list for homepage UI & PluginRegistry lazy loading. */
export const pdfToolDescriptors: ReadonlyArray<ToolDescriptor<unknown>> = [
  mergeToolDescriptor,
  assembleToolDescriptor,
  splitToolDescriptor,
  removePagesToolDescriptor,
  extractPagesToolDescriptor,
  organizeToolDescriptor,
  rotateToolDescriptor,
  removeBlankToolDescriptor,
  cropToolDescriptor,
  resizeToolDescriptor,
  nupToolDescriptor,
  bookletToolDescriptor,
  posterToolDescriptor,
  splitHalfToolDescriptor,
  printWizardToolDescriptor,
  pageNumbersToolDescriptor,
  watermarkToolDescriptor,
  headerFooterToolDescriptor,
  overlayToolDescriptor,
  bookmarksToolDescriptor,
  metadataToolDescriptor,
  flattenToolDescriptor,
  rasterizeToolDescriptor,
  writeToolDescriptor,
  qrCodeToolDescriptor,
  photoCollageToolDescriptor,
  cardMakerToolDescriptor,
  extractImagesToolDescriptor,
  searchMultiToolDescriptor,
  editEditorToolDescriptor,
  editAnnotateToolDescriptor,
  editTextReplaceToolDescriptor,
  formsFillToolDescriptor,
  formsCreateToolDescriptor,
  formsDetectToolDescriptor,
  pdfCompareToolDescriptor,
  pdfCopyContentToolDescriptor,
  pdfLayersToolDescriptor,
  pdfMeasureToolDescriptor,
  toMarkdownToolDescriptor,
  extractTextToolDescriptor,
  extractTablesToolDescriptor,
] as ReadonlyArray<ToolDescriptor<unknown>>;
