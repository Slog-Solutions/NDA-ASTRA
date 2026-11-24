// Bundles the API (including the @nda/* workspace TS packages) into dist/server.js.
// Runtime dependencies stay external and are installed from the offline package's node_modules.
import { build } from "esbuild";
import fs from "node:fs";
const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
const external = Object.keys(pkg.dependencies).filter((d) => !d.startsWith("@nda/"));
await build({
  entryPoints: ["src/server.ts", "src/cli/bootstrap.ts", "src/cli/restore.ts"],
  outdir: "dist", outbase: "src", bundle: true, platform: "node", format: "esm", target: "node20", sourcemap: false, external,
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});
console.log("built dist/ (server, cli/bootstrap, cli/restore)");
