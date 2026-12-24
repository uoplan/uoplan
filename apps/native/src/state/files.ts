/** What the app keeps on the device. Reading and writing small things is immediate. */

import { Directory, File, Paths } from "expo-file-system";

const fileOf = (key: string) => new File(Paths.document, `${key.replaceAll(/[^\w.-]/g, "-")}.json`);

export const storage = {
  getItem(key: string): string | null {
    try {
      const file = fileOf(key);
      return file.exists ? file.textSync() : null;
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    try {
      fileOf(key).write(value);
    } catch {
      // It still holds until the app closes.
    }
  },
};

/** The system may empty this folder, which only means downloading again. */
const downloads = () => new Directory(Paths.cache, "data");
const download = (path: string) => new File(downloads(), path.replaceAll("/", "~"));

/** Downloaded data files, by their path on the site. */
export const cache = {
  async read(path: string): Promise<string | null> {
    try {
      const file = download(path);
      return file.exists ? await file.text() : null;
    } catch {
      return null;
    }
  },
  write(path: string, text: string): void {
    try {
      downloads().create({ intermediates: true, idempotent: true });
      download(path).write(text);
    } catch {
      // A full disk. The file was downloaded, so the app can go on.
    }
  },
  /** Removes one school's files. */
  clear(school: string): void {
    try {
      for (const file of downloads().list()) {
        if (file.name.startsWith(`${school}~`)) file.delete();
      }
    } catch {
      // Nothing was downloaded yet.
    }
  },
};
