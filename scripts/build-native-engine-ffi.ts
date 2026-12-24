/**
 * Builds the timetable engine for iOS: an XCFramework for devices and the
 * simulator, where CocoaPods finds it (`apps/native/modules/uoplan-engine`).
 *
 * Needs a Mac with Xcode, and the Rust targets below.
 */
import { rmSync } from "node:fs";
import { join } from "node:path";
import { engineDir, moduleDir, run } from "./lib/native-engine.ts";

const OUT = join(moduleDir, "ios/UoplanEngine.xcframework");
const TARGETS = ["aarch64-apple-ios", "aarch64-apple-ios-sim"];

for (const target of TARGETS) {
  run("cargo", ["rustc", "--release", "--lib", "--crate-type", "staticlib", "--target", target], {
    cwd: engineDir,
  });
}

// The headers come with a module map, so that Swift can `import UoplanEngineFFI`.
const headers = join(engineDir, "native/include");
const libraries = TARGETS.flatMap((target) => [
  "-library",
  join(engineDir, "target", target, "release/libuoplan_engine.a"),
  "-headers",
  headers,
]);
rmSync(OUT, { recursive: true, force: true });
run("xcodebuild", ["-create-xcframework", ...libraries, "-output", OUT]);
