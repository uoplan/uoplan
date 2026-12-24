/** What the two builds of the native engine share. */
import { execFileSync } from "node:child_process";
import type { ExecFileSyncOptions } from "node:child_process";
import { join } from "node:path";

const root = join(import.meta.dirname, "../..");

export const engineDir = join(root, "packages/engine");
export const moduleDir = join(root, "apps/native/modules/uoplan-engine");

export function run(command: string, args: string[], options: ExecFileSyncOptions = {}): void {
  console.log(`$ ${command} ${args.join(" ")}`);
  execFileSync(command, args, { stdio: "inherit", ...options });
}
