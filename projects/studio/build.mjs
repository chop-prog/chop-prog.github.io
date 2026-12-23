import {existsSync} from "node:fs";
import { build } from "esbuild";
import { mkdir, copyFile } from "node:fs/promises";
const out = "../../src/apps/";
await mkdir(out, { recursive: true });
await build({
  entryPoints: ["ui.tsx"],
  bundle: true,
  minify: true,
  outfile: out + "suite.js",
  target: "es2022",
});
await build({
  entryPoints: ["server.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  packages: "external",
  outfile: "build/server.mjs",
});
for (const name of ["bank", "forge", "shop", "desk", "watch"]) {
  await copyFile("app.html", out + name + ".html");
}
await copyFile("app.css", out + "app.css");
if (existsSync("../../scripts/home.html")) await import("./standalone.mjs");

