import type { Engine } from "@uoplan/engine";
import { requireNativeModule } from "expo";
import type { SharedObject } from "expo";

/** One planner of the Rust library. It is freed once nothing refers to it. */
declare class NativeEngine extends SharedObject {
  /** Takes and gives JSON; `packages/engine/src/api.rs` explains the messages. */
  call(method: string, request: string): string;
}

export function createEngine(): Engine {
  const native = requireNativeModule<{ NativeEngine: typeof NativeEngine }>("UoplanEngine");
  const engine = new native.NativeEngine();
  return {
    call(method, request) {
      const answer = engine.call(method, JSON.stringify(request));
      return answer === "" ? undefined : JSON.parse(answer);
    },
  };
}
