/** On the build machine, compiles the timetable engine before the app is built. */
import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { delimiter, join, resolve } from "node:path";

const { EAS_BUILD, EAS_BUILD_PLATFORM } = process.env;
// "true" on Expo's machines, "1" for `eas build --local`.
if (EAS_BUILD !== "true" && EAS_BUILD !== "1") process.exit(0);

const root = resolve(import.meta.dirname, "../../..");
// rust-toolchain.toml, which says which Rust to use, is there.
const engine = join(root, "packages/engine");
const env = {
  ...process.env,
  PATH: [join(homedir(), ".cargo/bin"), process.env.PATH].join(delimiter),
};

const works = (command: string, ...args: string[]): boolean =>
  spawnSync(command, args, { env, stdio: "ignore" }).status === 0;

function run(command: string, ...args: string[]): void {
  const { status, error } = spawnSync(command, args, { cwd: engine, env, stdio: "inherit" });
  if (status !== 0) throw error ?? new Error(`${command} ${args.join(" ")} failed (${status})`);
}

if (!works("rustup", "--version")) {
  const install = "curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs";
  run("sh", "-c", `${install} | sh -s -- -y --profile minimal`);
}
if (EAS_BUILD_PLATFORM === "ios") {
  run("rustup", "target", "add", "aarch64-apple-ios", "aarch64-apple-ios-sim");
  run("node", join(root, "scripts/build-native-engine-ffi.ts"));
} else {
  const targets = ["aarch64-linux-android", "armv7-linux-androideabi"];
  run("rustup", "target", "add", ...targets, "x86_64-linux-android", "i686-linux-android");
  if (!works("cargo", "ndk", "--version")) run("cargo", "install", "cargo-ndk", "--locked");
  run("node", join(root, "scripts/build-native-engine-ffi-android.ts"));
}
