import fs from "node:fs/promises";
import path from "node:path";

export async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await fs.readFile(file, "utf8")) as T;
}

/** Undefined when there is no such file. Any other problem is an error. */
export async function readJsonIfPresent<T>(file: string): Promise<T | undefined> {
  try {
    return await readJson<T>(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

/**
 * Writes the file next to its place first, so that a stopped run never leaves half a file.
 * Some files have always been written without a newline at the end (`end: ""`). They stay
 * that way, because every changed byte is a new version on the `data` branch.
 */
export async function writeJson(file: string, content: unknown, end: "\n" | "" = "\n") {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(`${file}.next`, JSON.stringify(content, null, 2) + end);
  await fs.rename(`${file}.next`, file);
}

export async function exists(file: string): Promise<boolean> {
  return fs.access(file).then(
    () => true,
    () => false,
  );
}
