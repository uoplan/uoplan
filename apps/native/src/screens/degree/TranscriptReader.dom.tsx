"use dom";

import type { TextItem } from "@uoplan/exchange/transcript";
import type { DOMProps } from "expo/dom";
import { useEffect } from "react";
import { getDocumentProxy } from "unpdf";

interface Props {
  /** The PDF, in base64. */
  file: string;
  onRead: (pages: TextItem[][]) => Promise<void>;
  onFail: () => Promise<void>;
  dom?: DOMProps;
}

async function readPages(file: string): Promise<TextItem[][]> {
  const bytes = Uint8Array.from(atob(file), (char) => char.charCodeAt(0));
  const pdf = await getDocumentProxy(bytes);
  const pages: TextItem[][] = [];
  for (let n = 1; n <= pdf.numPages; n++) pages.push(await pageText(await pdf.getPage(n)));
  return pages;
}

type Page = Awaited<ReturnType<Awaited<ReturnType<typeof getDocumentProxy>>["getPage"]>>;

async function pageText(page: Page): Promise<TextItem[]> {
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

/** Takes the text out of a PDF. This needs a browser, so it runs in a web view that nobody sees. */
export default function TranscriptReader({ file, onRead, onFail }: Props) {
  useEffect(() => {
    readPages(file).then(onRead, onFail);
    // Once for each file: the functions are new ones at each render.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [file]);
  return <div />;
}
