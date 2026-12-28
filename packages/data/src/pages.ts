/**
 * What search engines and link previews read of each page. The web build writes it to
 * files, many pages in each, and the Worker puts it in the page someone asks for.
 */

export interface PageText {
  /** These are HTML already. */
  title: string;
  description: string;
  /** More tags for the page's head. */
  head: string;
  body: string;
}

/** Few enough files for the host, and small enough to read one for every visit. */
const FILES = 1024;

/** The name a page is kept under: "/explore/course/CSI2110/" → "/explore/course/csi2110" */
export function pageKey(pathname: string): string {
  const path = pathname.replace(/(.)\/+$/, "$1");
  try {
    return decodeURIComponent(path).toLowerCase();
  } catch {
    return path.toLowerCase();
  }
}

/** The file with a page's text: `{ [key]: PageText }`. */
export function pageFile(key: string): string {
  // FNV-1a, which spreads names that are almost the same.
  let hash = 0x811c9dc5;
  for (const letter of key) hash = Math.imul(hash ^ letter.codePointAt(0)!, 0x01000193);
  return `/pages/${(hash >>> 0) % FILES}.json`;
}

/** Puts a page's text in the built `index.html`. */
export function fillPage(html: string, { title, description, head, body }: PageText): string {
  // Functions, because "$" has a meaning in a replacement text.
  return html
    .replace(/<title>.*?<\/title>/s, () => `<title>${title}</title>`)
    .replace(
      /(<meta\s+name="description"\s+content=")[^"]*/,
      (_, start: string) => start + description,
    )
    .replace("</head>", () => `${head}\n  </head>`)
    .replace(
      '<div id="root"></div>',
      () => `<div id="root"><main class="static">${body}</main></div>`,
    );
}
