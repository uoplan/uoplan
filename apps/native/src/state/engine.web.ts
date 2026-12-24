import { createEngine } from "@uoplan/engine";
import type { Engine } from "@uoplan/engine";
import wasm from "@uoplan/engine/engine.wasm";
import { Asset } from "expo-asset";

let compiled: Promise<WebAssembly.Module> | undefined;

async function compile(): Promise<WebAssembly.Module> {
  const response = await fetch(Asset.fromModule(wasm).uri);
  return WebAssembly.compile(await response.arrayBuffer());
}

export const newEngine = async (): Promise<Engine> => createEngine(await (compiled ??= compile()));
