/** In a browser, where the app only runs while developing it. */

export const storage: Pick<Storage, "getItem" | "setItem"> = localStorage;

/** The browser keeps downloads itself. */
export const cache = {
  read: (_path: string): Promise<string | null> => Promise.resolve(null),
  write: (_path: string, _text: string): void => {},
  clear: (_school: string): void => {},
};
