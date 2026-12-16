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
const replays = existsSync("local/replays.json")
  ? JSON.parse(read("local/replays.json"))
  : [];
if (
  !Array.isArray(replays) ||
  !replays.every((x) => typeof x === "string" && /^[a-z0-9+/=]+$/i.test(x))
)
  throw Error("Invalid local replay list");
const pack = await build({
  entryPoints: ["frontend/app.js"],
  bundle: true,
  write: false,
  platform: "browser",
  target: "chrome110",
  charset: "utf8",
  define: { __LOCAL_REPLAYS__: JSON.stringify(replays) },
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
  "bridge/server.py",
  "Start-H3Cast.pyw",
])
  copyFileSync(f, out + "/" + f);
const bin = ["build", "local/bin"].find((dir) =>
  ["H3PGReceiver.dll", "H3PGHost.exe"].every((f) => existsSync(dir + "/" + f)),
);
if (bin)
  for (const f of ["H3PGReceiver.dll", "H3PGHost.exe"])
    copyFileSync(bin + "/" + f, out + "/" + f);
console.log(
  "Playground 0.6.1 | powtórki:",
  replays.length,
  "| x86:",
  bin || "brak, zbuduj moduł natywny",
);
