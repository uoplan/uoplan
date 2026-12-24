/** Runs the engine in a browser or Node. */

interface Exports extends WebAssembly.Exports {
  memory: WebAssembly.Memory;
  uoplan_engine_new: () => number;
  uoplan_engine_buf: (length: number) => number;
  uoplan_engine_free_buf: (at: number, length: number) => void;
  uoplan_engine_call: (
    handle: number,
    method: number,
    request: number,
    length: number,
    outLength: number,
    ok: number,
  ) => number;
}

export interface Engine {
  /** Methods and their messages are described in `src/lib.rs` and `src/api.rs`. */
  call: (method: "load" | "arrange" | "swaps" | "additions", request: unknown) => unknown;
}

export function createEngine(module: WebAssembly.Module): Engine {
  const wasm = new WebAssembly.Instance(module, {}).exports as Exports;
  const handle = wasm.uoplan_engine_new();
  const view = (at: number, length: number) => new Uint8Array(wasm.memory.buffer, at, length);
  const write = (text: string): [at: number, length: number] => {
    const bytes = new TextEncoder().encode(text);
    const at = wasm.uoplan_engine_buf(bytes.length);
    view(at, bytes.length).set(bytes);
    return [at, bytes.length];
  };

  return {
    call(method, request) {
      const name = write(`${method}\0`);
      const input = write(JSON.stringify(request));
      const out: [number, number] = [wasm.uoplan_engine_buf(8), 8];
      const answer = wasm.uoplan_engine_call(handle, name[0], ...input, out[0], out[0] + 4);
      const [length, ok] = new Uint32Array(view(...out).slice().buffer);
      const text = new TextDecoder().decode(view(answer, length));
      for (const buffer of [name, input, out, [answer, length] as const]) {
        wasm.uoplan_engine_free_buf(...buffer);
      }
      if (!ok) throw new Error(`engine: ${text}`);
      return text === "" ? undefined : JSON.parse(text);
    },
  };
}
