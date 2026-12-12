// Planner compatibility tests only. No optional skill text is loaded or installed.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../scripts/inventory.mjs", import.meta.url));
export const legacy = JSON.parse(readFileSync(new URL("../../lab/optional/legacy-routing.json", import.meta.url)));
export function compatibilityInventory() {
  const inventory = JSON.parse(execFileSync(process.execPath, [script, "--local", "--json"]));
  if (!inventory.skills.some(s => s.origin === "matt-pocock")) inventory.skills.push(...legacy);
  return inventory;
}
