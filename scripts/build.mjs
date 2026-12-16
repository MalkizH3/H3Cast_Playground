import { build } from "esbuild";
import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  copyFileSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const read = (f) => readFileSync(f, "utf8");
const out = "dist";
mkdirSync(out, { recursive: true });
const nativeFiles = ["H3PGReceiver.dll", "H3PGHost.exe"];
const nativeReady = nativeFiles.every((f) => existsSync("build/" + f));
if (!nativeReady && nativeFiles.some((f) => existsSync(out + "/" + f)))
  throw Error("Rebuild native components first");
const pack = await build({
  entryPoints: ["frontend/app.js"],
  bundle: true,
  write: false,
  platform: "browser",
  target: "chrome110",
  charset: "utf8",
});
const html = read("frontend/index.html")
  .replace("/*STYLE*/", () => read("frontend/styles.css"))
  .replace("/*BUNDLE*/", () => pack.outputFiles[0].text);
if (!html.includes("function render(") || html.includes("/*BUNDLE*/"))
  throw Error("Invalid template");
writeFileSync(out + "/Playground.html", html);
mkdirSync(out + "/bridge", { recursive: true });
for (const f of [
  "bridge/__init__.py",
  "bridge/session.py",
  "bridge/hota.py",
  "bridge/arena.py",
  "bridge/battlefield.py",
  "bridge/deployment.py",
  "bridge/combat.py",
  "bridge/initiative.py",
  "bridge/window.py",
  "bridge/projection.py",
  "bridge/server.py",
  "Start-H3Cast.pyw",
])
  copyFileSync(f, out + "/" + f);
if (nativeReady)
  for (const file of nativeFiles) {
    const src = "build/" + file,
      dst = out + "/" + file;
    if (!existsSync(dst) || !readFileSync(src).equals(readFileSync(dst)))
      copyFileSync(src, dst);
  }
console.log(
  "Playground 0.9.1 | x86:",
  nativeReady ? "build" : "brak, zbuduj moduł natywny",
);
