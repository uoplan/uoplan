/** Saves a text as a file on the reader's device. */
export function download(name: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  link.click();
  // Some browsers read it only after this function returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
