/** Turns the drawing into a PNG. On its own, because it is large and only previews need it. */

import { initWasm, Resvg } from "@resvg/resvg-wasm";
import wasm from "@resvg/resvg-wasm/index_bg.wasm";
// Figtree, the font of the site. Cloudflare only takes other files under this name.
import bold from "../fonts/Figtree-700.bin";
import medium from "../fonts/Figtree-500.bin";

let ready: Promise<void> | undefined;

export async function renderPng(svg: string): Promise<Uint8Array> {
  await (ready ??= initWasm(wasm));
  const fontBuffers = [medium, bold].map((font) => new Uint8Array(font));
  const image = new Resvg(svg, {
    font: { loadSystemFonts: false, fontBuffers, defaultFontFamily: "Figtree" },
  }).render();
  return image.asPng();
}
