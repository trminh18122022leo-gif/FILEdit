import type {
  PDFArray,
  PDFDocument,
  PDFRef,
} from "pdf-lib";
import {
  PDFHexString,
  PDFName,
  PDFNumber,
  rgb,
} from "pdf-lib";
import { embedVietnameseFonts } from "./fonts";
import type { PdfOutlineItem } from "./pdf-render";

/**
 * Encodes a JS string as UTF-16BE PDFHexString with BOM (`FEFF`) so Vietnamese diacritics
 * render accurately in Adobe Acrobat, Chrome, Edge, and Poppler bookmarks.
 */
export function pdfUnicodeHexString(text: string): PDFHexString {
  let hex = "FEFF";
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    hex += code.toString(16).toUpperCase().padStart(4, "0");
  }
  return PDFHexString.of(hex);
}

export function clearOutlines(pdfDoc: PDFDocument): void {
  pdfDoc.catalog.delete(PDFName.of("Outlines"));
}

/**
 * Writes a flat or nested `/Outlines` bookmark tree onto `pdfDoc`.
 * `pageNumber` in each item is 1-based relative to the final `pdfDoc` page array.
 */
export function setOutlines(pdfDoc: PDFDocument, items: ReadonlyArray<PdfOutlineItem>): void {
  if (items.length === 0) {
    clearOutlines(pdfDoc);
    return;
  }

  const pages = pdfDoc.getPages();
  const validItems = items
    .map((it) => ({
      ...it,
      pageIndex: Math.max(0, Math.min(pages.length - 1, it.pageNumber - 1)),
    }))
    .filter((it) => it.title.trim().length > 0);

  if (validItems.length === 0) {
    clearOutlines(pdfDoc);
    return;
  }

  const context = pdfDoc.context;
  const outlineRootRef = context.nextRef();
  const entryRefs: PDFRef[] = validItems.map(() => context.nextRef());

  // Build hierarchical tree using a stack of `{ level, ref, children[] }`
  interface TreeNode {
    level: number;
    ref: PDFRef;
    title: string;
    pageIndex: number;
    parentRef: PDFRef;
    children: TreeNode[];
  }

  const rootChildren: TreeNode[] = [];
  const stack: TreeNode[] = [];

  for (let i = 0; i < validItems.length; i++) {
    const item = validItems[i]!;
    const lvl = Math.max(1, item.level);
    while (stack.length > 0 && stack[stack.length - 1]!.level >= lvl) {
      stack.pop();
    }
    const parent = stack[stack.length - 1];
    const node: TreeNode = {
      level: lvl,
      ref: entryRefs[i]!,
      title: item.title.trim(),
      pageIndex: item.pageIndex,
      parentRef: parent ? parent.ref : outlineRootRef,
      children: [],
    };
    if (parent) {
      parent.children.push(node);
    } else {
      rootChildren.push(node);
    }
    stack.push(node);
  }

  const countDescendants = (node: TreeNode): number =>
    node.children.reduce((sum, ch) => sum + 1 + countDescendants(ch), 0);

  const emitSiblings = (siblings: TreeNode[]) => {
    for (let i = 0; i < siblings.length; i++) {
      const node = siblings[i]!;
      const pageRef = pages[node.pageIndex]!.ref;
      const dest = context.obj([pageRef, PDFName.of("Fit")]);
      const dict = context.obj({
        Title: pdfUnicodeHexString(node.title),
        Parent: node.parentRef,
        Dest: dest,
      });
      if (i > 0) dict.set(PDFName.of("Prev"), siblings[i - 1]!.ref);
      if (i < siblings.length - 1) dict.set(PDFName.of("Next"), siblings[i + 1]!.ref);
      if (node.children.length > 0) {
        dict.set(PDFName.of("First"), node.children[0]!.ref);
        dict.set(PDFName.of("Last"), node.children[node.children.length - 1]!.ref);
        dict.set(PDFName.of("Count"), PDFNumber.of(countDescendants(node)));
      }
      context.assign(node.ref, dict);
      emitSiblings(node.children);
    }
  };

  emitSiblings(rootChildren);

  const totalCount = rootChildren.reduce((sum, ch) => sum + 1 + countDescendants(ch), 0);
  const rootDict = context.obj({
    Type: PDFName.of("Outlines"),
    First: rootChildren[0]!.ref,
    Last: rootChildren[rootChildren.length - 1]!.ref,
    Count: PDFNumber.of(totalCount),
  });
  context.assign(outlineRootRef, rootDict);
  pdfDoc.catalog.set(PDFName.of("Outlines"), outlineRootRef);
}

/**
 * Inserts one or more clickable Table of Contents pages at index 0 with real `/Subtype /Link`
 * annotations pointing to the shifted target pages. Returns the number of TOC pages inserted.
 */
