// Reproducible bundle: src/main.js (+ local modules) -> action/index.js (committed, self-contained, CommonJS).
import { build } from "esbuild";
import { readFile } from "node:fs/promises";

const pkg = JSON.parse(
  await readFile(new URL("../package.json", import.meta.url), "utf8"),
);

await build({
  entryPoints: [new URL("../src/main.js", import.meta.url).pathname],
  outfile: new URL("../action/index.js", import.meta.url).pathname,
  bundle: true,
  platform: "node",
  target: "node20",
  format: "cjs",
  minify: false,
  legalComments: "none",
  banner: {
    js: `// KansoShip Launch Guard v${pkg.version} — generated from src/ by \`npm run build\`. Do not edit by hand.`,
  },
  footer: {
    js: "main().then((code) => { process.exitCode = code; }, (err) => { console.error(err); process.exitCode = 2; });",
  },
});
console.log("Built action/index.js");
