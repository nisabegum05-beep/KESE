import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/**
 * Loads KEY=VALUE pairs from the repository-root .env into process.env (existing values win).
 * Node-only; used by the web server routes and the keeper so both read the same local secrets.
 * Never logs values.
 */
export function loadRootEnv(start = process.cwd()): string | null {
  let dir = resolve(start);
  for (let i = 0; i < 6; i++) {
    const file = join(dir, ".env");
    if (existsSync(file) && existsSync(join(dir, "contracts"))) {
      for (const line of readFileSync(file, "utf8").split("\n")) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
        if (m && m[1] && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
      }
      return file;
    }
    dir = dirname(dir);
  }
  return null;
}

export function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name} (see .env.example)`);
  return v;
}