export async function insertClickableTocPage(
  pdfDoc: PDFDocument,
  items: ReadonlyArray<PdfOutlineItem>,
  tocTitle = "Mục lục"
): Promise<number> {
  if (items.length === 0) return 0;

  const { regular, bold } = await embedVietnameseFonts(pdfDoc);
  const firstPage = pdfDoc.getPage(0);
  const { width, height } = firstPage.getSize();
  const marginX = 50;
  const topY = height - 64;
  const bottomY = 56;
  const rowHeight = 22;
  const rowsPerPage = Math.max(5, Math.floor((topY - 46 - bottomY) / rowHeight));
  const tocPageCount = Math.ceil(items.length / rowsPerPage);

  // Original page refs BEFORE inserting TOC pages
  const origRefs = pdfDoc.getPages().map((p) => p.ref);

  for (let t = 0; t < tocPageCount; t++) {
    const tocPage = pdfDoc.insertPage(t, [width, height]);
    tocPage.drawRectangle({ x: 0, y: height - 8, width, height: 8, color: rgb(0.85, 0.467, 0.341) });

    const heading = t === 0 ? tocTitle : `${tocTitle} (${t + 1}/${tocPageCount})`;
    tocPage.drawText(heading, {
      x: marginX,
      y: topY,
      size: 20,
      font: bold,
      color: rgb(0.11, 0.098, 0.09),
    });
    tocPage.drawLine({
      start: { x: marginX, y: topY - 12 },
      end: { x: width - marginX, y: topY - 12 },
      thickness: 1,
      color: rgb(0.85, 0.467, 0.341),
    });

    const slice = items.slice(t * rowsPerPage, (t + 1) * rowsPerPage);
    const annots = pdfDoc.context.obj([]) as PDFArray;
    let y = topY - 40;

    for (const item of slice) {
      const indent = Math.max(0, item.level - 1) * 18;
      const clampedIdx = Math.max(0, Math.min(origRefs.length - 1, item.pageNumber - 1));
      const targetRef = origRefs[clampedIdx]!;
      const displayedPageNum = clampedIdx + 1 + tocPageCount;
      const font = item.level <= 1 ? bold : regular;
      const fontSize = item.level <= 1 ? 12 : 11;
      const label = item.title.trim();
      const pageStr = String(displayedPageNum);
      const pageStrWidth = regular.widthOfTextAtSize(pageStr, 11);

      tocPage.drawText(label, {
        x: marginX + indent,
        y,
        size: fontSize,
        font,
        color: item.level <= 1 ? rgb(0.11, 0.098, 0.09) : rgb(0.34, 0.325, 0.306),
      });
      tocPage.drawText(pageStr, {
        x: width - marginX - pageStrWidth,
        y,
        size: 11,
        font: regular,
        color: rgb(0.85, 0.467, 0.341),
      });

      // Subtle dotted baseline
      tocPage.drawLine({
        start: { x: marginX + indent, y: y - 4 },
        end: { x: width - marginX, y: y - 4 },
        thickness: 0.4,
        color: rgb(0.85, 0.83, 0.8),
      });

      // Real clickable PDF Link annotation
      const linkDict = pdfDoc.context.obj({
        Type: PDFName.of("Annot"),
        Subtype: PDFName.of("Link"),
        Rect: [marginX + indent, y - 4, width - marginX, y + fontSize + 2],
        Border: [0, 0, 0],
        Dest: [targetRef, PDFName.of("Fit")],
      });
      annots.push(pdfDoc.context.register(linkDict));

      y -= rowHeight;
    }

    if (annots.size() > 0) {
      tocPage.node.set(PDFName.of("Annots"), annots);
    }
  }

  return tocPageCount;
}

export function parseBookmarksSpec(spec: string, totalPages: number): PdfOutlineItem[] {
  const lines = spec
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("#"));
  const items: PdfOutlineItem[] = [];
  for (const line of lines) {
    const parts = line.split("|").map((p) => p.trim());
    if (parts.length === 2) {
      const title = parts[0]!;
      const page = Number.parseInt(parts[1]!, 10);
      if (!title || Number.isNaN(page) || page < 1 || page > totalPages) {
        throw new Error(`Dòng bookmark không hợp lệ ("${line}"). Trang hợp lệ: 1–${totalPages}.`);
      }
      items.push({ level: 1, title, pageNumber: page });
    } else if (parts.length >= 3) {
      const level = Number.parseInt(parts[0]!, 10);
      const title = parts[1]!;
      const page = Number.parseInt(parts[2]!, 10);
      if (
        Number.isNaN(level) ||
        level < 1 ||
        !title ||
        Number.isNaN(page) ||
        page < 1 ||
        page > totalPages
      ) {
        throw new Error(
          `Dòng bookmark không hợp lệ ("${line}"). Định dạng: cấp|tiêu đề|trang (1–${totalPages}).`
        );
      }
      items.push({ level, title, pageNumber: page });
    } else {
      throw new Error(
        `Định dạng bookmark không hợp lệ ("${line}"). Hãy dùng: cấp|tiêu đề|trang (ví dụ: 1|Chương 1|1).`
      );
    }
  }
  return items;
}
