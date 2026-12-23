import { defineConfig } from "tsup";

export default defineConfig({
  // index has no browser code, so a server can use it too.
  entry: ["src/index.ts", "src/show.ts"],
  format: ["esm"],
  dts: true,
  clean: true,
});
