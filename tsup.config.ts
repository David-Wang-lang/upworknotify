import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/worker/index.ts"],
  format: ["cjs"],
  outDir: "dist/worker",
  target: "node22",
  clean: true,
  sourcemap: true,
  splitting: false,
  esbuildOptions(options) {
    options.packages = "external";
  },
  outExtension() {
    return { js: ".cjs" };
  },
});
