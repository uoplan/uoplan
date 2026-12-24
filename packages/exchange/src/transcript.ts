/** Reads a uOttawa transcript PDF, in the browser: the file never leaves it. */

import type { PDFPageProxy } from "pdfjs-dist";
import { parseTranscript } from "./transcriptText.ts";
import type { TextItem, Transcript } from "./transcriptText.ts";

export { parseTranscript } from "./transcriptText.ts";
export type { TextItem, Transcript, TranscriptCourse } from "./transcriptText.ts";

/** Fails when the file is not a PDF. A PDF that is no transcript gives no courses. */
export async function readTranscript(file: ArrayBuffer): Promise<Transcript> {
  // The "legacy" build also works in browsers a few years old, where the other one hangs.
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;

  // pdf.js takes the buffer for itself, so it gets a copy.
  const task = pdfjs.getDocument({ data: file.slice(0) });
  try {
    const pdf = await task.promise;
    const pages: TextItem[][] = [];
    for (let n = 1; n <= pdf.numPages; n++) pages.push(await pageText(await pdf.getPage(n)));
    return parseTranscript(pages);
  } finally {
    await task.destroy();
  }
}

async function pageText(page: PDFPageProxy): Promise<TextItem[]> {
  const viewport = page.getViewport({ scale: 1 });
  const items: TextItem[] = [];
  // `getTextContent` would be shorter, but fails in older versions of Safari.
  const reader = page.streamTextContent().getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return items;
    for (const item of value.items) {
      if (!("str" in item)) continue;
      const [x, y] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
      items.push({ text: item.str, x, y });
    }
  }
}
