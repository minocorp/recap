import { defineConfig } from "tsup";

export default defineConfig([
  {
    entry: ["src/cli.ts"],
    format: ["esm"],
    dts: true,
    clean: true,
    outDir: "dist",
  },
  {
    entry: ["src/cli.ts"],
    format: ["esm"],
    dts: false,
    clean: true,
    splitting: false,
    outDir: "dist-standalone",
    platform: "node",
    target: "node20",
    noExternal: ["@minocorp/recap-schema", "zod"],
  },
]);
