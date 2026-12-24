import type { TextItem } from "../src/transcript.ts";

/** "é" is \\351 in a PDF. */
const ascii = (text: string) =>
  text.replaceAll(/[\u0080-\u00FF]/g, (letter) => `\\${letter.charCodeAt(0).toString(8)}`);

/** The smallest PDF that shows these texts, with y counted from the bottom as PDFs do. */
export function pdf(items: TextItem[]): ArrayBuffer {
  const shown = items.map(({ text, x, y }) => `1 0 0 1 ${x} ${792 - y} Tm (${ascii(text)}) Tj`);
  const content = `BT /F1 10 Tf\n${shown.join("\n")}\nET`;
  const objects = [
    "<</Type/Catalog/Pages 2 0 R>>",
    "<</Type/Pages/Kids[3 0 R]/Count 1>>",
    "<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>",
    `<</Length ${content.length}>>stream\n${content}\nendstream`,
    "<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>",
  ];
  let file = "%PDF-1.4\n";
  const offsets = objects.map((object, i) => {
    const offset = file.length;
    file += `${i + 1} 0 obj${object}endobj\n`;
    return `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  const table = `xref\n0 6\n0000000000 65535 f \n${offsets.join("")}`;
  const end = `trailer<</Size 6/Root 1 0 R>>\nstartxref\n${file.length}\n%%EOF`;
  return new TextEncoder().encode(file + table + end).buffer as ArrayBuffer;
}
