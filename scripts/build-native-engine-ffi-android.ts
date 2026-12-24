/**
 * Builds the timetable engine for Android: a `libuoplan_engine.so` for each kind
 * of processor, where Gradle finds it (`apps/native/modules/uoplan-engine`).
 *
 * Needs `cargo install cargo-ndk`, the Rust targets below, and the Android NDK
 * (ANDROID_NDK_HOME, or ANDROID_HOME with an NDK installed in it).
 */
import { existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { engineDir, moduleDir, run } from "./lib/native-engine.ts";

const OUT = join(moduleDir, "android/src/main/jniLibs");
/** aarch64-linux-android, armv7-linux-androideabi, x86_64-linux-android, i686-linux-android. */
const ABIS = ["arm64-v8a", "armeabi-v7a", "x86_64", "x86"];
/** The same as in the module's build.gradle. */
const MIN_SDK = "24";

function findNdk(): string {
  const { ANDROID_NDK_HOME, ANDROID_HOME, ANDROID_SDK_ROOT } = process.env;
  if (ANDROID_NDK_HOME) return ANDROID_NDK_HOME;
  const ndks = join(ANDROID_HOME ?? ANDROID_SDK_ROOT ?? "", "ndk");
  const newest = existsSync(ndks) && readdirSync(ndks).sort().at(-1);
  if (!newest) throw new Error("No Android NDK found. Set ANDROID_NDK_HOME.");
  return join(ndks, newest);
}

const targets = ABIS.flatMap((abi) => ["-t", abi]);
rmSync(OUT, { recursive: true, force: true });
run("cargo", ["ndk", ...targets, "--platform", MIN_SDK, "-o", OUT, "build", "--release"], {
  cwd: engineDir,
  env: { ...process.env, ANDROID_NDK_HOME: findNdk() },
});
