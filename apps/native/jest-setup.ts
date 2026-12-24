import { TextDecoder } from "node:util";
import { files } from "./src/test/site";

jest.mock("react-native-worklets", () => require("react-native-worklets/src/mock"));
// The router asks for this one, which does not load here. The real one works on the mock above.
jest.mock("react-native-reanimated/mock", () => jest.requireActual("react-native-reanimated"));
jest.mock("./src/state/files", () => require("./src/test/device"));
jest.mock("./src/state/engine", () => require("./src/test/engine"));
require("react-native-reanimated").setUpTests();

// Expo's own does not take the memory of WebAssembly, which only tests use.
Object.defineProperty(globalThis, "TextDecoder", { value: TextDecoder });

const isFile = (path: string) => Object.hasOwn(files, path);

global.fetch = jest.fn(async (url: string) => {
  const path = url.replace("https://uoplan.party/", "");
  return {
    ok: isFile(path),
    status: isFile(path) ? 200 : 404,
    headers: new Headers({ "content-type": "application/json" }),
    text: () => Promise.resolve(JSON.stringify(files[path])),
  };
}) as unknown as typeof fetch;
