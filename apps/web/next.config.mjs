import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@kese/shared"],
  reactStrictMode: true,
  // Monorepo: server routes read these files at request time, so they must ship with the functions (Vercel).
  outputFileTracingRoot: repoRoot,
  outputFileTracingIncludes: {
    "/**": ["../../contracts/deployments/*.json", "../../data/kese_mainnet.json", "./seed/*.json"],
  },
};

export default nextConfig;
