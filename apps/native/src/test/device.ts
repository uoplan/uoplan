/** Takes the place of the phone's files in tests. */

const kept = new Map<string, string>();
const downloaded = new Map<string, string>();

export const storage = {
  getItem: (key: string) => kept.get(key) ?? null,
  setItem: (key: string, value: string) => void kept.set(key, value),
};

export const cache = {
  read: (path: string) => Promise.resolve(downloaded.get(path) ?? null),
  write: (path: string, text: string) => void downloaded.set(path, text),
  clear: () => downloaded.clear(),
};

export function wipe(): void {
  kept.clear();
  downloaded.clear();
}
