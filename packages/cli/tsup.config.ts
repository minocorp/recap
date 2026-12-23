import { build, type Plugin } from "esbuild";
import { defineConfig } from "tsup";

/** Bundles the page into the collector, so opening your record loads nothing from the web. */
const localPage: Plugin = {
  name: "local-page",
  setup(b) {
    b.onResolve({ filter: /^local-page-code$/ }, () => ({ path: "local-page-code", namespace: "local-page" }));
    b.onLoad({ filter: /.*/, namespace: "local-page" }, async () => {
      const out = await build({ entryPoints: ["src/local-page.ts"], bundle: true, format: "esm", platform: "browser", target: "es2022", minify: true, write: false, banner: { js: "/* Includes Rapier 2D by Dimforge, Apache License 2.0: https://github.com/dimforge/rapier.js/blob/master/LICENSE */" } });
      return { contents: out.outputFiles[0]!.text, loader: "text" };
    });
  },
};

export default defineConfig({
  entry: ["src/cli.ts"],
  format: ["esm"],
  platform: "node",
  target: "node20",
  // One file with everything in it, because it is downloaded and run on its own.
  splitting: false,
  noExternal: [/.*/],
  clean: true,
  esbuildPlugins: [localPage],
});
